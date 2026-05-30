from enum import IntEnum
from typing import NamedTuple


class LandmarkIndex(IntEnum):
    """MediaPipe BlazePose 33 landmark indices."""

    NOSE = 0
    LEFT_EYE_INNER = 1
    LEFT_EYE = 2
    LEFT_EYE_OUTER = 3
    RIGHT_EYE_INNER = 4
    RIGHT_EYE = 5
    RIGHT_EYE_OUTER = 6
    LEFT_EAR = 7
    RIGHT_EAR = 8
    MOUTH_LEFT = 9
    MOUTH_RIGHT = 10
    LEFT_SHOULDER = 11
    RIGHT_SHOULDER = 12
    LEFT_ELBOW = 13
    RIGHT_ELBOW = 14
    LEFT_WRIST = 15
    RIGHT_WRIST = 16
    LEFT_PINKY = 17
    RIGHT_PINKY = 18
    LEFT_INDEX = 19
    RIGHT_INDEX = 20
    LEFT_THUMB = 21
    RIGHT_THUMB = 22
    LEFT_HIP = 23
    RIGHT_HIP = 24
    LEFT_KNEE = 25
    RIGHT_KNEE = 26
    LEFT_ANKLE = 27
    RIGHT_ANKLE = 28
    LEFT_HEEL = 29
    RIGHT_HEEL = 30
    LEFT_FOOT_INDEX = 31
    RIGHT_FOOT_INDEX = 32


class Point3D(NamedTuple):
    """3D point with visibility score."""

    x: float
    y: float
    z: float
    visibility: float = 1.0

    def to_2d(self) -> tuple[float, float]:
        return (self.x, self.y)


BODY_CONNECTIONS = [
    # Face
    (LandmarkIndex.NOSE, LandmarkIndex.LEFT_EYE_INNER),
    (LandmarkIndex.LEFT_EYE_INNER, LandmarkIndex.LEFT_EYE),
    (LandmarkIndex.LEFT_EYE, LandmarkIndex.LEFT_EYE_OUTER),
    (LandmarkIndex.LEFT_EYE_OUTER, LandmarkIndex.LEFT_EAR),
    (LandmarkIndex.NOSE, LandmarkIndex.RIGHT_EYE_INNER),
    (LandmarkIndex.RIGHT_EYE_INNER, LandmarkIndex.RIGHT_EYE),
    (LandmarkIndex.RIGHT_EYE, LandmarkIndex.RIGHT_EYE_OUTER),
    (LandmarkIndex.RIGHT_EYE_OUTER, LandmarkIndex.RIGHT_EAR),
    (LandmarkIndex.MOUTH_LEFT, LandmarkIndex.MOUTH_RIGHT),
    # Torso
    (LandmarkIndex.LEFT_SHOULDER, LandmarkIndex.RIGHT_SHOULDER),
    (LandmarkIndex.LEFT_SHOULDER, LandmarkIndex.LEFT_HIP),
    (LandmarkIndex.RIGHT_SHOULDER, LandmarkIndex.RIGHT_HIP),
    (LandmarkIndex.LEFT_HIP, LandmarkIndex.RIGHT_HIP),
    # Left arm
    (LandmarkIndex.LEFT_SHOULDER, LandmarkIndex.LEFT_ELBOW),
    (LandmarkIndex.LEFT_ELBOW, LandmarkIndex.LEFT_WRIST),
    (LandmarkIndex.LEFT_WRIST, LandmarkIndex.LEFT_PINKY),
    (LandmarkIndex.LEFT_WRIST, LandmarkIndex.LEFT_INDEX),
    (LandmarkIndex.LEFT_WRIST, LandmarkIndex.LEFT_THUMB),
    (LandmarkIndex.LEFT_PINKY, LandmarkIndex.LEFT_INDEX),
    # Right arm
    (LandmarkIndex.RIGHT_SHOULDER, LandmarkIndex.RIGHT_ELBOW),
    (LandmarkIndex.RIGHT_ELBOW, LandmarkIndex.RIGHT_WRIST),
    (LandmarkIndex.RIGHT_WRIST, LandmarkIndex.RIGHT_PINKY),
    (LandmarkIndex.RIGHT_WRIST, LandmarkIndex.RIGHT_INDEX),
    (LandmarkIndex.RIGHT_WRIST, LandmarkIndex.RIGHT_THUMB),
    (LandmarkIndex.RIGHT_PINKY, LandmarkIndex.RIGHT_INDEX),
    # Left leg
    (LandmarkIndex.LEFT_HIP, LandmarkIndex.LEFT_KNEE),
    (LandmarkIndex.LEFT_KNEE, LandmarkIndex.LEFT_ANKLE),
    (LandmarkIndex.LEFT_ANKLE, LandmarkIndex.LEFT_HEEL),
    (LandmarkIndex.LEFT_ANKLE, LandmarkIndex.LEFT_FOOT_INDEX),
    (LandmarkIndex.LEFT_HEEL, LandmarkIndex.LEFT_FOOT_INDEX),
    # Right leg
    (LandmarkIndex.RIGHT_HIP, LandmarkIndex.RIGHT_KNEE),
    (LandmarkIndex.RIGHT_KNEE, LandmarkIndex.RIGHT_ANKLE),
    (LandmarkIndex.RIGHT_ANKLE, LandmarkIndex.RIGHT_HEEL),
    (LandmarkIndex.RIGHT_ANKLE, LandmarkIndex.RIGHT_FOOT_INDEX),
    (LandmarkIndex.RIGHT_HEEL, LandmarkIndex.RIGHT_FOOT_INDEX),
]

# Joint triplets for angle calculation (point1, vertex, point2)
JOINT_ANGLE_DEFINITIONS = {
    "left_knee": (LandmarkIndex.LEFT_HIP, LandmarkIndex.LEFT_KNEE, LandmarkIndex.LEFT_ANKLE),
    "right_knee": (LandmarkIndex.RIGHT_HIP, LandmarkIndex.RIGHT_KNEE, LandmarkIndex.RIGHT_ANKLE),
    "left_hip": (LandmarkIndex.LEFT_SHOULDER, LandmarkIndex.LEFT_HIP, LandmarkIndex.LEFT_KNEE),
    "right_hip": (LandmarkIndex.RIGHT_SHOULDER, LandmarkIndex.RIGHT_HIP, LandmarkIndex.RIGHT_KNEE),
    "left_elbow": (LandmarkIndex.LEFT_SHOULDER, LandmarkIndex.LEFT_ELBOW, LandmarkIndex.LEFT_WRIST),
    "right_elbow": (LandmarkIndex.RIGHT_SHOULDER, LandmarkIndex.RIGHT_ELBOW, LandmarkIndex.RIGHT_WRIST),
    "left_shoulder": (LandmarkIndex.LEFT_ELBOW, LandmarkIndex.LEFT_SHOULDER, LandmarkIndex.LEFT_HIP),
    "right_shoulder": (LandmarkIndex.RIGHT_ELBOW, LandmarkIndex.RIGHT_SHOULDER, LandmarkIndex.RIGHT_HIP),
    "left_ankle": (LandmarkIndex.LEFT_KNEE, LandmarkIndex.LEFT_ANKLE, LandmarkIndex.LEFT_FOOT_INDEX),
    "right_ankle": (LandmarkIndex.RIGHT_KNEE, LandmarkIndex.RIGHT_ANKLE, LandmarkIndex.RIGHT_FOOT_INDEX),
}

# MediaPipe visibility can be quite low for lower-body landmarks depending on
# framing (e.g., hips/knees partially out of view). A high threshold causes most
# joint angles to become `None` and breaks phase detection / UI feedback.
MIN_VISIBILITY_THRESHOLD = 0.1
