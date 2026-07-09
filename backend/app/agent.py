import json
import datetime
import re
from typing import Dict, Any, List, Optional
from pydantic import BaseModel
from langgraph.graph import StateGraph, END
from app.config import GROQ_API_KEY, MOCK_LLM

# Define the State for our LangGraph agent
class AgentState(BaseModel):
    messages: List[Dict[str, str]]
    form_state: Dict[str, Any]
    last_updated_field: Optional[str] = None

# Mock model helper to extract info from chat text using regex if GROQ is disabled/missing
def simulate_extraction(user_message: str, current_form: Dict[str, Any]) -> tuple[Dict[str, Any], Optional[str]]:
    updated_form = current_form.copy()
    last_updated = None
    
    # Lowercase message for matching
    msg = user_message.lower()
    
    # 1. Extract HCP Name
    hcp_match = re.search(r'(dr\.\s+[a-z]+(?:\s+[a-z]+)?|[a-z]+\s+[a-z]+\s+md)', msg)
    if hcp_match:
        name = hcp_match.group(0).title()
        if updated_form.get("hcp_name") != name:
            updated_form["hcp_name"] = name
            last_updated = "hcp_name"
            
    # 2. Extract Date
    # Match YYYY-MM-DD
    date_match = re.search(r'\b(202[0-9]-[0-1][0-9]-[0-3][0-9])\b', msg)
    if date_match:
        dt = date_match.group(1)
        if updated_form.get("interaction_date") != dt:
            updated_form["interaction_date"] = dt
            last_updated = "interaction_date"
    elif "today" in msg:
        dt = datetime.date.today().isoformat()
        if updated_form.get("interaction_date") != dt:
            updated_form["interaction_date"] = dt
            last_updated = "interaction_date"
    elif "yesterday" in msg:
        dt = (datetime.date.today() - datetime.timedelta(days=1)).isoformat()
        if updated_form.get("interaction_date") != dt:
            updated_form["interaction_date"] = dt
            last_updated = "interaction_date"
            
    # 3. Extract Interaction Type
    types = ["call", "email", "in-person meeting", "video call", "dinner", "lunch", "conference", "meeting"]
    for t in types:
        if t in msg:
            mapped_type = t.title()
            if "meeting" in t:
                mapped_type = "In-Person Meeting"
            if updated_form.get("interaction_type") != mapped_type:
                updated_form["interaction_type"] = mapped_type
                last_updated = "interaction_type"
                break
                
    # 4. Extract Expenses
    expense_match = re.search(r'(?:\$|usd)\s*([0-9]+(?:\.[0-9]+)?)|(?:expense|spent|cost)\b.*?([0-9]+(?:\.[0-9]+)?)', msg)
    if expense_match:
        val_str = expense_match.group(1) or expense_match.group(2)
        if val_str:
            val = float(val_str)
            if updated_form.get("expense_amount") != val:
                updated_form["expense_amount"] = val
                last_updated = "expense_amount"
            
    # 5. Extract Topics
    topics_keywords = ["discussed", "talked about", "presented", "spoke about", "discussion on"]
    for kw in topics_keywords:
        if kw in msg:
            parts = msg.split(kw)
            if len(parts) > 1:
                topic_text = parts[1].split(".")[0].strip()
                if len(topic_text) > 3:
                    if updated_form.get("discussion_topics") != topic_text:
                        updated_form["discussion_topics"] = topic_text.capitalize()
                        last_updated = "discussion_topics"
                        break
                        
    # 6. Extract Next Steps
    next_keywords = ["next steps", "next step", "follow up", "schedule", "plan to", "will send"]
    for kw in next_keywords:
        if kw in msg:
            parts = msg.split(kw)
            if len(parts) > 1:
                ns_text = parts[1].split(".")[0].strip()
                # Clean up leading noise like "s is to", "is to", "to", "are"
                ns_text = re.sub(r'^(?:s\s+)?(?:is|are|will be|to)\s*(?:to\s+)?', '', ns_text, flags=re.IGNORECASE).strip()
                if len(ns_text) > 3:
                    if updated_form.get("next_steps") != ns_text:
                        updated_form["next_steps"] = ns_text.capitalize()
                        last_updated = "next_steps"
                        break
                        
    # 7. Extract general notes if "notes:" is typed
    if "note:" in msg or "notes:" in msg:
        parts = re.split(r'notes?:', msg)
        if len(parts) > 1:
            notes_text = parts[1].strip()
            if updated_form.get("notes") != notes_text:
                updated_form["notes"] = notes_text.capitalize()
                last_updated = "notes"

    return updated_form, last_updated

# Main Node processing function
def agent_node(state: AgentState) -> AgentState:
    messages = state.messages
    form_state = state.form_state
    
    if not messages:
        return state

    user_msg = messages[-1]["content"]
    
    # 1. Check if mock/simulation mode is active
    if MOCK_LLM or not GROQ_API_KEY:
        updated_form, last_updated = simulate_extraction(user_msg, form_state)
        
        # Prepare response content based on what was updated
        response_msg = ""
        if last_updated:
            field_friendly_name = last_updated.replace("_", " ").title()
            response_msg = f"I've updated the form for you: **{field_friendly_name}** has been captured. "
            
            # Suggest next items
            missing_fields = []
            if not updated_form.get("hcp_name"): missing_fields.append("HCP Name")
            if not updated_form.get("interaction_type"): missing_fields.append("Interaction Type")
            if not updated_form.get("discussion_topics"): missing_fields.append("Discussion Topics")
            
            if missing_fields:
                response_msg += f"Could you also confirm the {', '.join(missing_fields)}?"
            else:
                response_msg += "The form looks complete! You can review and click **Save Log**."
        else:
            response_msg = "I'm listening! Please tell me about your interaction, e.g., 'I met Dr. Smith today for lunch, spent $45, and discussed clinical trials.'"
            
        new_messages = list(messages)
        new_messages.append({"role": "assistant", "content": response_msg})
        
        return AgentState(
            messages=new_messages,
            form_state=updated_form,
            last_updated_field=last_updated
        )

    # 2. Production Groq LLM integration
    try:
        from groq import Groq
        client = Groq(api_key=GROQ_API_KEY)
        
        # Format messages for Groq API
        api_messages = [
            {"role": "system", "content": f"""You are a helpful AI CRM CRM integration agent for logging interactions with Healthcare Professionals (HCPs).
Current Form State: {json.dumps(form_state)}
Today's Date: {datetime.date.today().isoformat()}

You MUST update the form fields as soon as the user states any interaction details. 
You can update multiple fields at once by calling the 'update_form_fields' tool.
If the user provides information that corrects or adds to fields, call the tool immediately.

Tool fields are:
- hcp_name: e.g. "Dr. Sarah Jenkins"
- interaction_date: format YYYY-MM-DD
- interaction_type: e.g. "Call", "In-Person Meeting", "Email", "Video Call", "Lunch/Dinner"
- discussion_topics: brief details of what was discussed
- next_steps: e.g. "Send follow up email next Tuesday"
- expense_amount: numeric (e.g. 50.0)
- notes: general extra info

Respond to the user with a concise confirmation of what you have extracted/updated, or ask clarification questions for missing details. Keep answers short and direct."""}
        ]
        
        # Add conversation history
        for m in messages:
            api_messages.append({"role": m["role"], "content": m["content"]})
            
        # Define Groq Tool calling
        tools = [
            {
                "type": "function",
                "function": {
                    "name": "update_form_fields",
                    "description": "Update form field values based on extraction from dialogue.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "hcp_name": {"type": "string"},
                            "interaction_date": {"type": "string"},
                            "interaction_type": {"type": "string"},
                            "discussion_topics": {"type": "string"},
                            "next_steps": {"type": "string"},
                            "expense_amount": {"type": "number"},
                            "notes": {"type": "string"}
                        }
                    }
                }
            }
        ]
        
        # Call Groq
        # We prefer llama-3.3-70b-versatile or gemma2-9b-it
        completion = client.chat.completions.create(
            model="gemma2-9b-it", # using requested model
            messages=api_messages,
            tools=tools,
            tool_choice="auto",
            temperature=0.1
        )
        
        choice = completion.choices[0]
        assistant_message = choice.message
        tool_calls = assistant_message.tool_calls
        
        updated_form = form_state.copy()
        last_updated = None
        
        if tool_calls:
            # We got a tool call, extract the arguments
            tool_call = tool_calls[0]
            args = json.loads(tool_call.function.arguments)
            
            for k, v in args.items():
                if v is not None:
                    updated_form[k] = v
                    last_updated = k  # Track latest updated field for highlighting
                    
            # Let the agent generate a follow-up response confirming the updates
            # Call Groq again, incorporating the tool call response
            api_messages.append({
                "role": "assistant",
                "content": assistant_message.content or "",
                "tool_calls": [
                    {
                        "id": tool_call.id,
                        "type": "function",
                        "function": {
                            "name": tool_call.function.name,
                            "arguments": tool_call.function.arguments
                        }
                    }
                ]
            })
            
            api_messages.append({
                "role": "tool",
                "tool_call_id": tool_call.id,
                "name": "update_form_fields",
                "content": json.dumps({"status": "success", "updated_fields": list(args.keys())})
            })
            
            second_completion = client.chat.completions.create(
                model="gemma2-9b-it",
                messages=api_messages,
                temperature=0.1
            )
            response_content = second_completion.choices[0].message.content
        else:
            response_content = assistant_message.content or "I've logged that conversation note."
            
        new_messages = list(messages)
        new_messages.append({"role": "assistant", "content": response_content})
        
        return AgentState(
            messages=new_messages,
            form_state=updated_form,
            last_updated_field=last_updated
        )
        
    except Exception as e:
        # Fallback to simulation if Groq API fails (e.g. rate limit, invalid key)
        print(f"Groq API Error: {e}. Falling back to rule-based simulation.")
        updated_form, last_updated = simulate_extraction(user_msg, form_state)
        if last_updated:
            field_friendly_name = last_updated.replace("_", " ").title()
            response_content = f"I've updated the form for you: **{field_friendly_name}** has been captured."
        else:
            response_content = "I've reviewed that note. Please add a few more details if you want me to update the form."

        new_messages = list(messages)
        new_messages.append({
            "role": "assistant",
            "content": response_content
        })
        return AgentState(
            messages=new_messages,
            form_state=updated_form,
            last_updated_field=last_updated
        )

# Build LangGraph workflow
workflow = StateGraph(AgentState)

# Add Node
workflow.add_node("agent", agent_node)

# Set Entry & End Points
workflow.set_entry_point("agent")
workflow.add_edge("agent", END)

# Compile the graph
agent_graph = workflow.compile()
