import json
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from loguru import logger
from pydantic import ValidationError

from app.config import settings
from app.deps import get_pose_backend, get_session_manager
from app.runtime.pipeline import FramePipeline
from app.i18n import normalize_lang, t
from app.schemas import (
    Landmark,
    WSAnalysisResult,
    WSErrorMessage,
    WSFrameMessage,
    WSLandmarksMessage,
    WSSessionEnd,
)

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/session/{session_id}")
async def websocket_session(websocket: WebSocket, session_id: str):
    """
    WebSocket endpoint for real-time exercise analysis.

    Clients can send either:
    - Frame messages: Base64 encoded video frames
    - Landmarks messages: Pre-extracted pose landmarks

    Server responds with analysis results for each frame.
    """
    # Optional API-key auth (disabled if settings.api_key is empty).
    # For WS clients that cannot set headers, allow `?api_key=...` query param.
    if settings.api_key:
        ws_api_key = websocket.headers.get("x-api-key") or websocket.query_params.get(
            "api_key"
        )
        if not ws_api_key or ws_api_key != settings.api_key:
            await websocket.close(code=4401)
            return

    await websocket.accept()
    lang = normalize_lang(
        websocket.query_params.get("lang")
        or websocket.headers.get("x-lang")
        or websocket.headers.get("accept-language")
    )

    try:
        # Get dependencies
        session_manager = get_session_manager()
        pose_backend = get_pose_backend()

        # Get session
        session = session_manager.get_session(session_id)
        if session is None:
            await send_error(websocket, "SESSION_NOT_FOUND", t(lang, "error.session_not_found"))
            await websocket.close(code=4004)
            return
        # Allow WS to override language for the session.
        session.lang = lang
        if session.analyzer is not None:
            session.analyzer.lang = lang

        # Create pipeline
        pipeline = FramePipeline(pose_backend)

        logger.info(f"WebSocket connected for session {session_id}")

        while True:
            # Receive message
            try:
                data = await websocket.receive_text()
                message = json.loads(data)
            except json.JSONDecodeError:
                await send_error(websocket, "INVALID_JSON", t(lang, "error.invalid_json"))
                continue

            msg_type = message.get("type")

            if msg_type == "frame":
                # Process frame message
                try:
                    frame_msg = WSFrameMessage(**message)
                    if (
                        frame_msg.data
                        and len(frame_msg.data.encode("utf-8")) > settings.max_ws_message_bytes
                    ):
                        await send_error(
                            websocket,
                            "FRAME_TOO_LARGE",
                            t(lang, "error.frame_too_large"),
                        )
                        continue
                    analysis = pipeline.process_frame(
                        session=session,
                        frame_data=frame_msg.data,
                        timestamp_ms=frame_msg.timestamp_ms,
                    )

                    if analysis is not None:
                        await websocket.send_json(
                            WSAnalysisResult(
                                type="analysis",
                                frame_analysis=analysis,
                            ).model_dump(mode="json")
                        )
                    else:
                        await send_error(
                            websocket,
                            "POSE_NOT_DETECTED",
                            t(lang, "error.pose_not_detected"),
                        )

                except ValidationError as e:
                    await send_error(
                        websocket, "INVALID_FRAME", t(lang, "error.invalid_frame")
                    )

            elif msg_type == "landmarks":
                # Process landmarks message
                try:
                    landmarks_msg = WSLandmarksMessage(**message)
                    analysis = pipeline.process_landmarks(
                        session=session,
                        landmarks_data=landmarks_msg.landmarks,
                        timestamp_ms=landmarks_msg.timestamp_ms,
                    )

                    if analysis is not None:
                        await websocket.send_json(
                            WSAnalysisResult(
                                type="analysis",
                                frame_analysis=analysis,
                            ).model_dump(mode="json")
                        )
                    else:
                        await send_error(
                            websocket,
                            "ANALYSIS_FAILED",
                            t(lang, "error.analysis_failed"),
                        )

                except ValidationError as e:
                    await send_error(
                        websocket, "INVALID_LANDMARKS", t(lang, "error.invalid_landmarks")
                    )

            elif msg_type == "end":
                # End session
                summary = session_manager.complete_session(session_id)
                if summary:
                    await websocket.send_json(
                        WSSessionEnd(
                            type="session_end",
                            summary=summary,
                        ).model_dump(mode="json")
                    )
                break

            elif msg_type == "ping":
                await websocket.send_json({"type": "pong"})

            else:
                await send_error(
                    websocket, "UNKNOWN_MESSAGE", t(lang, "error.unknown_message_type")
                )

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected for session {session_id}")

    except Exception as e:
        logger.error(f"WebSocket error for session {session_id}: {e}")
        try:
            await send_error(websocket, "INTERNAL_ERROR", str(e))
        except Exception:
            pass

    finally:
        try:
            await websocket.close()
        except Exception:
            pass


async def send_error(websocket: WebSocket, code: str, message: str) -> None:
    """Send an error message to the client."""
    try:
        await websocket.send_json(
            WSErrorMessage(type="error", code=code, message=message).model_dump()
        )
    except Exception:
        pass
