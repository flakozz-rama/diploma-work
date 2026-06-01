from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from app.logic.facing import detect_facing
from app.logic.features import calculate_joint_angles
from app.logic.phases import PhaseDetector, PhaseTransition
from app.pose.types import Point3D
from app.i18n import normalize_lang
from app.schemas import (
    ExerciseType,
    Facing,
    FormError,
    FrameAnalysis,
    JointAngles,
    Landmark,
    Phase,
    PhaseInfo,
    RepSummary,
)


@dataclass
class RepState:
    """State for tracking a single repetition."""

    start_timestamp_ms: int = 0
    min_depth: float = 0.0
    errors: list[FormError] = field(default_factory=list)
    frame_count: int = 0


class BaseExerciseAnalyzer(ABC):
    """Base class for exercise-specific analyzers."""

    exercise_type: ExerciseType

    def __init__(self, lang: str | None = None):
        self.lang = normalize_lang(lang)
        self._phase_detector = self._create_phase_detector()
        self._current_rep = RepState()
        self._completed_reps: list[RepSummary] = []
        self._frame_count = 0

    @abstractmethod
    def _create_phase_detector(self) -> PhaseDetector:
        """Create and return the phase detector with exercise-specific thresholds."""
        pass

    @abstractmethod
    def _get_primary_angle(self, angles: JointAngles, facing: Facing) -> float:
        """Get the primary angle used for phase detection."""
        pass

    @abstractmethod
    def _calculate_depth_percentage(
        self, landmarks: list[Point3D], angles: JointAngles, facing: Facing
    ) -> float:
        """Calculate the depth percentage for the current position."""
        pass

    @abstractmethod
    def _detect_errors(
        self,
        landmarks: list[Point3D],
        angles: JointAngles,
        phase: Phase,
        facing: Facing,
    ) -> list[FormError]:
        """Detect form errors for the current frame."""
        pass

    def analyze_frame(
        self,
        landmarks: list[Point3D],
        timestamp_ms: int,
    ) -> FrameAnalysis:
        """
        Analyze a single frame of exercise.

        Args:
            landmarks: List of 33 Point3D landmarks
            timestamp_ms: Frame timestamp in milliseconds

        Returns:
            FrameAnalysis result
        """
        self._frame_count += 1

        # Detect body facing
        facing = detect_facing(landmarks)

        # Calculate joint angles
        angles = calculate_joint_angles(landmarks)

        # Get primary angle and depth
        primary_angle = self._get_primary_angle(angles, facing)
        depth_percentage = self._calculate_depth_percentage(landmarks, angles, facing)

        # Update phase
        phase_info, transition = self._phase_detector.update(
            primary_angle, depth_percentage
        )

        # Detect errors
        errors = self._detect_errors(landmarks, angles, phase_info.current, facing)

        # Handle rep transitions
        if transition == PhaseTransition.START_ECCENTRIC:
            self._current_rep = RepState(
                start_timestamp_ms=timestamp_ms,
                min_depth=depth_percentage,
            )

        if phase_info.current != Phase.STANDING:
            self._current_rep.errors.extend(errors)
            self._current_rep.frame_count += 1
            if depth_percentage > self._current_rep.min_depth:
                self._current_rep.min_depth = depth_percentage

        if transition == PhaseTransition.COMPLETE_REP:
            self._complete_rep(timestamp_ms)

        frame_quality = self._calculate_frame_quality(depth_percentage, errors)

        # Convert landmarks to schema format
        landmark_schemas = [
            Landmark(x=lm.x, y=lm.y, z=lm.z, visibility=lm.visibility)
            for lm in landmarks
        ]

        return FrameAnalysis(
            timestamp_ms=timestamp_ms,
            phase=phase_info,
            joint_angles=angles,
            errors=errors,
            rep_count=self._phase_detector.rep_count,
            current_phase=phase_info.current.value,
            form_feedback=[error.message for error in errors],
            quality_score=frame_quality,
            exercise_name=self.exercise_type.value,
            facing=facing,
            landmarks=landmark_schemas,
        )

    def _complete_rep(self, end_timestamp_ms: int) -> None:
        """Complete the current rep and add to history."""
        duration = end_timestamp_ms - self._current_rep.start_timestamp_ms

        # Calculate quality score based on depth and errors
        quality_score = self._calculate_rep_quality()

        # Deduplicate errors by code
        unique_errors = {}
        for error in self._current_rep.errors:
            if error.code not in unique_errors:
                unique_errors[error.code] = error

        rep_summary = RepSummary(
            rep_number=len(self._completed_reps) + 1,
            duration_ms=duration,
            min_depth_percentage=self._current_rep.min_depth,
            errors=list(unique_errors.values()),
            quality_score=quality_score,
        )

        self._completed_reps.append(rep_summary)
        self._current_rep = RepState()

    def _calculate_rep_quality(self) -> float:
        """Calculate quality score for the current rep (0-100)."""
        score = 100.0

        # Penalize for insufficient depth
        if self._current_rep.min_depth < 0.7:
            depth_penalty = (0.7 - self._current_rep.min_depth) * 30
            score -= depth_penalty

        # Penalize for errors
        error_codes = set(e.code for e in self._current_rep.errors)
        score -= len(error_codes) * 10

        return max(0.0, min(100.0, score))

    def _calculate_frame_quality(
        self,
        depth_percentage: float,
        errors: list[FormError],
    ) -> float:
        """Calculate a lightweight per-frame quality score for UI feedback."""
        score = 100.0

        if depth_percentage < 0.7:
            score -= (0.7 - depth_percentage) * 25

        score -= len({error.code for error in errors}) * 10

        return max(0.0, min(100.0, score))

    @property
    def completed_reps(self) -> list[RepSummary]:
        return self._completed_reps

    @property
    def rep_count(self) -> int:
        return self._phase_detector.rep_count

    def reset(self) -> None:
        """Reset the analyzer state."""
        self._phase_detector.reset()
        self._current_rep = RepState()
        self._completed_reps = []
        self._frame_count = 0
