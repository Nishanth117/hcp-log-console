# HCP Log Console Frontend

This React + Vite frontend supports an HCP interaction logging workflow backed by a LangGraph agent and FastAPI service.

## Proposed LangGraph Sales Tools

The sales agent should expose focused tools that map natural-language requests into safe CRM actions. Each tool should return structured data so the graph can update UI state, persist records, or ask for clarification.

### 1. Log Interaction

Captures a new sales or medical affairs interaction with a healthcare professional.

**Purpose:** Convert a representative's natural-language note into a structured interaction log.

**Inputs:**

- `hcp_name` or `hcp_id`
- `interaction_date`
- `interaction_type`
- `discussion_topics`
- `next_steps`
- `expense_amount`
- `notes`
- raw transcript or chat message

**Behavior:**

- Uses the LLM to summarize free-text notes into concise CRM-ready language.
- Extracts entities such as HCP name, clinic, specialty, product names, meeting type, expenses, dates, and promised follow-ups.
- Normalizes dates, interaction types, and currency values.
- Checks whether the HCP exists before saving the log.
- If required fields are missing, returns a clarification request instead of creating an incomplete record.
- Persists the validated interaction to the backend interaction log table.

**Output:**

- Saved interaction ID
- Normalized interaction payload
- Extracted entities
- Missing fields, if any
- Confirmation message for the user

### 2. Edit Interaction

Allows users to modify an existing logged interaction.

**Purpose:** Correct or enrich logged interaction data after the initial save.

**Inputs:**

- `interaction_id`
- fields to update, such as `interaction_date`, `interaction_type`, `discussion_topics`, `next_steps`, `expense_amount`, or `notes`
- optional natural-language correction, such as "Change the amount to 75 dollars and add that samples were requested"

**Behavior:**

- Retrieves the existing interaction before applying edits.
- Uses the LLM to interpret natural-language corrections and map them to specific fields.
- Validates field types, such as date format and numeric expenses.
- Preserves unchanged fields.
- Optionally records an audit note describing what changed.
- Returns a before-and-after summary so the user can verify the update.

**Output:**

- Updated interaction record
- List of changed fields
- Validation errors, if any
- User-facing confirmation

### 3. Search HCP

Finds healthcare professionals by name, specialty, clinic, or partial search text.

**Purpose:** Help the agent attach logs and follow-ups to the correct HCP.

**Inputs:**

- `query`
- optional filters such as `specialty`, `clinic_name`, or territory

**Behavior:**

- Searches matching HCP records.
- Handles partial names and likely spelling variants.
- Returns ranked matches when there are multiple possibilities.
- Asks the user to choose when the match is ambiguous.

**Output:**

- Matching HCP records
- Confidence score or ranking
- Clarification prompt if needed

### 4. Create Follow-Up Task

Creates a sales follow-up action from the interaction context.

**Purpose:** Turn commitments like "send trial data next Tuesday" into trackable work.

**Inputs:**

- `hcp_id`
- `interaction_id`
- `task_description`
- `due_date`
- optional priority and owner

**Behavior:**

- Extracts promised next steps from chat or logged notes.
- Normalizes relative dates such as "tomorrow" or "next week."
- Links the task to the relevant HCP and interaction.
- Returns the created task for UI display.

**Output:**

- Follow-up task ID
- Due date
- Linked HCP and interaction
- Confirmation message

### 5. Recommend Next Best Action

Suggests the most useful next sales activity for an HCP.

**Purpose:** Help representatives decide what to do after reviewing recent interaction history.

**Inputs:**

- `hcp_id`
- recent interactions
- open follow-up tasks
- product or campaign focus

**Behavior:**

- Reviews the HCP's recent interactions and unresolved next steps.
- Identifies stale accounts, unanswered follow-ups, and recurring discussion topics.
- Produces a concise recommendation such as schedule a call, send requested materials, confirm formulary status, or log a missing expense.
- Explains the reason using only available CRM context.

**Output:**

- Recommended action
- Rationale
- Suggested due date
- Related interaction IDs

### 6. Summarize Account History

Produces a compact account summary for a selected HCP.

**Purpose:** Give representatives a quick briefing before a call or meeting.

**Inputs:**

- `hcp_id`
- optional date range
- optional summary focus, such as objections, products discussed, or follow-ups

**Behavior:**

- Retrieves prior interactions for the HCP.
- Uses the LLM to summarize key themes, open commitments, concerns, and recent activity.
- Avoids inventing facts not present in the records.
- Highlights the most recent interaction and outstanding next steps.

**Output:**

- Account summary
- Open next steps
- Recent interaction highlights
- Source interaction IDs
