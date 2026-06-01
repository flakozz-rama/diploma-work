from app.logic.errors_codes import (
    PUSHUP_ELBOW_FLARE,
    PUSHUP_HIP_PIKE,
    PUSHUP_HIP_SAG,
    PUSHUP_INSUFFICIENT_DEPTH,
)
from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.phases import PhaseDetector
from app.logic.thresholds import PushupThresholds
from app.pose.types import LandmarkIndex, Point3D
from app.i18n import t
from app.schemas import ExerciseType, Facing, FormError, JointAngles, Phase


class PushupAnalyzer(BaseExerciseAnalyzer):
    """Analyzer for push-up exercises."""

    exercise_type = ExerciseType.PUSHUP

    def __init__(self, lang: str | None = None):
        self.thresholds = PushupThresholds()
        super().__init__(lang=lang)

    def _create_phase_detector(self) -> PhaseDetector:
        return PhaseDetector(
            eccentric_threshold=self.thresholds.eccentric_threshold,
            bottom_threshold=self.thresholds.bottom_elbow_angle,
            concentric_threshold=self.thresholds.concentric_threshold,
            standing_threshold=self.thresholds.top_elbow_angle,
        )

    def _get_primary_angle(self, angles: JointAngles, facing: Facing) -> float:
        # Use elbow angle as primary
        left = angles.left_elbow
        right = angles.right_elbow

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
        """Calculate push-up depth based on elbow angle."""
        primary_angle = self._get_primary_angle(angles, facing)

        # Map elbow angle to depth
        # 180 degrees = top position (0% depth)
        # 90 degrees = full depth (100% depth)
        top = self.thresholds.top_elbow_angle
        bottom = self.thresholds.bottom_elbow_angle

        if top == bottom:
            return 0.0

        depth = (top - primary_angle) / (top - bottom)
        return max(0.0, min(1.5, depth))

    def _calculate_body_line_deviation(self, landmarks: list[Point3D]) -> float:
        """
        Calculate how much the body deviates from a straight line.

        Returns positive for hip sag, negative for pike.
        """
        shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
        hip = landmarks[LandmarkIndex.LEFT_HIP]
        ankle = landmarks[LandmarkIndex.LEFT_ANKLE]

        # Calculate the line from shoulder to ankle
        line_slope = (ankle.y - shoulder.y) / (ankle.x - shoulder.x + 1e-8)

        # Expected hip y position on this line
        expected_hip_y = shoulder.y + line_slope * (hip.x - shoulder.x)

        # Deviation (positive = sag, negative = pike)
        deviation = hip.y - expected_hip_y

        # Normalize by torso length
        torso_length = abs(hip.y - shoulder.y)
        if torso_length > 0:
            deviation = deviation / torso_length * 100  # As degrees approximation

        return deviation

    def _detect_errors(
        self,
        landmarks: list[Point3D],
        angles: JointAngles,
        phase: Phase,
        facing: Facing,
    ) -> list[FormError]:
        errors = []

        # Skip top position
        if phase == Phase.STANDING:
            return errors

        # Check hip sag/pike
        deviation = self._calculate_body_line_deviation(landmarks)

        if deviation > self.thresholds.max_hip_sag:
            errors.append(
                FormError(
                    code=PUSHUP_HIP_SAG.code,
                    severity=PUSHUP_HIP_SAG.severity,
                    message=t(self.lang, PUSHUP_HIP_SAG.message_key),
                    affected_joints=PUSHUP_HIP_SAG.affected_joints,
                )
            )
        elif deviation < -self.thresholds.max_hip_pike:
            errors.append(
                FormError(
                    code=PUSHUP_HIP_PIKE.code,
                    severity=PUSHUP_HIP_PIKE.severity,
                    message=t(self.lang, PUSHUP_HIP_PIKE.message_key),
                    affected_joints=PUSHUP_HIP_PIKE.affected_joints,
                )
            )

        # Check depth at bottom
        if phase == Phase.BOTTOM:
            depth = self._calculate_depth_percentage(landmarks, angles, facing)
            if depth < 0.8:  # Less than 80% of target depth
                errors.append(
                    FormError(
                        code=PUSHUP_INSUFFICIENT_DEPTH.code,
                        severity=PUSHUP_INSUFFICIENT_DEPTH.severity,
                        message=t(self.lang, PUSHUP_INSUFFICIENT_DEPTH.message_key),
                        affected_joints=PUSHUP_INSUFFICIENT_DEPTH.affected_joints,
                    )
                )

        # Check elbow flare (using shoulder angle as proxy)
        if angles.left_shoulder is not None and angles.right_shoulder is not None:
            avg_shoulder = (angles.left_shoulder + angles.right_shoulder) / 2
            # High shoulder angle indicates elbows flaring out
            if avg_shoulder > self.thresholds.max_elbow_flare:
                errors.append(
                    FormError(
                        code=PUSHUP_ELBOW_FLARE.code,
                        severity=PUSHUP_ELBOW_FLARE.severity,
                        message=t(self.lang, PUSHUP_ELBOW_FLARE.message_key),
                        affected_joints=PUSHUP_ELBOW_FLARE.affected_joints,
                    )
                )

        return errors
