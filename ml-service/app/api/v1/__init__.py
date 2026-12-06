from fastapi import APIRouter
from app.api.v1.auth import router as auth_router  # pyrefly: ignore[missing-import] # type: ignore
from app.api.v1.diagnosis import router as diagnosis_router  # pyrefly: ignore[missing-import] # type: ignore
from app.api.v1.chatbot import router as chatbot_router  # pyrefly: ignore[missing-import] # type: ignore
from app.api.v1.agronomy import router as agronomy_router  # pyrefly: ignore[missing-import] # type: ignore
from app.api.v1.admin import router as admin_router  # pyrefly: ignore[missing-import] # type: ignore
from app.api.v1.shop import router as shop_router  # pyrefly: ignore[missing-import] # type: ignore
from app.api.v1.community import router as community_router  # pyrefly: ignore[missing-import] # type: ignore

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(diagnosis_router)
api_router.include_router(chatbot_router)
api_router.include_router(agronomy_router)
api_router.include_router(admin_router)
api_router.include_router(shop_router)
api_router.include_router(community_router)

