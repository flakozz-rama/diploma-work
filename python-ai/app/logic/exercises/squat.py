from app.logic.errors_codes import (
    SQUAT_BACK_ROUNDED,
    SQUAT_EXCESSIVE_FORWARD_LEAN,
    SQUAT_INSUFFICIENT_DEPTH,
    SQUAT_KNEE_VALGUS,
)
from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.features import calculate_knee_valgus
from app.logic.phases import PhaseDetector
from app.logic.thresholds import SquatThresholds
from app.pose.types import LandmarkIndex, Point3D
from app.i18n import t
from app.schemas import ExerciseType, Facing, FormError, JointAngles, Phase


class SquatAnalyzer(BaseExerciseAnalyzer):
    """Analyzer for squat exercises."""

    exercise_type = ExerciseType.SQUAT

    def __init__(self, lang: str | None = None):
        self.thresholds = SquatThresholds()
        super().__init__(lang=lang)

    def _create_phase_detector(self) -> PhaseDetector:
        return PhaseDetector(
            eccentric_threshold=self.thresholds.eccentric_threshold,
            bottom_threshold=self.thresholds.bottom_knee_angle,
            concentric_threshold=self.thresholds.concentric_threshold,
            standing_threshold=self.thresholds.standing_knee_angle,
        )

    def _get_primary_angle(self, angles: JointAngles, facing: Facing) -> float:
        # Use average of both knees, or available one
        left = angles.left_knee
        right = angles.right_knee

        if left is not None and right is not None:
            return (left + right) / 2
        elif left is not None:
            return left
        elif right is not None:
            return right
        else:
            return 180.0  # Default to standing

    def _calculate_depth_percentage(
        self, landmarks: list[Point3D], angles: JointAngles, facing: Facing
    ) -> float:
        """
        Calculate squat depth as percentage of target.

        Target is typically hips at or below knee level.
        """
        left_hip = landmarks[LandmarkIndex.LEFT_HIP]
        right_hip = landmarks[LandmarkIndex.RIGHT_HIP]
        left_knee = landmarks[LandmarkIndex.LEFT_KNEE]
        right_knee = landmarks[LandmarkIndex.RIGHT_KNEE]

        # Average hip and knee Y positions
        hip_y = (left_hip.y + right_hip.y) / 2
        knee_y = (left_knee.y + right_knee.y) / 2

        # Calculate depth based on how close hips are to knee level
        # At standing, hip_y < knee_y (hips above knees in image coords)
        # At parallel, hip_y ≈ knee_y
        # Below parallel, hip_y > knee_y

        # Get standing reference (shoulder level)
        left_shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
        right_shoulder = landmarks[LandmarkIndex.RIGHT_SHOULDER]
        shoulder_y = (left_shoulder.y + right_shoulder.y) / 2

        # Total range from standing hip to parallel
        total_range = knee_y - shoulder_y
        if total_range <= 0:
            return 0.0

        # Current descent from standing
        current_descent = hip_y - shoulder_y

        # Depth percentage (0 at standing, 1 at parallel, >1 below parallel)
        depth = current_descent / total_range

        return max(0.0, min(1.5, depth))

    def _detect_errors(
        self,
        landmarks: list[Point3D],
        angles: JointAngles,
        phase: Phase,
        facing: Facing,
    ) -> list[FormError]:
        errors = []

        # Skip standing phase
        if phase == Phase.STANDING:
            return errors

        # Check knee valgus
        left_valgus = calculate_knee_valgus(landmarks, "left")
        right_valgus = calculate_knee_valgus(landmarks, "right")

        if left_valgus > self.thresholds.max_knee_valgus or right_valgus > self.thresholds.max_knee_valgus:
            errors.append(
                FormError(
                    code=SQUAT_KNEE_VALGUS.code,
                    severity=SQUAT_KNEE_VALGUS.severity,
                    message=t(self.lang, SQUAT_KNEE_VALGUS.message_key),
                    affected_joints=SQUAT_KNEE_VALGUS.affected_joints,
                )
            )

        # Check depth at bottom
        if phase == Phase.BOTTOM:
            depth = self._calculate_depth_percentage(landmarks, angles, facing)
            if depth < self.thresholds.min_depth_percentage:
                errors.append(
                    FormError(
                        code=SQUAT_INSUFFICIENT_DEPTH.code,
                        severity=SQUAT_INSUFFICIENT_DEPTH.severity,
                        message=t(self.lang, SQUAT_INSUFFICIENT_DEPTH.message_key),
                        affected_joints=SQUAT_INSUFFICIENT_DEPTH.affected_joints,
                    )
                )

        # Check forward lean (spine angle)
        if angles.spine is not None:
            forward_lean = 180.0 - angles.spine
            if forward_lean > self.thresholds.max_forward_lean:
                errors.append(
                    FormError(
                        code=SQUAT_EXCESSIVE_FORWARD_LEAN.code,
                        severity=SQUAT_EXCESSIVE_FORWARD_LEAN.severity,
                        message=t(self.lang, SQUAT_EXCESSIVE_FORWARD_LEAN.message_key),
                        affected_joints=SQUAT_EXCESSIVE_FORWARD_LEAN.affected_joints,
                    )
                )

        # Check for rounded back (using hip angles as proxy)
        if angles.left_hip is not None and angles.right_hip is not None:
            avg_hip = (angles.left_hip + angles.right_hip) / 2
            # Very low hip angle with high forward lean indicates rounding
            if avg_hip < 50 and angles.spine and (180 - angles.spine) > 50:
                errors.append(
                    FormError(
                        code=SQUAT_BACK_ROUNDED.code,
                        severity=SQUAT_BACK_ROUNDED.severity,
                        message=t(self.lang, SQUAT_BACK_ROUNDED.message_key),
                        affected_joints=SQUAT_BACK_ROUNDED.affected_joints,
                    )
                )

        return errors
