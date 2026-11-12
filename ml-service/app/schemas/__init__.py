"""
AgriTech OS — Pydantic Schemas Package v3.0
Centralized export for OpenAPI schemas and request/response DTOs.
"""

from app.schemas.common import (
    StandardResponse,
    HealthCheckResponse,
)
from app.schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    UserProfileUpdateRequest,
    UserPublicProfile,
    AuthTokenResponse,
    ProfileUpdateResponse,
    WorkspaceSummaryResponse,
)
from app.schemas.diagnosis import (
    BoundingBoxModel,
    DiseaseInfoModel,
    VideoSummaryModel,
    DiagnosticPipelineResponse,
    AsyncTaskResponse,
    TaskStatusResponse,
    DiagnosisListResponse,
    DiagnosisDeleteResponse,
)
from app.schemas.chatbot import (
    ChatMessageRequest,
    ChatMessageResponse,
    KnowledgeBaseResponse,
)
from app.schemas.agronomy import (
    CropCreateRequest,
    CropListResponse,
    PesticideCreateRequest,
    PesticideUpdateRequest,
    PesticideListResponse,
    LibraryArticleCreateRequest,
    LibraryArticleUpdateRequest,
    LibraryArticleListResponse,
    RecommendationScoreRequest,
    RecommendationScoreResponse,
    RecommendationAiToolRequest,
    RecommendationAiToolResponse,
)
from app.schemas.admin import (
    AdminOverviewStats,
    AdminOverviewResponse,
    AdminUserItem,
    AdminUsersListResponse,
    AdminUserUpdateRequest,
    AdminPasswordChangeRequest,
    ModelReloadResponse,
    AuditLogListResponse,
)

__all__ = [
    "StandardResponse",
    "HealthCheckResponse",
    "UserRegisterRequest",
    "UserLoginRequest",
    "UserProfileUpdateRequest",
    "UserPublicProfile",
    "AuthTokenResponse",
    "ProfileUpdateResponse",
    "WorkspaceSummaryResponse",
    "BoundingBoxModel",
    "DiseaseInfoModel",
    "VideoSummaryModel",
    "DiagnosticPipelineResponse",
    "AsyncTaskResponse",
    "TaskStatusResponse",
    "DiagnosisListResponse",
    "DiagnosisDeleteResponse",
    "ChatMessageRequest",
    "ChatMessageResponse",
    "KnowledgeBaseResponse",
    "CropCreateRequest",
    "CropListResponse",
    "PesticideCreateRequest",
    "PesticideUpdateRequest",
    "PesticideListResponse",
    "LibraryArticleCreateRequest",
    "LibraryArticleUpdateRequest",
    "LibraryArticleListResponse",
    "RecommendationScoreRequest",
    "RecommendationScoreResponse",
    "RecommendationAiToolRequest",
    "RecommendationAiToolResponse",
    "AdminOverviewStats",
    "AdminOverviewResponse",
    "AdminUserItem",
    "AdminUsersListResponse",
    "AdminUserUpdateRequest",
    "AdminPasswordChangeRequest",
    "ModelReloadResponse",
    "AuditLogListResponse",
]

