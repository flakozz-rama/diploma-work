from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID, uuid4

from app.logic.exercises.base import BaseExerciseAnalyzer
from app.pose.smoothing import LandmarkSmoother, OneEuroFilterParams
from app.schemas import ExerciseType, FrameAnalysis, RepSummary


@dataclass
class SessionState:
    """State for a single analysis session."""

    session_id: str = field(default_factory=lambda: str(uuid4()))
    exercise_type: ExerciseType = ExerciseType.SQUAT
    user_id: UUID | None = None

    # Timing
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    last_activity: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    # Status
    status: Literal["active", "paused", "completed"] = "active"

    # Analysis components (set after creation)
    analyzer: BaseExerciseAnalyzer | None = None
    smoother: LandmarkSmoother | None = None

    # Results
    frame_analyses: list[FrameAnalysis] = field(default_factory=list)
    total_frames: int = 0

    def __post_init__(self):
        if self.smoother is None:
            self.smoother = LandmarkSmoother(
                params=OneEuroFilterParams(
                    min_cutoff=1.0,
                    beta=0.007,
                    d_cutoff=1.0,
                )
            )

    def update_activity(self) -> None:
        """Update last activity timestamp."""
        self.last_activity = datetime.now(timezone.utc)

    def is_expired(self, timeout_seconds: int) -> bool:
        """Check if session has expired."""
        elapsed = (datetime.now(timezone.utc) - self.last_activity).total_seconds()
        return elapsed > timeout_seconds

    @property
    def rep_count(self) -> int:
        """Get current rep count."""
        if self.analyzer is None:
            return 0
        return self.analyzer.rep_count

    @property
    def completed_reps(self) -> list[RepSummary]:
        """Get completed rep summaries."""
        if self.analyzer is None:
            return []
        return self.analyzer.completed_reps

    @property
    def duration_ms(self) -> int:
        """Get session duration in milliseconds."""
        if not self.frame_analyses:
            return 0
        first = self.frame_analyses[0].timestamp_ms
        last = self.frame_analyses[-1].timestamp_ms
        return last - first
