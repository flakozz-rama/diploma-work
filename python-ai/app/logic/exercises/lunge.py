from app.logic.errors_codes import (
    LUNGE_BACK_KNEE_HIGH,
    LUNGE_KNEE_OVER_TOE,
    LUNGE_KNEE_VALGUS,
    LUNGE_TORSO_LEAN,
)
from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.features import calculate_knee_over_toe, calculate_knee_valgus
from app.logic.phases import PhaseDetector
from app.logic.thresholds import LungeThresholds
from app.pose.types import LandmarkIndex, Point3D
from app.i18n import t
from app.schemas import ExerciseType, Facing, FormError, JointAngles, Phase


class LungeAnalyzer(BaseExerciseAnalyzer):
    """Analyzer for lunge exercises."""

    exercise_type = ExerciseType.LUNGE

    def __init__(self, lang: str | None = None):
        self.thresholds = LungeThresholds()
        super().__init__(lang=lang)
        self._leading_leg = "left"  # Track which leg is forward

    def _create_phase_detector(self) -> PhaseDetector:
        return PhaseDetector(
            eccentric_threshold=self.thresholds.eccentric_threshold,
            bottom_threshold=self.thresholds.target_front_knee_angle,
            concentric_threshold=self.thresholds.concentric_threshold,
            standing_threshold=160.0,
        )

    def _determine_leading_leg(self, landmarks: list[Point3D]) -> str:
        """Determine which leg is in front based on ankle positions."""
        left_ankle = landmarks[LandmarkIndex.LEFT_ANKLE]
        right_ankle = landmarks[LandmarkIndex.RIGHT_ANKLE]

        # Lower x value means more to the left in image
        # In a lunge, the forward leg's ankle is typically higher (lower y)
        if left_ankle.y < right_ankle.y:
            return "left"
        else:
            return "right"

    def _get_primary_angle(self, angles: JointAngles, facing: Facing) -> float:
        # Use front knee angle
        if self._leading_leg == "left":
            return angles.left_knee or 180.0
        else:
            return angles.right_knee or 180.0

    def _calculate_depth_percentage(
        self, landmarks: list[Point3D], angles: JointAngles, facing: Facing
    ) -> float:
        """Calculate lunge depth based on front knee angle."""
        primary_angle = self._get_primary_angle(angles, facing)

        # Map front knee angle to depth
        # 180 degrees = standing (0% depth)
        # 90 degrees = full depth (100% depth)
        standing = 180.0
        target = self.thresholds.target_front_knee_angle

        if standing == target:
            return 0.0

        depth = (standing - primary_angle) / (standing - target)
        return max(0.0, min(1.5, depth))

    def _detect_errors(
        self,
        landmarks: list[Point3D],
        angles: JointAngles,
        phase: Phase,
        facing: Facing,
    ) -> list[FormError]:
        errors = []

        # Update leading leg detection
        self._leading_leg = self._determine_leading_leg(landmarks)

        if phase == Phase.STANDING:
            return errors

        # Check front knee over toe
        knee_over_toe = calculate_knee_over_toe(landmarks, self._leading_leg)
        if knee_over_toe > self.thresholds.max_knee_over_toe:
            errors.append(
                FormError(
                    code=LUNGE_KNEE_OVER_TOE.code,
                    severity=LUNGE_KNEE_OVER_TOE.severity,
                    message=t(self.lang, LUNGE_KNEE_OVER_TOE.message_key),
                    affected_joints=[f"{self._leading_leg}_knee"],
                )
            )

        # Check knee valgus on front leg
        valgus = calculate_knee_valgus(landmarks, self._leading_leg)
        if valgus > 0.05:  # Threshold for valgus
            errors.append(
                FormError(
                    code=LUNGE_KNEE_VALGUS.code,
                    severity=LUNGE_KNEE_VALGUS.severity,
                    message=t(self.lang, LUNGE_KNEE_VALGUS.message_key),
                    affected_joints=[f"{self._leading_leg}_knee"],
                )
            )

        # Check torso lean
        if angles.spine is not None:
            forward_lean = 180.0 - angles.spine
            if forward_lean > self.thresholds.max_forward_lean:
                errors.append(
                    FormError(
                        code=LUNGE_TORSO_LEAN.code,
                        severity=LUNGE_TORSO_LEAN.severity,
                        message=t(self.lang, LUNGE_TORSO_LEAN.message_key),
                        affected_joints=LUNGE_TORSO_LEAN.affected_joints,
                    )
                )

        # Check back knee position
        back_leg = "right" if self._leading_leg == "left" else "left"
        back_knee_angle = angles.right_knee if back_leg == "right" else angles.left_knee

        if back_knee_angle is not None and back_knee_angle > 120:
            errors.append(
                FormError(
                    code=LUNGE_BACK_KNEE_HIGH.code,
                    severity=LUNGE_BACK_KNEE_HIGH.severity,
                    message=t(self.lang, LUNGE_BACK_KNEE_HIGH.message_key),
                    affected_joints=[f"{back_leg}_knee"],
                )
            )

        return errors
