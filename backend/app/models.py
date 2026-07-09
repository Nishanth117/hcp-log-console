import datetime
from sqlalchemy import Column, Integer, String, Text, Date, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.database import Base

class HCP(Base):
    __tablename__ = "hcps"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, index=True)
    specialty = Column(String(100), nullable=False)
    clinic_name = Column(String(150), nullable=True)
    email = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=True)

    # Relationships
    interactions = relationship("InteractionLog", back_populates="hcp")

class InteractionLog(Base):
    __tablename__ = "interaction_logs"

    id = Column(Integer, primary_key=True, index=True)
    hcp_id = Column(Integer, ForeignKey("hcps.id"), nullable=False)
    interaction_date = Column(Date, nullable=False, default=datetime.date.today)
    interaction_type = Column(String(50), nullable=False)  # Call, In-Person Meeting, Email, Video Call, Dinner, etc.
    discussion_topics = Column(Text, nullable=True)
    next_steps = Column(Text, nullable=True)
    expense_amount = Column(Float, nullable=True, default=0.0)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    hcp = relationship("HCP", back_populates="interactions")
