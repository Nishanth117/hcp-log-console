# HCP Log Console

HCP Log Console is a full-stack app for logging healthcare professional interactions with a React frontend, FastAPI backend, SQLAlchemy database models, and a LangGraph-powered assistant.

## Project Structure

- `frontend/` - React + Vite user interface
- `backend/` - FastAPI API, LangGraph agent, database models, and tests

## Prerequisites

- Python 3.10 or newer
- Node.js 18 or newer
- MySQL running locally or remotely

## Backend Setup

Open a terminal from the project root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create or update `backend/.env`:

```env
DATABASE_URL=mysql+pymysql://username:password@localhost:3306/hcp_log_console
PORT=8000
MOCK_LLM=true
GROQ_API_KEY=
```

Notes:

- `DATABASE_URL` is required and must be a MySQL SQLAlchemy URL.
- Use `MOCK_LLM=true` to run without a Groq API key.
- If you want real LLM extraction, set `MOCK_LLM=false` and provide `GROQ_API_KEY`.
- Make sure the MySQL database exists before starting the backend.

Run the backend:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at:

```text
http://localhost:8000
```

FastAPI docs:

```text
http://localhost:8000/docs
```

## Frontend Setup

Open a second terminal from the project root:

```powershell
cd frontend
npm install
npm run dev
```

The frontend will usually be available at:

```text
http://localhost:5173
```

If Vite chooses another port, use the URL printed in the terminal.

## Running the App

1. Start MySQL.
2. Start the backend from `backend/`.
3. Start the frontend from `frontend/`.
4. Open the Vite URL in your browser.
5. Use the chat and structured form to capture HCP interaction details.

## Optional Checks

Run backend tests:

```powershell
cd backend
pytest
```

Build the frontend:

```powershell
cd frontend
npm run build
```
