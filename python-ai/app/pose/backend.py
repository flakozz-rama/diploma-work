from abc import ABC, abstractmethod

import numpy as np

from app.pose.types import Point3D


class PoseBackend(ABC):
    """Abstract base class for pose estimation backends."""

    @abstractmethod
    def process_frame(self, frame: np.ndarray) -> list[Point3D] | None:
        """
        Process a single frame and return detected landmarks.

        Args:
            frame: BGR image as numpy array (H, W, 3)

        Returns:
            List of 33 Point3D landmarks if pose detected, None otherwise
        """
        pass

    @abstractmethod
    def close(self) -> None:
        """Release any resources held by the backend."""
        pass

    @property
    @abstractmethod
    def name(self) -> str:
        """Return the name of this backend."""
        pass
