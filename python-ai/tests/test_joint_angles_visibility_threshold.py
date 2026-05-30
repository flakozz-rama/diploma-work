from app.logic.features import calculate_joint_angles
from app.pose.types import LandmarkIndex, Point3D


def _blank_landmarks(visibility: float) -> list[Point3D]:
    # 33 landmarks with sane defaults; overwrite the ones we care about.
    return [Point3D(0.0, 0.0, 0.0, visibility=visibility) for _ in range(33)]


def test_calculate_joint_angles_not_none_with_low_but_usable_visibility() -> None:
    landmarks = _blank_landmarks(visibility=0.2)

    # Simple geometry for left knee: hip (0,0), knee (0,1), ankle (1,1) => 90deg.
    landmarks[LandmarkIndex.LEFT_HIP] = Point3D(0.0, 0.0, 0.0, visibility=0.2)
    landmarks[LandmarkIndex.LEFT_KNEE] = Point3D(0.0, 1.0, 0.0, visibility=0.2)
    landmarks[LandmarkIndex.LEFT_ANKLE] = Point3D(1.0, 1.0, 0.0, visibility=0.2)

    angles = calculate_joint_angles(landmarks)
    assert angles.left_knee is not None
    assert 85.0 <= angles.left_knee <= 95.0


def test_calculate_joint_angles_none_when_visibility_too_low() -> None:
    landmarks = _blank_landmarks(visibility=0.05)
    landmarks[LandmarkIndex.LEFT_HIP] = Point3D(0.0, 0.0, 0.0, visibility=0.05)
    landmarks[LandmarkIndex.LEFT_KNEE] = Point3D(0.0, 1.0, 0.0, visibility=0.05)
    landmarks[LandmarkIndex.LEFT_ANKLE] = Point3D(1.0, 1.0, 0.0, visibility=0.05)

    angles = calculate_joint_angles(landmarks)
    assert angles.left_knee is None

