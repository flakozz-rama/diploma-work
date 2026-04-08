import numpy as np

from app.pose.types import LandmarkIndex, Point3D


def normalize_landmarks(
    landmarks: list[Point3D],
    reference_point: LandmarkIndex = LandmarkIndex.LEFT_HIP,
    scale_reference: tuple[LandmarkIndex, LandmarkIndex] = (
        LandmarkIndex.LEFT_HIP,
        LandmarkIndex.RIGHT_HIP,
    ),
) -> list[Point3D]:
    """
    Normalize landmarks to be position and scale invariant.

    Centers landmarks on the reference point (default: left hip) and scales
    based on the distance between two reference points (default: hip width).

    Args:
        landmarks: List of 33 Point3D landmarks
        reference_point: Landmark index to center on
        scale_reference: Tuple of two landmark indices for scale normalization

    Returns:
        Normalized list of Point3D landmarks
    """
    if len(landmarks) != 33:
        raise ValueError(f"Expected 33 landmarks, got {len(landmarks)}")

    # Get reference point for centering
    ref = landmarks[reference_point]

    # Calculate scale factor from reference distance
    p1 = landmarks[scale_reference[0]]
    p2 = landmarks[scale_reference[1]]
    scale_dist = np.sqrt(
        (p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2 + (p2.z - p1.z) ** 2
    )

    # Avoid division by zero
    if scale_dist < 1e-6:
        scale_dist = 1.0

    # Normalize each landmark
    normalized = []
    for lm in landmarks:
        normalized.append(
            Point3D(
                x=(lm.x - ref.x) / scale_dist,
                y=(lm.y - ref.y) / scale_dist,
                z=(lm.z - ref.z) / scale_dist,
                visibility=lm.visibility,
            )
        )

    return normalized


def get_body_center(landmarks: list[Point3D]) -> Point3D:
    """
    Calculate the body center as the midpoint between hips.

    Args:
        landmarks: List of 33 Point3D landmarks

    Returns:
        Point3D representing the body center
    """
    left_hip = landmarks[LandmarkIndex.LEFT_HIP]
    right_hip = landmarks[LandmarkIndex.RIGHT_HIP]

    return Point3D(
        x=(left_hip.x + right_hip.x) / 2,
        y=(left_hip.y + right_hip.y) / 2,
        z=(left_hip.z + right_hip.z) / 2,
        visibility=min(left_hip.visibility, right_hip.visibility),
    )


def get_torso_length(landmarks: list[Point3D]) -> float:
    """
    Calculate the torso length (shoulder center to hip center).

    Args:
        landmarks: List of 33 Point3D landmarks

    Returns:
        Torso length in normalized coordinates
    """
    left_shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
    right_shoulder = landmarks[LandmarkIndex.RIGHT_SHOULDER]
    left_hip = landmarks[LandmarkIndex.LEFT_HIP]
    right_hip = landmarks[LandmarkIndex.RIGHT_HIP]

    # Shoulder center
    shoulder_x = (left_shoulder.x + right_shoulder.x) / 2
    shoulder_y = (left_shoulder.y + right_shoulder.y) / 2

    # Hip center
    hip_x = (left_hip.x + right_hip.x) / 2
    hip_y = (left_hip.y + right_hip.y) / 2

    return np.sqrt((shoulder_x - hip_x) ** 2 + (shoulder_y - hip_y) ** 2)
