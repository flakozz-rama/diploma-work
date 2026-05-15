import tempfile
from typing import Annotated

import cv2
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from loguru import logger

from app.deps import ExerciseRegistryDep, PoseBackendDep, SessionManagerDep
from app.deps import VerifyApiKeyDep
from app.runtime.pipeline import FramePipeline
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


@router.get("/exercises", response_model=ExerciseListResponse)
async def list_exercises(
    _auth: VerifyApiKeyDep,
    registry: ExerciseRegistryDep,
):
    """List all available exercises."""
    return ExerciseListResponse(exercises=registry.list_exercises())


@router.get("/exercises/{exercise_type}")
async def get_exercise_info(
    _auth: VerifyApiKeyDep,
    exercise_type: ExerciseType,
    registry: ExerciseRegistryDep,
):
    """Get information about a specific exercise."""
    try:
        return registry.get_exercise_info(exercise_type)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/sessions", response_model=SessionInfo)
async def create_session(
    _auth: VerifyApiKeyDep,
    request: SessionCreate,
    session_manager: SessionManagerDep,
):
    """Create a new analysis session."""
    session = session_manager.create_session(
        exercise_type=request.exercise_type,
        user_id=request.user_id,
    )
    return session_manager.get_session_info(session.session_id)


@router.get("/sessions/{session_id}", response_model=SessionInfo)
async def get_session(
    _auth: VerifyApiKeyDep,
    session_id: str,
    session_manager: SessionManagerDep,
):
    """Get session information."""
    info = session_manager.get_session_info(session_id)
    if info is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return info


@router.get("/sessions/{session_id}/summary", response_model=SessionSummary)
async def get_session_summary(
    _auth: VerifyApiKeyDep,
    session_id: str,
    session_manager: SessionManagerDep,
):
    """Get summary for a completed session."""
    summary = session_manager.complete_session(session_id)
    if summary is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return summary


@router.delete("/sessions/{session_id}")
async def delete_session(
    _auth: VerifyApiKeyDep,
    session_id: str,
    session_manager: SessionManagerDep,
):
    """Delete a session."""
    if not session_manager.delete_session(session_id):
        raise HTTPException(status_code=404, detail="Session not found")
    return {"status": "deleted"}


@router.post("/analyze/video", response_model=VideoAnalysisResponse)
async def analyze_video(
    _auth: VerifyApiKeyDep,
    file: Annotated[UploadFile, File(description="Video file to analyze")],
    exercise_type: Annotated[ExerciseType, Form()],
    session_manager: SessionManagerDep,
    pose_backend: PoseBackendDep,
):
    """
    Analyze an uploaded video file.

    Processes the video frame by frame and returns analysis results.
    """
    # Validate file type
    if not file.content_type or not file.content_type.startswith("video/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a video",
        )

    # Create session
    session = session_manager.create_session(exercise_type=exercise_type)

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
                detail="Could not open video file",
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
            detail=f"Analysis failed: {str(e)}",
        )

    finally:
        # Cleanup temp file
        import os

        try:
            os.unlink(tmp_path)
        except Exception:
            pass
