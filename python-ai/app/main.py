from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from app.config import settings
from app.deps import set_exercise_registry, set_pose_backend, set_session_manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager for startup/shutdown."""
    logger.info("Starting AI Gym Pro Pose Analysis Service...")

    # Initialize pose backend (MediaPipe)
    from app.pose.mediapipe_backend import MediaPipePoseBackend

    pose_backend = MediaPipePoseBackend(
        model_complexity=settings.pose_model_complexity,
        min_detection_confidence=settings.pose_min_detection_confidence,
        min_tracking_confidence=settings.pose_min_tracking_confidence,
    )

    set_pose_backend(pose_backend)
    logger.info(f"Pose backend initialized: {settings.pose_backend}")

    # Initialize exercise registry
    from app.logic.registry import ExerciseRegistry

    registry = ExerciseRegistry()
    set_exercise_registry(registry)
    logger.info(f"Exercise registry initialized with: {list(registry.exercises.keys())}")

    # Initialize session manager
    from app.runtime.session_manager import SessionManager

    session_manager = SessionManager(
        pose_backend=pose_backend,
        exercise_registry=registry,
        max_sessions=settings.max_concurrent_sessions,
        session_timeout=settings.session_timeout_seconds,
    )
    await session_manager.start_cleanup_loop()
    set_session_manager(session_manager)
    logger.info("Session manager initialized")

    yield

    # Cleanup
    logger.info("Shutting down AI Gym Pro Pose Analysis Service...")
    await session_manager.cleanup()
    pose_backend.close()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI-powered pose estimation and exercise analysis service",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def health_check():
    from app.deps import get_pose_backend, get_session_manager

    from app.schemas import HealthResponse

    try:
        pose_backend = get_pose_backend()
        session_manager = get_session_manager()

        return HealthResponse(
            status="healthy",
            version=settings.app_version,
            pose_backend=settings.pose_backend,
            active_sessions=session_manager.active_session_count,
        )
    except Exception:
        return HealthResponse(
            status="unhealthy",
            version=settings.app_version,
            pose_backend=settings.pose_backend,
            active_sessions=0,
        )

app.add_api_route("/health", health_check, methods=["GET"])
if settings.base_path:
    app.add_api_route(f"{settings.base_path}/health", health_check, methods=["GET"])

# Include API routers
from app.api.http import router as http_router
from app.api.websocket import router as ws_router

app.include_router(http_router, prefix=f"{settings.base_path}/api/v1")
app.include_router(ws_router, prefix=settings.base_path)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
    )
