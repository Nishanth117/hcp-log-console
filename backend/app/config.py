import os
from dotenv import load_dotenv

# Load .env from current directory or backend directory
load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
DATABASE_URL = os.getenv("DATABASE_URL", "")
PORT = int(os.getenv("PORT", "8000"))
MOCK_LLM = os.getenv("MOCK_LLM", "false").lower() in ("true", "1", "yes")

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is required. Configure it with a MySQL SQLAlchemy URL.")

if not DATABASE_URL.startswith("mysql"):
    raise RuntimeError("This backend is configured for MySQL only. Set DATABASE_URL to mysql+pymysql://...")

# Validate keys
if not GROQ_API_KEY and not MOCK_LLM:
    print("WARNING: GROQ_API_KEY is not set. System will fall back to simulation/mock mode for LLM generation.")
    MOCK_LLM = True
