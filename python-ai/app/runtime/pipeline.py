import base64
import time

import cv2
import numpy as np
from loguru import logger

from app.pose.backend import PoseBackend
from app.pose.types import Point3D
from app.runtime.session_state import SessionState
from app.schemas import FrameAnalysis, Landmark


class FramePipeline:
    """Pipeline for processing video frames."""

    def __init__(self, pose_backend: PoseBackend):
        self._pose_backend = pose_backend

    def decode_base64_frame(self, data: str) -> np.ndarray | None:
        """
        Decode a base64 encoded frame.

        Args:
            data: Base64 encoded image data

        Returns:
            Decoded frame as numpy array, or None if decoding fails
        """
        try:
            # Remove data URL prefix if present
            if "," in data:
                data = data.split(",", 1)[1]

            # Decode base64
            img_bytes = base64.b64decode(data)

            # Convert to numpy array
            nparr = np.frombuffer(img_bytes, np.uint8)

            # Decode image
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

            return frame

        except Exception as e:
            logger.error(f"Failed to decode frame: {e}")
            return None

    def extract_landmarks(self, frame: np.ndarray) -> list[Point3D] | None:
        """
        Extract pose landmarks from a frame.

        Args:
            frame: BGR image as numpy array

        Returns:
            List of 33 Point3D landmarks, or None if no pose detected
        """
        return self._pose_backend.process_frame(frame)

    def process_frame(
        self,
        session: SessionState,
        frame_data: str,
        timestamp_ms: int,
    ) -> FrameAnalysis | None:
        """
        Process a single frame through the full pipeline.

        Args:
            session: Current session state
            frame_data: Base64 encoded frame
            timestamp_ms: Frame timestamp in milliseconds

        Returns:
            FrameAnalysis result, or None if processing fails
        """
        # Decode frame
        frame = self.decode_base64_frame(frame_data)
        if frame is None:
            return None

        # Extract landmarks
        landmarks = self.extract_landmarks(frame)
        if landmarks is None:
            return None

        # Apply smoothing
        if session.smoother is not None:
            timestamp_sec = timestamp_ms / 1000.0
            landmarks = session.smoother.smooth(landmarks, timestamp_sec)

        # Analyze with exercise-specific analyzer
        if session.analyzer is None:
            return None

        analysis = session.analyzer.analyze_frame(landmarks, timestamp_ms)

        # Add landmarks to analysis for visualization
        analysis.landmarks = [
            Landmark(x=lm.x, y=lm.y, z=lm.z, visibility=lm.visibility)
            for lm in landmarks
        ]

        # Track duration without storing every frame (keeps WS sessions lightweight).
        if session.first_timestamp_ms is None:
            session.first_timestamp_ms = timestamp_ms
        session.last_timestamp_ms = timestamp_ms
        session.total_frames += 1
        session.update_activity()

        return analysis

    def process_landmarks(
        self,
        session: SessionState,
        landmarks_data: list[Landmark],
        timestamp_ms: int,
    ) -> FrameAnalysis | None:
        """
        Process pre-extracted landmarks (e.g., from client-side detection).

        Args:
            session: Current session state
            landmarks_data: List of Landmark schemas
            timestamp_ms: Frame timestamp in milliseconds

        Returns:
            FrameAnalysis result, or None if processing fails
        """
        # Convert to Point3D
        landmarks = [
            Point3D(x=lm.x, y=lm.y, z=lm.z, visibility=lm.visibility)
            for lm in landmarks_data
        ]

        if len(landmarks) != 33:
            logger.warning(f"Expected 33 landmarks, got {len(landmarks)}")
            return None

        # Apply smoothing
        if session.smoother is not None:
            timestamp_sec = timestamp_ms / 1000.0
            landmarks = session.smoother.smooth(landmarks, timestamp_sec)

        # Analyze
        if session.analyzer is None:
            return None

        analysis = session.analyzer.analyze_frame(landmarks, timestamp_ms)

        # Add landmarks to analysis for visualization
        analysis.landmarks = [
            Landmark(x=lm.x, y=lm.y, z=lm.z, visibility=lm.visibility)
            for lm in landmarks
        ]

        if session.first_timestamp_ms is None:
            session.first_timestamp_ms = timestamp_ms
        session.last_timestamp_ms = timestamp_ms
        session.total_frames += 1
        session.update_activity()

        return analysis


def create_pipeline(pose_backend: PoseBackend) -> FramePipeline:
    """Create a frame processing pipeline."""
    return FramePipeline(pose_backend)
