import tempfile
from typing import Annotated

import cv2
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status, Request
from loguru import logger

from app.deps import ExerciseRegistryDep, PoseBackendDep, SessionManagerDep
from app.deps import VerifyApiKeyDep
from app.runtime.pipeline import FramePipeline
from app.i18n import normalize_lang, t
from app.schemas import (
    ExerciseListResponse,
    ExerciseType,
    SessionCreate,
    SessionInfo,
    SessionSummary,
    VideoAnalysisRequest,
    VideoAnalysisResponse,
)

router = APIRouter(tags=["analysis"])


def _lang(request: Request) -> str:
    return normalize_lang(request.headers.get("x-lang") or request.headers.get("accept-language"))


@router.get("/exercises", response_model=ExerciseListResponse)
async def list_exercises(
    _auth: VerifyApiKeyDep,
    registry: ExerciseRegistryDep,
    request: Request,
):
    """List all available exercises."""
    return ExerciseListResponse(exercises=registry.list_exercises(lang=_lang(request)))


@router.get("/exercises/{exercise_type}")
async def get_exercise_info(
    _auth: VerifyApiKeyDep,
    exercise_type: ExerciseType,
    registry: ExerciseRegistryDep,
    request: Request,
):
    """Get information about a specific exercise."""
    try:
        return registry.get_exercise_info(exercise_type, lang=_lang(request))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/sessions", response_model=SessionInfo)
async def create_session(
    _auth: VerifyApiKeyDep,
    request: SessionCreate,
    session_manager: SessionManagerDep,
    http_request: Request,
):
    """Create a new analysis session."""
    session = session_manager.create_session(
        exercise_type=request.exercise_type,
        user_id=request.user_id,
        lang=request.lang or _lang(http_request),
    )
    return session_manager.get_session_info(session.session_id)


@router.get("/sessions/{session_id}", response_model=SessionInfo)
async def get_session(
    _auth: VerifyApiKeyDep,
    session_id: str,
    session_manager: SessionManagerDep,
    request: Request,
):
    """Get session information."""
    info = session_manager.get_session_info(session_id)
    if info is None:
        raise HTTPException(status_code=404, detail=t(_lang(request), "error.session_not_found"))
    return info


@router.get("/sessions/{session_id}/summary", response_model=SessionSummary)
async def get_session_summary(
    _auth: VerifyApiKeyDep,
    session_id: str,
    session_manager: SessionManagerDep,
    request: Request,
):
    """Get summary for a completed session."""
    summary = session_manager.complete_session(session_id)
    if summary is None:
        raise HTTPException(status_code=404, detail=t(_lang(request), "error.session_not_found"))
    return summary


@router.delete("/sessions/{session_id}")
async def delete_session(
    _auth: VerifyApiKeyDep,
    session_id: str,
    session_manager: SessionManagerDep,
    request: Request,
):
    """Delete a session."""
    if not session_manager.delete_session(session_id):
        raise HTTPException(status_code=404, detail=t(_lang(request), "error.session_not_found"))
    return {"status": "deleted"}


@router.post("/analyze/video", response_model=VideoAnalysisResponse)
async def analyze_video(
    _auth: VerifyApiKeyDep,
    file: Annotated[UploadFile, File(description="Video file to analyze")],
    exercise_type: Annotated[ExerciseType, Form()],
    session_manager: SessionManagerDep,
    pose_backend: PoseBackendDep,
    request: Request,
):
    """
    Analyze an uploaded video file.

    Processes the video frame by frame and returns analysis results.
    """
    # Validate file type
    if not file.content_type or not file.content_type.startswith("video/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=t(_lang(request), "error.file_must_be_video"),
        )

    # Create session
    session = session_manager.create_session(exercise_type=exercise_type, lang=_lang(request))

    # Create pipeline
    pipeline = FramePipeline(pose_backend)

    try:
        # Save uploaded file temporarily
        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name

        # Open video
        cap = cv2.VideoCapture(tmp_path)
        if not cap.isOpened():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=t(_lang(request), "error.could_not_open_video"),
            )

        fps = cap.get(cv2.CAP_PROP_FPS) or 30
        frame_count = 0

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            # Calculate timestamp
            timestamp_ms = int(frame_count * 1000 / fps)

            # Extract landmarks
            landmarks = pipeline.extract_landmarks(frame)
            if landmarks is not None:
                # Apply smoothing
                if session.smoother is not None:
                    landmarks = session.smoother.smooth(
                        landmarks, timestamp_ms / 1000.0
                    )

                # Analyze
                if session.analyzer is not None:
                    analysis = session.analyzer.analyze_frame(landmarks, timestamp_ms)
                    session.frame_analyses.append(analysis)

            frame_count += 1

        cap.release()

        # Generate summary
        summary = session_manager.complete_session(session.session_id)

        logger.info(
            f"Video analysis complete: {frame_count} frames, {session.rep_count} reps"
        )

        return VideoAnalysisResponse(
            session_id=session.session_id,
            summary=summary,
            frame_analyses=session.frame_analyses if len(session.frame_analyses) < 1000 else None,
        )

    except Exception as e:
        logger.error(f"Video analysis failed: {e}")
        session_manager.delete_session(session.session_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=t(_lang(request), "error.video_analysis_failed"),
        )

    finally:
        # Cleanup temp file
        import os

        try:
            os.unlink(tmp_path)
        except Exception:
            pass
