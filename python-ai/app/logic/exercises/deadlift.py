from app.logic.errors_codes import (
    DEADLIFT_BACK_ROUNDED,
    DEADLIFT_BAR_DRIFT,
    DEADLIFT_HIPS_RISING_FAST,
    DEADLIFT_KNEES_LOCKED,
    DEADLIFT_KNEES_TOO_BENT,
)
from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.phases import PhaseDetector
from app.logic.thresholds import DeadliftThresholds
from app.pose.types import LandmarkIndex, Point3D
from app.i18n import t
from app.schemas import ExerciseType, Facing, FormError, JointAngles, Phase


class DeadliftAnalyzer(BaseExerciseAnalyzer):
    """Analyzer for deadlift exercises."""

    exercise_type = ExerciseType.DEADLIFT

    def __init__(self, lang: str | None = None):
        self.thresholds = DeadliftThresholds()
        super().__init__(lang=lang)
        self._initial_wrist_x: float | None = None
        self._prev_hip_y: float | None = None
        self._prev_shoulder_y: float | None = None

    def _create_phase_detector(self) -> PhaseDetector:
        return PhaseDetector(
            eccentric_threshold=self.thresholds.eccentric_threshold,
            bottom_threshold=self.thresholds.bottom_hip_angle,
            concentric_threshold=self.thresholds.concentric_threshold,
            standing_threshold=self.thresholds.standing_hip_angle,
        )

    def _get_primary_angle(self, angles: JointAngles, facing: Facing) -> float:
        # Use hip angle as primary for deadlift
        left = angles.left_hip
        right = angles.right_hip

        if left is not None and right is not None:
            return (left + right) / 2
        elif left is not None:
            return left
        elif right is not None:
            return right
        else:
            return 180.0

    def _calculate_depth_percentage(
        self, landmarks: list[Point3D], angles: JointAngles, facing: Facing
    ) -> float:
        """Calculate deadlift depth based on hip hinge angle."""
        primary_angle = self._get_primary_angle(angles, facing)

        # Map hip angle to depth
        standing = self.thresholds.standing_hip_angle
        bottom = self.thresholds.bottom_hip_angle

        if standing == bottom:
            return 0.0

        depth = (standing - primary_angle) / (standing - bottom)
        return max(0.0, min(1.5, depth))

    def _detect_errors(
        self,
        landmarks: list[Point3D],
        angles: JointAngles,
        phase: Phase,
        facing: Facing,
    ) -> list[FormError]:
        errors = []

        if phase == Phase.STANDING:
            # Reset tracking on standing
            self._initial_wrist_x = None
            self._prev_hip_y = None
            self._prev_shoulder_y = None
            return errors

        # Get current positions
        left_wrist = landmarks[LandmarkIndex.LEFT_WRIST]
        right_wrist = landmarks[LandmarkIndex.RIGHT_WRIST]
        current_wrist_x = (left_wrist.x + right_wrist.x) / 2

        left_hip = landmarks[LandmarkIndex.LEFT_HIP]
        right_hip = landmarks[LandmarkIndex.RIGHT_HIP]
        current_hip_y = (left_hip.y + right_hip.y) / 2

        left_shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
        right_shoulder = landmarks[LandmarkIndex.RIGHT_SHOULDER]
        current_shoulder_y = (left_shoulder.y + right_shoulder.y) / 2

        # Initialize tracking
        if self._initial_wrist_x is None:
            self._initial_wrist_x = current_wrist_x

        # Check bar drift (wrist position as proxy for bar)
        bar_drift = abs(current_wrist_x - self._initial_wrist_x)
        if bar_drift > self.thresholds.max_bar_drift:
            errors.append(
                    FormError(
                        code=DEADLIFT_BAR_DRIFT.code,
                        severity=DEADLIFT_BAR_DRIFT.severity,
                        message=t(self.lang, DEADLIFT_BAR_DRIFT.message_key),
                        affected_joints=DEADLIFT_BAR_DRIFT.affected_joints,
                    )
                )

        # Check knee angle
        avg_knee = None
        if angles.left_knee is not None and angles.right_knee is not None:
            avg_knee = (angles.left_knee + angles.right_knee) / 2
        elif angles.left_knee is not None:
            avg_knee = angles.left_knee
        elif angles.right_knee is not None:
            avg_knee = angles.right_knee

        if avg_knee is not None:
            if avg_knee < self.thresholds.min_knee_angle:
                errors.append(
                    FormError(
                        code=DEADLIFT_KNEES_TOO_BENT.code,
                        severity=DEADLIFT_KNEES_TOO_BENT.severity,
                        message=t(self.lang, DEADLIFT_KNEES_TOO_BENT.message_key),
                        affected_joints=DEADLIFT_KNEES_TOO_BENT.affected_joints,
                    )
                )
            elif avg_knee > self.thresholds.max_knee_angle:
                errors.append(
                    FormError(
                        code=DEADLIFT_KNEES_LOCKED.code,
                        severity=DEADLIFT_KNEES_LOCKED.severity,
                        message=t(self.lang, DEADLIFT_KNEES_LOCKED.message_key),
                        affected_joints=DEADLIFT_KNEES_LOCKED.affected_joints,
                    )
                )

        # Check back rounding (spine angle)
        if angles.spine is not None:
            spine_deviation = abs(180.0 - angles.spine)
            if spine_deviation > self.thresholds.max_spine_flexion:
                errors.append(
                    FormError(
                        code=DEADLIFT_BACK_ROUNDED.code,
                        severity=DEADLIFT_BACK_ROUNDED.severity,
                        message=t(self.lang, DEADLIFT_BACK_ROUNDED.message_key),
                        affected_joints=DEADLIFT_BACK_ROUNDED.affected_joints,
                    )
                )

        # Check hips rising faster than shoulders during concentric
        if phase == Phase.CONCENTRIC and self._prev_hip_y is not None and self._prev_shoulder_y is not None:
            hip_rise = self._prev_hip_y - current_hip_y  # Positive = rising
            shoulder_rise = self._prev_shoulder_y - current_shoulder_y

            # If hips rise significantly more than shoulders
            if hip_rise > shoulder_rise + 0.02:  # 2% threshold
                errors.append(
                    FormError(
                        code=DEADLIFT_HIPS_RISING_FAST.code,
                        severity=DEADLIFT_HIPS_RISING_FAST.severity,
                        message=t(self.lang, DEADLIFT_HIPS_RISING_FAST.message_key),
                        affected_joints=DEADLIFT_HIPS_RISING_FAST.affected_joints,
                    )
                )

        # Update tracking
        self._prev_hip_y = current_hip_y
        self._prev_shoulder_y = current_shoulder_y

        return errors

    def reset(self) -> None:
        super().reset()
        self._initial_wrist_x = None
        self._prev_hip_y = None
        self._prev_shoulder_y = None
