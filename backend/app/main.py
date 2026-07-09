import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import engine, Base, get_db
from app.models import HCP, InteractionLog
from app.schemas import HCPOut, InteractionLogOut, InteractionLogCreate, ChatRequest, ChatResponse, ChatMessage
from app.agent import agent_graph, AgentState
from app.config import PORT

# Seed function to populate mock HCPs
def seed_database(db: Session):
    # Check if we already have HCPs
    if db.query(HCP).count() == 0:
        mock_hcps = [
            HCP(name="Dr. Sarah Jenkins", specialty="Oncology", clinic_name="City Hope Cancer Center", email="s.jenkins@cityhope.org", phone="555-0192"),
            HCP(name="Dr. John Watson", specialty="General Medicine", clinic_name="Baker Street Clinic", email="j.watson@bakerclinic.com", phone="555-0143"),
            HCP(name="Dr. Emily Vance", specialty="Cardiology", clinic_name="Metro Heart & Vascular", email="emily.vance@metroheart.com", phone="555-0188"),
            HCP(name="Dr. Robert Chen", specialty="Pediatrics", clinic_name="St. Jude Pediatrics", email="r.chen@stjude.org", phone="555-0177"),
            HCP(name="Dr. Lisa Kudrow", specialty="Neurology", clinic_name="Brain & Spine Associates", email="lisa.k@bsassociates.com", phone="555-0155"),
        ]
        db.add_all(mock_hcps)
        db.commit()
        print("Mock HCP database successfully pre-populated!")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all tables on startup
    Base.metadata.create_all(bind=engine)
    # Seed database
    db = next(get_db())
    try:
        seed_database(db)
    finally:
        db.close()
    yield

app = FastAPI(
    title="HCP Interaction CRM API",
    description="Backend API for logging and managing interactions with HCPs",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for local sandbox development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Chat/Agent Endpoint
@app.post("/api/chat", response_model=ChatResponse)
async def chat_with_agent(req: ChatRequest):
    try:
        # Format history into the LangGraph state format
        messages_list = [{"role": msg.role, "content": msg.content} for msg in req.messages]
        
        # Build initial state
        initial_state = AgentState(
            messages=messages_list,
            form_state=req.form_state,
            last_updated_field=None
        )
        
        # Invoke LangGraph
        result = agent_graph.invoke(initial_state)
        
        # Build Response
        return ChatResponse(
            messages=result["messages"],
            form_state=result["form_state"],
            last_updated_field=result["last_updated_field"]
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent workflow error: {str(e)}")

# 2. Get list of HCPs (with optional search filter)
@app.get("/api/hcps", response_model=List[HCPOut])
def get_hcps(q: Optional[str] = Query(None, description="Search by name or specialty"), db: Session = Depends(get_db)):
    query = db.query(HCP)
    if q:
        search_filter = f"%{q}%"
        query = query.filter(HCP.name.like(search_filter) | HCP.specialty.like(search_filter))
    return query.all()

# 3. Get all Interaction Logs
@app.get("/api/interactions", response_model=List[InteractionLogOut])
def get_interactions(db: Session = Depends(get_db)):
    return db.query(InteractionLog).order_by(InteractionLog.created_at.desc()).all()

# 4. Save a new Interaction Log
@app.post("/api/interactions", response_model=InteractionLogOut)
def save_interaction(log: InteractionLogCreate, db: Session = Depends(get_db)):
    # Verify HCP exists
    hcp = db.query(HCP).filter(HCP.id == log.hcp_id).first()
    if not hcp:
        # Attempt to match by HCP name in case the ID was sent as a dummy or needs fuzzy matching
        raise HTTPException(status_code=400, detail=f"HCP with ID {log.hcp_id} does not exist.")
        
    db_log = InteractionLog(
        hcp_id=log.hcp_id,
        interaction_date=log.interaction_date,
        interaction_type=log.interaction_type,
        discussion_topics=log.discussion_topics,
        next_steps=log.next_steps,
        expense_amount=log.expense_amount,
        notes=log.notes
    )
    db.add(db_log)
    db.commit()
    db.refresh(db_log)
    return db_log

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=PORT, reload=True)
