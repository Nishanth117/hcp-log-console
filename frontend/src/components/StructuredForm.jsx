import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { 
  FileText, Calendar, DollarSign, UserCheck, AlertCircle, 
  CheckCircle, RefreshCw, Bookmark 
} from 'lucide-react';
import { 
  updateField, fetchHCPs, selectHCP, saveInteraction, 
  clearForm, clearStatus, clearHighlight 
} from '../store';

const StructuredForm = () => {
  const dispatch = useDispatch();
  const fields = useSelector((state) => state.form.fields);
  const suggestions = useSelector((state) => state.form.suggestions);
  const highlightedField = useSelector((state) => state.form.highlightedField);
  const { status, error } = useSelector((state) => state.logs);
  
  const [showDropdown, setShowDropdown] = useState(false);
  const [localHCPName, setLocalHCPName] = useState(fields.hcp_name);

  // Sync local HCP name with redux fields (when AI updates it)
  useEffect(() => {
    setLocalHCPName(fields.hcp_name);
  }, [fields.hcp_name]);

  useEffect(() => {
    if (fields.hcp_name && !fields.hcp_id) {
      dispatch(fetchHCPs(fields.hcp_name));
    }
  }, [fields.hcp_name, fields.hcp_id, dispatch]);

  // Handle flash highlight effects
  useEffect(() => {
    if (highlightedField) {
      const timer = setTimeout(() => {
        dispatch(clearHighlight());
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [highlightedField, dispatch]);

  const handleChange = (field, value) => {
    dispatch(updateField({ field, value }));
  };

  const handleHCPNameChange = (e) => {
    const val = e.target.value;
    setLocalHCPName(val);
    dispatch(updateField({ field: 'hcp_name', value: val }));
    dispatch(fetchHCPs(val));
    setShowDropdown(true);
  };

  const handleSelectHCP = (hcp) => {
    dispatch(selectHCP(hcp));
    setShowDropdown(false);
  };

  const handleSave = () => {
    dispatch(saveInteraction(fields));
  };

  const handleReset = () => {
    dispatch(clearForm());
    dispatch(clearStatus());
  };

  const getHighlightClass = (fieldName) => {
    return highlightedField === fieldName ? 'field-highlight' : '';
  };

  return (
    <div className="glass-panel form-container">
      <div className="panel-header">
        <div className="panel-title">
          <FileText size={18} className="text-primary" />
          <span>Structured Interaction Log</span>
        </div>
        {fields.hcp_id ? (
          <span className="tag tag-in-person" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <UserCheck size={12} />
            Verified HCP
          </span>
        ) : (
          <span className="tag tag-default" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <AlertCircle size={12} />
            Unlinked HCP
          </span>
        )}
      </div>

      <div className="form-scroll-area">
        {status === 'success' && (
          <div className="tag tag-in-person" style={{ width: '100%', padding: '0.75rem', marginBottom: '1.25rem', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
            <CheckCircle size={16} /> Log Saved Successfully!
          </div>
        )}

        {status === 'failed' && (
          <div className="tag tag-default" style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5', width: '100%', padding: '0.75rem', marginBottom: '1.25rem', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {/* Row 1: HCP & Date */}
        <div className="form-group-grid">
          <div className="form-group" style={{ zIndex: 60 }}>
            <label className="form-label">HCP Name *</label>
            <input
              type="text"
              value={localHCPName}
              onChange={handleHCPNameChange}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
              className={`form-input ${getHighlightClass('hcp_name')}`}
              placeholder="e.g. Dr. Sarah Jenkins"
            />
            {showDropdown && suggestions.length > 0 && (
              <div className="autocomplete-dropdown">
                {suggestions.map((hcp) => (
                  <div
                    key={hcp.id}
                    onClick={() => handleSelectHCP(hcp)}
                    className="autocomplete-item"
                  >
                    <strong>{hcp.name}</strong>
                    <span className="autocomplete-specialty">{hcp.specialty} — {hcp.clinic_name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              <Calendar size={14} /> Date *
            </label>
            <input
              type="date"
              value={fields.interaction_date}
              onChange={(e) => handleChange('interaction_date', e.target.value)}
              className={`form-input ${getHighlightClass('interaction_date')}`}
            />
          </div>
        </div>

        {/* Row 2: Type & Expenses */}
        <div className="form-group-grid">
          <div className="form-group">
            <label className="form-label">Interaction Type</label>
            <select
              value={fields.interaction_type}
              onChange={(e) => handleChange('interaction_type', e.target.value)}
              className={`form-select ${getHighlightClass('interaction_type')}`}
            >
              <option value="Call">Phone Call</option>
              <option value="In-Person Meeting">In-Person Meeting</option>
              <option value="Email">Email</option>
              <option value="Video Call">Video Call</option>
              <option value="Lunch/Dinner">Lunch/Dinner</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">
              <DollarSign size={14} /> Expenses ($)
            </label>
            <input
              type="number"
              value={fields.expense_amount}
              onChange={(e) => handleChange('expense_amount', e.target.value)}
              className={`form-input ${getHighlightClass('expense_amount')}`}
              placeholder="0.00"
            />
          </div>
        </div>

        {/* Row 3: Discussion Topics */}
        <div className="form-group full-width">
          <label className="form-label">Discussion Topics</label>
          <textarea
            value={fields.discussion_topics}
            onChange={(e) => handleChange('discussion_topics', e.target.value)}
            className={`form-textarea ${getHighlightClass('discussion_topics')}`}
            placeholder="What products or clinical data were discussed?"
          />
        </div>

        {/* Row 4: Next Steps */}
        <div className="form-group full-width">
          <label className="form-label">Next Steps / Actions</label>
          <textarea
            value={fields.next_steps}
            onChange={(e) => handleChange('next_steps', e.target.value)}
            className={`form-textarea ${getHighlightClass('next_steps')}`}
            placeholder="Scheduling, email follow-ups, samples requested..."
          />
        </div>

        {/* Row 5: General Notes */}
        <div className="form-group full-width">
          <label className="form-label">General Notes</label>
          <textarea
            value={fields.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            className={`form-textarea ${getHighlightClass('notes')}`}
            placeholder="Any other observations or non-scientific discussions..."
          />
        </div>
      </div>

      <div className="form-actions">
        <button
          onClick={handleReset}
          className="btn btn-secondary"
          disabled={status === 'loading'}
        >
          Reset
        </button>
        <button
          onClick={handleSave}
          className="btn btn-primary"
          disabled={status === 'loading'}
        >
          {status === 'loading' ? (
            <>
              <RefreshCw size={16} className="animate-spin" /> Saving...
            </>
          ) : (
            <>
              <Bookmark size={16} /> Save Log
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default StructuredForm;
