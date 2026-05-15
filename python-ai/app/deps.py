from typing import Annotated

from fastapi import Depends, Header, HTTPException, status

from app.config import Settings, get_settings


def get_settings_dep() -> Settings:
    """Dependency for getting application settings."""
    return get_settings()


SettingsDep = Annotated[Settings, Depends(get_settings_dep)]


# Pose backend singleton (initialized in lifespan)
_pose_backend = None


def get_pose_backend():
    """Get the initialized pose estimation backend."""
    if _pose_backend is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Pose estimation backend not initialized",
        )
    return _pose_backend


def set_pose_backend(backend):
    """Set the pose estimation backend (called during startup)."""
    global _pose_backend
    _pose_backend = backend


PoseBackendDep = Annotated[object, Depends(get_pose_backend)]


# Session manager singleton (initialized in lifespan)
_session_manager = None


def get_session_manager():
    """Get the session manager instance."""
    if _session_manager is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Session manager not initialized",
        )
    return _session_manager


def set_session_manager(manager):
    """Set the session manager (called during startup)."""
    global _session_manager
    _session_manager = manager


SessionManagerDep = Annotated[object, Depends(get_session_manager)]


# Exercise registry singleton
_exercise_registry = None


def get_exercise_registry():
    """Get the exercise analyzer registry."""
    if _exercise_registry is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Exercise registry not initialized",
        )
    return _exercise_registry


def set_exercise_registry(registry):
    """Set the exercise registry (called during startup)."""
    global _exercise_registry
    _exercise_registry = registry


ExerciseRegistryDep = Annotated[object, Depends(get_exercise_registry)]


def verify_api_key(
    settings: SettingsDep,
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
) -> None:
    """
    Optional API key protection.

    If settings.api_key is empty -> auth disabled.
    Otherwise require `X-API-Key` header to match.
    """
    if not settings.api_key:
        return
    if not x_api_key or x_api_key != settings.api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )


VerifyApiKeyDep = Annotated[None, Depends(verify_api_key)]
