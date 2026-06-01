from app.logic.errors_codes import PLANK_HIP_PIKE, PLANK_HIP_SAG, PLANK_NECK_POSITION
from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.phases import PhaseDetector
from app.logic.thresholds import PlankThresholds
from app.pose.types import LandmarkIndex, Point3D
from app.i18n import t
from app.schemas import ExerciseType, Facing, FormError, JointAngles, Phase


class PlankAnalyzer(BaseExerciseAnalyzer):
    """Analyzer for plank exercises."""

    exercise_type = ExerciseType.PLANK

    def __init__(self, lang: str | None = None):
        self.thresholds = PlankThresholds()
        super().__init__(lang=lang)
        self._hold_start_ms: int | None = None
        self._total_hold_ms = 0

    def _create_phase_detector(self) -> PhaseDetector:
        # Plank doesn't have phases like other exercises
        # We'll use phase detector to track hold time
        return PhaseDetector(
            eccentric_threshold=170.0,
            bottom_threshold=160.0,
            concentric_threshold=160.0,
            standing_threshold=175.0,
        )

    def _get_primary_angle(self, angles: JointAngles, facing: Facing) -> float:
        # For plank, we use body line angle
        return self._calculate_body_line_angle([], angles)

    def _calculate_body_line_angle(
        self, landmarks: list[Point3D], angles: JointAngles
    ) -> float:
        """Calculate the angle of the body line (shoulder-hip-ankle)."""
        # Use hip angles as proxy for body line
        if angles.left_hip is not None and angles.right_hip is not None:
            return (angles.left_hip + angles.right_hip) / 2
        elif angles.left_hip is not None:
            return angles.left_hip
        elif angles.right_hip is not None:
            return angles.right_hip
        return 180.0

    def _calculate_depth_percentage(
        self, landmarks: list[Point3D], angles: JointAngles, facing: Facing
    ) -> float:
        """For plank, depth is based on how straight the body is."""
        body_angle = self._calculate_body_line_angle(landmarks, angles)

        # 180 = perfect straight line = 100%
        # Deviation from 180 reduces quality
        deviation = abs(180.0 - body_angle)
        quality = max(0.0, 1.0 - deviation / 30.0)  # 30 degree max deviation

        return quality

    def _calculate_hip_deviation(self, landmarks: list[Point3D]) -> float:
        """
        Calculate hip deviation from straight line.

        Returns positive for sag, negative for pike.
        """
        if len(landmarks) < 33:
            return 0.0

        shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
        hip = landmarks[LandmarkIndex.LEFT_HIP]
        ankle = landmarks[LandmarkIndex.LEFT_ANKLE]

        # Expected hip y on line from shoulder to ankle
        if abs(ankle.x - shoulder.x) < 0.01:
            return 0.0

        t = (hip.x - shoulder.x) / (ankle.x - shoulder.x)
        expected_y = shoulder.y + t * (ankle.y - shoulder.y)

        deviation = (hip.y - expected_y) * 100  # Scale to degrees-like value

        return deviation

    def _detect_errors(
        self,
        landmarks: list[Point3D],
        angles: JointAngles,
        phase: Phase,
        facing: Facing,
    ) -> list[FormError]:
        errors = []

        if len(landmarks) < 33:
            return errors

        # Check hip position
        hip_deviation = self._calculate_hip_deviation(landmarks)

        if hip_deviation > self.thresholds.max_hip_sag:
            errors.append(
                FormError(
                    code=PLANK_HIP_SAG.code,
                    severity=PLANK_HIP_SAG.severity,
                    message=t(self.lang, PLANK_HIP_SAG.message_key),
                    affected_joints=PLANK_HIP_SAG.affected_joints,
                )
            )
        elif hip_deviation < -self.thresholds.max_hip_pike:
            errors.append(
                FormError(
                    code=PLANK_HIP_PIKE.code,
                    severity=PLANK_HIP_PIKE.severity,
                    message=t(self.lang, PLANK_HIP_PIKE.message_key),
                    affected_joints=PLANK_HIP_PIKE.affected_joints,
                )
            )

        # Check neck position
        nose = landmarks[LandmarkIndex.NOSE]
        left_shoulder = landmarks[LandmarkIndex.LEFT_SHOULDER]
        right_shoulder = landmarks[LandmarkIndex.RIGHT_SHOULDER]

        shoulder_y = (left_shoulder.y + right_shoulder.y) / 2

        # Nose should be roughly in line with shoulders
        neck_deviation = (nose.y - shoulder_y) * 100

        if abs(neck_deviation) > self.thresholds.max_neck_drop:
            errors.append(
                FormError(
                    code=PLANK_NECK_POSITION.code,
                    severity=PLANK_NECK_POSITION.severity,
                    message=t(self.lang, PLANK_NECK_POSITION.message_key),
                    affected_joints=PLANK_NECK_POSITION.affected_joints,
                )
            )

        return errors

    def analyze_frame(self, landmarks: list[Point3D], timestamp_ms: int):
        """Override to track hold time."""
        result = super().analyze_frame(landmarks, timestamp_ms)

        # Track hold time
        hip_deviation = self._calculate_hip_deviation(landmarks)
        is_good_form = abs(hip_deviation) <= self.thresholds.max_hip_sag

        if is_good_form:
            if self._hold_start_ms is None:
                self._hold_start_ms = timestamp_ms
            self._total_hold_ms = timestamp_ms - self._hold_start_ms
        else:
            self._hold_start_ms = None

        return result

    @property
    def hold_time_seconds(self) -> float:
        return self._total_hold_ms / 1000.0

    def reset(self) -> None:
        super().reset()
        self._hold_start_ms = None
        self._total_hold_ms = 0
