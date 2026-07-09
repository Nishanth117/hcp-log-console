import { configureStore, createSlice, createAsyncThunk } from '@reduxjs/toolkit';

const API_BASE = 'http://localhost:8000/api';

const normalizeHCPName = (name = '') =>
  name
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();

const findMatchingHCP = (hcps, hcpName) => {
  const normalizedName = normalizeHCPName(hcpName);
  if (!normalizedName) return null;

  return hcps.find((hcp) => normalizeHCPName(hcp.name) === normalizedName) ||
    hcps.find((hcp) => {
      const normalizedHCP = normalizeHCPName(hcp.name);
      return normalizedHCP.includes(normalizedName) || normalizedName.includes(normalizedHCP);
    }) ||
    null;
};

// --- Thunks ---

// Send chat message to backend (LangGraph)
export const sendMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ currentForm }, { getState }) => {
    const state = getState();
    const chatHistory = state.chat.messages;
    
    const response = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: chatHistory,
        form_state: currentForm,
      }),
    });
    
    if (!response.ok) {
      throw new Error('Failed to communicate with AI Agent');
    }
    
    return await response.json();
  }
);

// Fetch available HCPs
export const fetchHCPs = createAsyncThunk(
  'form/fetchHCPs',
  async (searchQuery = '') => {
    const response = await fetch(`${API_BASE}/hcps?q=${encodeURIComponent(searchQuery)}`);
    if (!response.ok) throw new Error('Failed to fetch HCPs');
    return await response.json();
  }
);

// Save interaction log to DB
export const saveInteraction = createAsyncThunk(
  'logs/saveInteraction',
  async (formData, { rejectWithValue }) => {
    let hcpId = formData.hcp_id;

    if (!hcpId && formData.hcp_name) {
      const hcpResponse = await fetch(`${API_BASE}/hcps?q=${encodeURIComponent(formData.hcp_name)}`);
      if (!hcpResponse.ok) {
        return rejectWithValue('Could not verify the HCP. Please try again.');
      }

      const hcps = await hcpResponse.json();
      const match = findMatchingHCP(hcps, formData.hcp_name);
      hcpId = match?.id;
    }

    if (!hcpId) {
      return rejectWithValue('Please select a valid HCP from the list.');
    }
    
    const payload = {
      hcp_id: parseInt(hcpId),
      interaction_date: formData.interaction_date,
      interaction_type: formData.interaction_type || 'Call',
      discussion_topics: formData.discussion_topics || '',
      next_steps: formData.next_steps || '',
      expense_amount: parseFloat(formData.expense_amount) || 0.0,
      notes: formData.notes || '',
    };

    const response = await fetch(`${API_BASE}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const err = await response.json();
      return rejectWithValue(err.detail || 'Failed to save log.');
    }

    return await response.json();
  }
);

// Fetch saved logs
export const fetchLogs = createAsyncThunk(
  'logs/fetchLogs',
  async () => {
    const response = await fetch(`${API_BASE}/interactions`);
    if (!response.ok) throw new Error('Failed to fetch interactions list');
    return await response.json();
  }
);

// --- Slices ---

// 1. Chat Slice
const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    messages: [
      { role: 'assistant', content: "Hello! I can help you log an interaction. Just tell me what happened, for example: 'I had a call with Dr. Sarah Jenkins today about oncology trials. Spent $25 on snacks.'" }
    ],
    isLoading: false,
    error: null,
  },
  reducers: {
    addMessage: (state, action) => {
      state.messages.push(action.payload);
    },
    resetChat: (state) => {
      state.messages = [
        { role: 'assistant', content: "Hello! Ready to log a new interaction. Tell me who you met and what was discussed." }
      ];
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendMessage.pending, (state, action) => {
        state.isLoading = true;
        // optimistically add user message
        const userMsg = action.meta.arg.message;
        state.messages.push({ role: 'user', content: userMsg });
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.isLoading = false;
        // set full history returned from backend
        state.messages = action.payload.messages;
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message;
        state.messages.push({ role: 'assistant', content: "Error: I couldn't reach the backend. Check that your server is running." });
      });
  }
});

// Helper for initial form state
const getInitialFormState = () => ({
  hcp_name: '',
  hcp_id: '',
  interaction_date: new Date().toISOString().split('T')[0],
  interaction_type: 'Call',
  discussion_topics: '',
  next_steps: '',
  expense_amount: '0',
  notes: ''
});

// 2. Form Slice
const formSlice = createSlice({
  name: 'form',
  initialState: {
    fields: getInitialFormState(),
    suggestions: [],
    highlightedField: null,
  },
  reducers: {
    updateField: (state, action) => {
      const { field, value } = action.payload;
      state.fields[field] = value;
      // Clear the bound ID when the name no longer matches the selected HCP.
      if (field === 'hcp_name') {
        state.fields.hcp_id = '';
      }
    },
    selectHCP: (state, action) => {
      state.fields.hcp_name = action.payload.name;
      state.fields.hcp_id = action.payload.id.toString();
      state.suggestions = [];
    },
    clearForm: (state) => {
      state.fields = getInitialFormState();
      state.highlightedField = null;
    },
    clearHighlight: (state) => {
      state.highlightedField = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendMessage.fulfilled, (state, action) => {
        const { form_state, last_updated_field } = action.payload;
        if (form_state) {
          const incomingHCPName = form_state.hcp_name?.toString();
          const hcpNameChanged = incomingHCPName &&
            normalizeHCPName(incomingHCPName) !== normalizeHCPName(state.fields.hcp_name);

          // Merge details
          Object.keys(form_state).forEach(key => {
            if (form_state[key] !== undefined && form_state[key] !== null) {
              if (key === 'hcp_id' && hcpNameChanged) return;
              state.fields[key] = form_state[key].toString();
            }
          });

          if (hcpNameChanged) {
            state.fields.hcp_id = '';
          }
          
          // Fuzzy match name with loaded suggestions to bind hcp_id if possible
          if (form_state.hcp_name && !state.fields.hcp_id) {
            const match = findMatchingHCP(state.suggestions, form_state.hcp_name);
            if (match) {
              state.fields.hcp_id = match.id.toString();
            }
          }
          
          if (last_updated_field) {
            state.highlightedField = last_updated_field;
          }
        }
      })
      .addCase(fetchHCPs.fulfilled, (state, action) => {
        state.suggestions = action.payload;
        // If exact name match is found in suggestions, auto-bind ID
        const match = findMatchingHCP(action.payload, state.fields.hcp_name);
        if (match) {
          state.fields.hcp_id = match.id.toString();
        }
      });
  }
});

// 3. Logs Slice
const logsSlice = createSlice({
  name: 'logs',
  initialState: {
    items: [],
    status: 'idle', // 'idle' | 'loading' | 'success' | 'failed'
    error: null,
  },
  reducers: {
    clearStatus: (state) => {
      state.status = 'idle';
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLogs.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchLogs.fulfilled, (state, action) => {
        state.status = 'idle';
        state.items = action.payload;
      })
      .addCase(fetchLogs.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message;
      })
      .addCase(saveInteraction.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(saveInteraction.fulfilled, (state, action) => {
        state.status = 'success';
        state.items.unshift(action.payload); // prepend new log
      })
      .addCase(saveInteraction.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      });
  }
});

export const { updateField, selectHCP, clearForm, clearHighlight } = formSlice.actions;
export const { resetChat, addMessage } = chatSlice.actions;
export const { clearStatus } = logsSlice.actions;

export const store = configureStore({
  reducer: {
    chat: chatSlice.reducer,
    form: formSlice.reducer,
    logs: logsSlice.reducer,
  },
});
export default store;
