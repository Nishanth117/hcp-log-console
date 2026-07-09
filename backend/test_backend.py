import os
import datetime
from sqlalchemy.orm import Session
from app.database import engine, Base, SessionLocal
from app.models import HCP, InteractionLog
from app.agent import agent_graph, AgentState

def run_tests():
    print("--- Starting Backend Offline Validation ---")
    
    # 1. Initialize DB and Create tables
    print("1. Creating tables...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # 2. Check and Seed database
        print("2. Seeding database if empty...")
        if db.query(HCP).count() == 0:
            mock_hcps = [
                HCP(name="Dr. Sarah Jenkins", specialty="Oncology", clinic_name="City Hope", email="sarah@hope.org"),
                HCP(name="Dr. John Watson", specialty="General", clinic_name="Baker St", email="watson@baker.com"),
            ]
            db.add_all(mock_hcps)
            db.commit()
            print("   Seeded 2 HCPs successfully.")
        else:
            print(f"   Database already has {db.query(HCP).count()} HCPs.")

        # Verify query
        hcps = db.query(HCP).all()
        for h in hcps:
            print(f"   - HCP: {h.name} ({h.specialty})")

        # 3. Test Agent State Graph (Simulation Mode)
        print("3. Testing Agent State Graph Simulation Mode...")
        initial_state = AgentState(
            messages=[{"role": "user", "content": "I had a phone call with Dr. Sarah Jenkins today. We discussed the Phase-3 oncology trial. Next steps is to send files. Expense was 25.50 dollars."}],
            form_state={
                "hcp_name": "",
                "interaction_date": "",
                "interaction_type": "",
                "discussion_topics": "",
                "next_steps": "",
                "expense_amount": 0.0,
                "notes": ""
            },
            last_updated_field=None
        )
        
        # Invoke graph
        res = agent_graph.invoke(initial_state)
        print("   Agent response:")
        print(f"   - Reply: {res['messages'][-1]['content']}")
        print(f"   - Form state extracted: {res['form_state']}")
        print(f"   - Last updated field: {res['last_updated_field']}")
        
        assert res["form_state"]["hcp_name"] == "Dr. Sarah Jenkins"
        assert res["form_state"]["interaction_type"] == "Call"
        assert res["form_state"]["expense_amount"] == 25.5
        print("   Agent simulation parsing verified successfully!")

        # 4. Save and fetch Interaction Log
        print("4. Saving an interaction log to database...")
        log_data = InteractionLog(
            hcp_id=hcps[0].id,
            interaction_date=datetime.date.today(),
            interaction_type="Call",
            discussion_topics="Phase-3 trial",
            next_steps="Send details",
            expense_amount=25.5,
            notes="Automated backend validation log"
        )
        db.add(log_data)
        db.commit()
        db.refresh(log_data)
        
        # Retrieve logs
        logs = db.query(InteractionLog).all()
        print(f"   Successfully retrieved {len(logs)} logs from database.")
        print(f"   - Latest Log: {logs[-1].hcp.name} -> {logs[-1].discussion_topics} (${logs[-1].expense_amount})")

    except Exception as e:
        print(f"   Error during validation: {e}")
        raise e
    finally:
        db.close()
        
    print("--- Backend Validation Completed Successfully! ---")

if __name__ == "__main__":
    run_tests()
