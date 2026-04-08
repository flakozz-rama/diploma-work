from app.pose.types import LandmarkIndex, MIN_VISIBILITY_THRESHOLD, Point3D
from app.schemas import Facing


def detect_facing(landmarks: list[Point3D]) -> Facing:
    """
    Detect which direction the body is facing based on landmark positions.

    Uses shoulder positions and their relative z-depth to determine orientation.

    Args:
        landmarks: List of 33 Point3D landmarks

    Returns:
        Facing enum indicating body orientation
    """
    left_shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
    right_shoulder = landmarks[LandmarkIndex.RIGHT_SHOULDER]
    left_hip = landmarks[LandmarkIndex.LEFT_HIP]
    right_hip = landmarks[LandmarkIndex.RIGHT_HIP]

    # Check visibility
    if any(
        p.visibility < MIN_VISIBILITY_THRESHOLD
        for p in [left_shoulder, right_shoulder, left_hip, right_hip]
    ):
        return Facing.UNKNOWN

    # Calculate shoulder width and depth difference
    shoulder_width = abs(right_shoulder.x - left_shoulder.x)
    shoulder_depth_diff = right_shoulder.z - left_shoulder.z

    hip_width = abs(right_hip.x - left_hip.x)
    hip_depth_diff = right_hip.z - left_hip.z

    # Average the depth differences
    avg_depth_diff = (shoulder_depth_diff + hip_depth_diff) / 2

    # Threshold for depth difference relative to width
    depth_threshold = 0.3

    # If depth difference is significant, person is facing side
    if abs(avg_depth_diff) > depth_threshold:
        if avg_depth_diff > 0:
            # Right side is further back -> facing left
            return Facing.LEFT
        else:
            # Left side is further back -> facing right
            return Facing.RIGHT

    # Check if facing front or back using nose position
    nose = landmarks[LandmarkIndex.NOSE]
    shoulder_center_z = (left_shoulder.z + right_shoulder.z) / 2

    if nose.visibility >= MIN_VISIBILITY_THRESHOLD:
        # If nose is in front of shoulders (smaller z), facing front
        if nose.z < shoulder_center_z - 0.05:
            return Facing.FRONT
        elif nose.z > shoulder_center_z + 0.05:
            return Facing.BACK

    # Default to front if unclear
    return Facing.FRONT


def is_side_view(facing: Facing) -> bool:
    """Check if the current facing is a side view."""
    return facing in (Facing.LEFT, Facing.RIGHT)


def is_front_back_view(facing: Facing) -> bool:
    """Check if the current facing is front or back view."""
    return facing in (Facing.FRONT, Facing.BACK)


def get_visible_side(facing: Facing) -> str:
    """
    Get which side of the body is more visible based on facing.

    For side views, returns which side is facing the camera.
    For front/back views, returns 'both'.
    """
    if facing == Facing.LEFT:
        return "left"
    elif facing == Facing.RIGHT:
        return "right"
    else:
        return "both"
