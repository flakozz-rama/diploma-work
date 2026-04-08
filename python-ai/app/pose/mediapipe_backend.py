import numpy as np

from app.pose.backend import PoseBackend
from app.pose.types import Point3D


class MediaPipePoseBackend(PoseBackend):
    """MediaPipe BlazePose backend for pose estimation."""

    def __init__(
        self,
        model_complexity: int = 1,
        min_detection_confidence: float = 0.5,
        min_tracking_confidence: float = 0.5,
        static_image_mode: bool = False,
    ):
        """
        Initialize MediaPipe Pose.

        Args:
            model_complexity: 0, 1, or 2. Higher = more accurate but slower.
            min_detection_confidence: Minimum confidence for person detection.
            min_tracking_confidence: Minimum confidence for landmark tracking.
            static_image_mode: If True, treats each image independently (no tracking).
        """
        import mediapipe as mp

        self._mp_pose = mp.solutions.pose
        self._pose = self._mp_pose.Pose(
            model_complexity=model_complexity,
            min_detection_confidence=min_detection_confidence,
            min_tracking_confidence=min_tracking_confidence,
            static_image_mode=static_image_mode,
        )
        self._model_complexity = model_complexity

    def process_frame(self, frame: np.ndarray) -> list[Point3D] | None:
        """
        Process a single frame and extract pose landmarks.

        Args:
            frame: BGR image as numpy array

        Returns:
            List of 33 Point3D landmarks if pose detected, None otherwise
        """
        import cv2

        # Convert BGR to RGB
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

        # Process the frame
        results = self._pose.process(rgb_frame)

        if results.pose_landmarks is None:
            return None

        # Convert to list of Point3D
        landmarks = []
        for lm in results.pose_landmarks.landmark:
            landmarks.append(
                Point3D(
                    x=lm.x,
                    y=lm.y,
                    z=lm.z,
                    visibility=lm.visibility,
                )
            )

        return landmarks

    def close(self) -> None:
        """Release MediaPipe resources."""
        self._pose.close()

    @property
    def name(self) -> str:
        return f"mediapipe_complexity_{self._model_complexity}"
