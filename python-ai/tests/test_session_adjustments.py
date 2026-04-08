import unittest

from app.logic.exercises.base import BaseExerciseAnalyzer
from app.runtime.session_manager import SessionManager
from app.runtime.session_state import SessionState
from app.schemas import (
    ErrorSeverity,
    ExerciseType,
    FormError,
    RepSummary,
)


class DummyPoseBackend:
    name = "dummy"

    def process_frame(self, frame):
        return None

    def close(self):
        return None


class DummyAnalyzer(BaseExerciseAnalyzer):
    exercise_type = ExerciseType.SQUAT

    def __init__(self, completed_reps):
        self._provided_reps = completed_reps
        super().__init__()

    def _create_phase_detector(self):
        class Detector:
            rep_count = 0

            def update(self, primary_angle, depth_percentage):
                raise NotImplementedError

            def reset(self):
                return None

        return Detector()

    def _get_primary_angle(self, angles, facing):
        return 0.0

    def _calculate_depth_percentage(self, landmarks, angles, facing):
        return 0.0

    def _detect_errors(self, landmarks, angles, phase, facing):
        return []

    @property
    def completed_reps(self):
        return self._provided_reps

    @property
    def rep_count(self):
        return len(self._provided_reps)


class DummyRegistry:
    def get_analyzer(self, exercise_type):
        return DummyAnalyzer([])


class SessionAdjustmentTests(unittest.TestCase):
    def test_summary_contains_load_and_variation_adjustments_for_low_quality(self):
        manager = SessionManager(DummyPoseBackend(), DummyRegistry())
        session = SessionState(exercise_type=ExerciseType.SQUAT)
        session.analyzer = DummyAnalyzer([
            RepSummary(
                rep_number=1,
                duration_ms=1200,
                min_depth_percentage=0.42,
                errors=[
                    FormError(
                        code="KNEE_VALGUS",
                        severity=ErrorSeverity.ERROR,
                        message="Knees are caving inward.",
                        affected_joints=["left_knee", "right_knee"],
                    ),
                    FormError(
                        code="INSUFFICIENT_DEPTH",
                        severity=ErrorSeverity.WARNING,
                        message="Go deeper.",
                        affected_joints=["left_hip", "right_hip"],
                    ),
                ],
                quality_score=48.0,
            )
        ])

        summary = manager._generate_summary(session)

        categories = {adjustment.category for adjustment in summary.adjustments}
        self.assertIn("load", categories)
        self.assertIn("variation", categories)
        self.assertIn("mobility", categories)

    def test_summary_contains_progression_adjustment_for_high_quality(self):
        manager = SessionManager(DummyPoseBackend(), DummyRegistry())
        session = SessionState(exercise_type=ExerciseType.PUSHUP)
        session.analyzer = DummyAnalyzer([
            RepSummary(
                rep_number=1,
                duration_ms=1100,
                min_depth_percentage=0.9,
                errors=[],
                quality_score=92.0,
            )
        ])

        summary = manager._generate_summary(session)

        self.assertTrue(any(
            adjustment.category == "load" and "Progress" in adjustment.title
            for adjustment in summary.adjustments
        ))


if __name__ == "__main__":
    unittest.main()
