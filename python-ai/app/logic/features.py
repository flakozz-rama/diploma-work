import math

import numpy as np

from app.pose.types import JOINT_ANGLE_DEFINITIONS, LandmarkIndex, MIN_VISIBILITY_THRESHOLD, Point3D
from app.schemas import JointAngles


def calculate_angle(p1: Point3D, vertex: Point3D, p2: Point3D) -> float | None:
    """
    Calculate the angle at the vertex point formed by p1-vertex-p2.

    Args:
        p1: First point
        vertex: Vertex point (where the angle is measured)
        p2: Second point

    Returns:
        Angle in degrees (0-180), or None if any point has low visibility
    """
    # Check visibility
    if any(
        p.visibility < MIN_VISIBILITY_THRESHOLD for p in [p1, vertex, p2]
    ):
        return None

    # Create vectors
    v1 = np.array([p1.x - vertex.x, p1.y - vertex.y, p1.z - vertex.z])
    v2 = np.array([p2.x - vertex.x, p2.y - vertex.y, p2.z - vertex.z])

    # Calculate angle using dot product
    cos_angle = np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2) + 1e-8)
    cos_angle = np.clip(cos_angle, -1.0, 1.0)
    angle_rad = np.arccos(cos_angle)

    return math.degrees(angle_rad)


def calculate_joint_angles(landmarks: list[Point3D]) -> JointAngles:
    """
    Calculate all joint angles from landmarks.

    Args:
        landmarks: List of 33 Point3D landmarks

    Returns:
        JointAngles with calculated angles
    """
    angles = {}

    for joint_name, (p1_idx, vertex_idx, p2_idx) in JOINT_ANGLE_DEFINITIONS.items():
        angle = calculate_angle(
            landmarks[p1_idx],
            landmarks[vertex_idx],
            landmarks[p2_idx],
        )
        angles[joint_name] = angle

    # Calculate spine angle (between shoulders, hip center, and vertical)
    left_shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
    right_shoulder = landmarks[LandmarkIndex.RIGHT_SHOULDER]
    left_hip = landmarks[LandmarkIndex.LEFT_HIP]
    right_hip = landmarks[LandmarkIndex.RIGHT_HIP]

    if all(
        p.visibility >= MIN_VISIBILITY_THRESHOLD
        for p in [left_shoulder, right_shoulder, left_hip, right_hip]
    ):
        # Shoulder center
        shoulder_center = Point3D(
            x=(left_shoulder.x + right_shoulder.x) / 2,
            y=(left_shoulder.y + right_shoulder.y) / 2,
            z=(left_shoulder.z + right_shoulder.z) / 2,
            visibility=min(left_shoulder.visibility, right_shoulder.visibility),
        )

        # Hip center
        hip_center = Point3D(
            x=(left_hip.x + right_hip.x) / 2,
            y=(left_hip.y + right_hip.y) / 2,
            z=(left_hip.z + right_hip.z) / 2,
            visibility=min(left_hip.visibility, right_hip.visibility),
        )

        # Virtual point directly above hip (for vertical reference)
        vertical_ref = Point3D(
            x=hip_center.x,
            y=hip_center.y - 0.5,  # Y decreases upward in image coordinates
            z=hip_center.z,
            visibility=1.0,
        )

        angles["spine"] = calculate_angle(shoulder_center, hip_center, vertical_ref)
    else:
        angles["spine"] = None

    return JointAngles(**angles)


def calculate_horizontal_distance(p1: Point3D, p2: Point3D) -> float:
    """Calculate horizontal (x-axis) distance between two points."""
    return abs(p2.x - p1.x)


def calculate_vertical_distance(p1: Point3D, p2: Point3D) -> float:
    """Calculate vertical (y-axis) distance between two points."""
    return abs(p2.y - p1.y)


def calculate_depth_ratio(
    landmarks: list[Point3D],
    joint_idx: LandmarkIndex,
    reference_high: LandmarkIndex,
    reference_low: LandmarkIndex,
) -> float:
    """
    Calculate how deep a joint has descended relative to reference points.

    Returns 0-1 where 0 means at reference_high level and 1 means at reference_low level.
    Values can exceed 1 if joint goes below reference_low.
    """
    joint = landmarks[joint_idx]
    high = landmarks[reference_high]
    low = landmarks[reference_low]

    total_range = low.y - high.y
    if abs(total_range) < 1e-6:
        return 0.0

    current_depth = joint.y - high.y
    return current_depth / total_range


def calculate_knee_over_toe(landmarks: list[Point3D], side: str = "left") -> float:
    """
    Calculate how far the knee is forward relative to the ankle and toe.

    Returns positive if knee is past toe, negative if knee is behind toe.
    """
    if side == "left":
        knee = landmarks[LandmarkIndex.LEFT_KNEE]
        ankle = landmarks[LandmarkIndex.LEFT_ANKLE]
        toe = landmarks[LandmarkIndex.LEFT_FOOT_INDEX]
    else:
        knee = landmarks[LandmarkIndex.RIGHT_KNEE]
        ankle = landmarks[LandmarkIndex.RIGHT_ANKLE]
        toe = landmarks[LandmarkIndex.RIGHT_FOOT_INDEX]

    # X difference between knee and toe (positive = knee past toe)
    return knee.x - toe.x


def calculate_knee_valgus(landmarks: list[Point3D], side: str = "left") -> float:
    """
    Calculate knee valgus (inward collapse) angle.

    Returns the horizontal deviation of the knee from the line connecting hip to ankle.
    Positive values indicate knee caving inward.
    """
    if side == "left":
        hip = landmarks[LandmarkIndex.LEFT_HIP]
        knee = landmarks[LandmarkIndex.LEFT_KNEE]
        ankle = landmarks[LandmarkIndex.LEFT_ANKLE]
    else:
        hip = landmarks[LandmarkIndex.RIGHT_HIP]
        knee = landmarks[LandmarkIndex.RIGHT_KNEE]
        ankle = landmarks[LandmarkIndex.RIGHT_ANKLE]

    # Expected knee position (on the line from hip to ankle)
    t = (knee.y - hip.y) / (ankle.y - hip.y + 1e-8)
    expected_x = hip.x + t * (ankle.x - hip.x)

    # For left side, inward means knee x > expected (moving right toward center)
    # For right side, inward means knee x < expected (moving left toward center)
    deviation = knee.x - expected_x

    if side == "right":
        deviation = -deviation

    return deviation
