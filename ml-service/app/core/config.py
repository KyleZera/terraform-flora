import os
from pathlib import Path
from dotenv import load_dotenv

# Base directory paths
BASE_DIR = Path(__file__).resolve().parent.parent.parent
ENV_PATH = BASE_DIR / ".env"
if ENV_PATH.exists():
    load_dotenv(ENV_PATH, override=True)
else:
    load_dotenv(override=True)

# Server Settings
HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", 8000))
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000,https://localhost:8443,https://127.0.0.1:8443"
    ).split(",")
    if origin.strip()
]

# Supabase Credentials
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()

# AI Models & Weights
MODEL_PATH = os.getenv("MODEL_PATH", "yolo11n.pt")
GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-lite-latest").strip()
ENABLE_GEMINI_VISION = os.getenv("ENABLE_GEMINI_VISION", "false").strip().lower() in ("1", "true", "yes", "on")

# Master Administrator
MASTER_ADMIN_EMAIL = os.getenv("MASTER_ADMIN_EMAIL", "thanhdt.243@gmail.com").strip().lower()

# Security & JWT Token
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "agritech-enterprise-super-secure-jwt-secret-key-32bytes-min").strip()
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days for development convenience

# SMTP Email Configuration (chỉ đọc từ .env, không hardcode mật khẩu trong source)
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", 587))
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", SMTP_USER)
SMTP_FROM_NAME = os.getenv("SMTP_FROM_NAME", "AgriTech - TLA Group")

# Paths
DELETED_USERS_FILE = BASE_DIR / "deleted_user_ids.json"
USER_PROFILES_CACHE_FILE = BASE_DIR / "user_profiles_cache.json"
