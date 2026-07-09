from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import date, datetime

# HCP Schemas
class HCPBase(BaseModel):
    name: str
    specialty: str
    clinic_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None

class HCPCreate(HCPBase):
    pass

class HCPOut(HCPBase):
    id: int

    class Config:
        from_attributes = True

# Interaction Log Schemas
class InteractionLogBase(BaseModel):
    hcp_id: int
    interaction_date: date
    interaction_type: str
    discussion_topics: Optional[str] = None
    next_steps: Optional[str] = None
    expense_amount: Optional[float] = 0.0
    notes: Optional[str] = None

class InteractionLogCreate(InteractionLogBase):
    pass

class InteractionLogOut(InteractionLogBase):
    id: int
    created_at: datetime
    hcp: HCPOut

    class Config:
        from_attributes = True

# Chat Schemas
class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    form_state: Dict[str, Any]

class ChatResponse(BaseModel):
    messages: List[ChatMessage]
    form_state: Dict[str, Any]
    last_updated_field: Optional[str] = None
