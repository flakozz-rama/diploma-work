from dataclasses import dataclass
from typing import ClassVar

from app.schemas import ExerciseType


@dataclass
class SquatThresholds:
    """Threshold values for squat form analysis."""

    # Knee angles
    standing_knee_angle: float = 170.0  # Fully extended
    bottom_knee_angle: float = 90.0  # Target depth
    min_depth_percentage: float = 0.7  # Minimum acceptable depth (70% of target)

    # Hip angles
    standing_hip_angle: float = 170.0
    bottom_hip_angle: float = 70.0

    # Spine
    max_forward_lean: float = 45.0  # Max acceptable forward lean from vertical

    # Knee valgus
    max_knee_valgus: float = 0.05  # Max inward deviation as ratio of hip width

    # Phase detection
    eccentric_threshold: float = 160.0  # Knee angle to start eccentric
    concentric_threshold: float = 100.0  # Knee angle to start concentric from bottom


@dataclass
class PushupThresholds:
    """Threshold values for push-up form analysis."""

    # Elbow angles
    top_elbow_angle: float = 170.0  # Arms extended
    bottom_elbow_angle: float = 90.0  # Full depth

    # Body alignment
    max_hip_sag: float = 15.0  # Max degrees below straight line
    max_hip_pike: float = 15.0  # Max degrees above straight line

    # Elbow flare
    max_elbow_flare: float = 60.0  # Max angle from body (ideal is ~45)

    # Phase detection
    eccentric_threshold: float = 160.0
    concentric_threshold: float = 100.0


@dataclass
class LungeThresholds:
    """Threshold values for lunge form analysis."""

    # Front knee
    target_front_knee_angle: float = 90.0
    min_front_knee_angle: float = 80.0
    max_front_knee_angle: float = 100.0

    # Back knee
    target_back_knee_angle: float = 90.0

    # Knee alignment
    max_knee_over_toe: float = 0.05  # Max forward of toe as ratio

    # Torso
    max_forward_lean: float = 20.0

    # Phase detection
    eccentric_threshold: float = 150.0
    concentric_threshold: float = 100.0


@dataclass
class PlankThresholds:
    """Threshold values for plank form analysis."""

    # Body alignment (shoulder-hip-ankle angle)
    ideal_body_angle: float = 180.0  # Perfectly straight
    max_hip_sag: float = 10.0  # Max degrees below straight
    max_hip_pike: float = 10.0  # Max degrees above straight

    # Neck alignment
    max_neck_drop: float = 20.0
    max_neck_extension: float = 20.0

    # Hold time
    min_hold_seconds: float = 1.0  # Minimum to count as a rep


@dataclass
class DeadliftThresholds:
    """Threshold values for deadlift form analysis."""

    # Hip hinge
    standing_hip_angle: float = 170.0
    bottom_hip_angle: float = 90.0

    # Spine
    max_spine_flexion: float = 10.0  # Max rounding from neutral

    # Knee
    min_knee_angle: float = 140.0  # Slight bend, not too much
    max_knee_angle: float = 175.0

    # Bar path (approximated by wrist position)
    max_bar_drift: float = 0.1  # Max horizontal deviation from start

    # Phase detection
    eccentric_threshold: float = 160.0
    concentric_threshold: float = 100.0


# Registry of thresholds by exercise type
EXERCISE_THRESHOLDS: dict[ExerciseType, type] = {
    ExerciseType.SQUAT: SquatThresholds,
    ExerciseType.PUSHUP: PushupThresholds,
    ExerciseType.LUNGE: LungeThresholds,
    ExerciseType.PLANK: PlankThresholds,
    ExerciseType.DEADLIFT: DeadliftThresholds,
}


def get_thresholds(exercise_type: ExerciseType):
    """Get the threshold dataclass for an exercise type."""
    threshold_class = EXERCISE_THRESHOLDS.get(exercise_type)
    if threshold_class is None:
        raise ValueError(f"No thresholds defined for exercise: {exercise_type}")
    return threshold_class()
