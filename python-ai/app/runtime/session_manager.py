import asyncio
from datetime import datetime
from uuid import UUID

from loguru import logger

from app.config import settings
from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.registry import ExerciseRegistry
from app.pose.backend import PoseBackend
from app.pose.smoothing import LandmarkSmoother, OneEuroFilterParams
from app.runtime.session_state import SessionState
from app.schemas import (
    ExerciseAdjustment,
    ExerciseType,
    FormError,
    SessionInfo,
    SessionSummary,
)


class SessionManager:
    """Manages analysis sessions."""

    def __init__(
        self,
        pose_backend: PoseBackend,
        exercise_registry: ExerciseRegistry,
        max_sessions: int = 100,
        session_timeout: int = 300,
    ):
        self._pose_backend = pose_backend
        self._exercise_registry = exercise_registry
        self._max_sessions = max_sessions
        self._session_timeout = session_timeout
        self._sessions: dict[str, SessionState] = {}
        self._cleanup_task: asyncio.Task | None = None

    async def start_cleanup_loop(self) -> None:
        """Start the background cleanup loop."""
        self._cleanup_task = asyncio.create_task(self._cleanup_loop())

    async def _cleanup_loop(self) -> None:
        """Periodically clean up expired sessions."""
        while True:
            await asyncio.sleep(60)  # Check every minute
            await self._cleanup_expired()

    async def _cleanup_expired(self) -> None:
        """Remove expired sessions."""
        expired = [
            sid
            for sid, session in self._sessions.items()
            if session.is_expired(self._session_timeout)
        ]
        for sid in expired:
            logger.info(f"Cleaning up expired session: {sid}")
            del self._sessions[sid]

    def create_session(
        self,
        exercise_type: ExerciseType,
        user_id: UUID | None = None,
    ) -> SessionState:
        """Create a new analysis session."""
        if len(self._sessions) >= self._max_sessions:
            # Clean up oldest inactive session
            oldest = min(
                self._sessions.items(),
                key=lambda x: x[1].last_activity,
            )
            del self._sessions[oldest[0]]
            logger.warning(f"Removed oldest session {oldest[0]} due to limit")

        # Create session state
        session = SessionState(
            exercise_type=exercise_type,
            user_id=user_id,
        )

        # Configure smoothing based on settings (overrides SessionState default).
        if settings.smoothing_enabled:
            session.smoother = LandmarkSmoother(
                params=OneEuroFilterParams(
                    min_cutoff=settings.smoothing_min_cutoff,
                    beta=settings.smoothing_beta,
                    d_cutoff=settings.smoothing_d_cutoff,
                )
            )
        else:
            session.smoother = None

        # Create analyzer
        session.analyzer = self._exercise_registry.get_analyzer(exercise_type)

        self._sessions[session.session_id] = session
        logger.info(f"Created session {session.session_id} for {exercise_type}")

        return session

    def get_session(self, session_id: str) -> SessionState | None:
        """Get a session by ID."""
        session = self._sessions.get(session_id)
        if session is not None:
            session.update_activity()
        return session

    def complete_session(self, session_id: str) -> SessionSummary | None:
        """Complete a session and generate summary."""
        session = self._sessions.get(session_id)
        if session is None:
            return None

        session.status = "completed"

        # Generate summary
        summary = self._generate_summary(session)

        logger.info(f"Completed session {session_id}: {session.rep_count} reps")

        return summary

    def _generate_summary(self, session: SessionState) -> SessionSummary:
        """Generate a summary for a completed session."""
        reps = session.completed_reps

        # Calculate average quality
        if reps:
            avg_quality = sum(r.quality_score for r in reps) / len(reps)
        else:
            avg_quality = 0.0

        # Collect common errors
        error_counts: dict[str, tuple[FormError, int]] = {}
        for rep in reps:
            for error in rep.errors:
                if error.code in error_counts:
                    _, count = error_counts[error.code]
                    error_counts[error.code] = (error, count + 1)
                else:
                    error_counts[error.code] = (error, 1)

        # Sort by frequency and take top errors
        common_errors = [
            error
            for error, _ in sorted(
                error_counts.values(),
                key=lambda x: x[1],
                reverse=True,
            )[:5]
        ]

        # Generate recommendations
        recommendations = self._generate_recommendations(common_errors, avg_quality)
        adjustments = self._generate_adjustments(
            session.exercise_type,
            common_errors,
            avg_quality,
            reps[-1].quality_score if reps else 0.0,
        )

        return SessionSummary(
            session_id=session.session_id,
            exercise_type=session.exercise_type,
            total_reps=session.rep_count,
            total_duration_ms=session.duration_ms,
            reps=reps,
            average_quality_score=avg_quality,
            common_errors=common_errors,
            recommendations=recommendations,
            adjustments=adjustments,
        )

    def _generate_recommendations(
        self, common_errors: list[FormError], avg_quality: float
    ) -> list[str]:
        """Generate improvement recommendations based on errors."""
        recommendations = []

        # Quality-based recommendations
        if avg_quality < 50:
            recommendations.append(
                "Focus on proper form over speed. Take time to execute each rep correctly."
            )
        elif avg_quality < 75:
            recommendations.append(
                "Good effort! Focus on the specific form cues mentioned to improve further."
            )
        else:
            recommendations.append(
                "Excellent form! Consider increasing difficulty or adding weight."
            )

        # Error-specific recommendations
        error_codes = {e.code for e in common_errors}

        if "KNEE_VALGUS" in error_codes:
            recommendations.append(
                "Work on hip external rotation strength. Try banded squats to reinforce proper knee tracking."
            )

        if "BACK_ROUNDED" in error_codes:
            recommendations.append(
                "Strengthen your core and practice hip hinges. Consider mobility work for your thoracic spine."
            )

        if "HIP_SAG" in error_codes:
            recommendations.append(
                "Focus on core engagement throughout the movement. Practice plank holds to build stability."
            )

        if "INSUFFICIENT_DEPTH" in error_codes:
            recommendations.append(
                "Work on hip and ankle mobility to achieve better depth. Try goblet squats to practice the movement pattern."
            )

        return recommendations[:4]  # Limit to 4 recommendations

    def _generate_adjustments(
        self,
        exercise_type: ExerciseType,
        common_errors: list[FormError],
        avg_quality: float,
        last_rep_quality: float,
    ) -> list[ExerciseAdjustment]:
        """Generate adaptive exercise adjustments for the next session."""
        adjustments: list[ExerciseAdjustment] = []
        error_codes = {e.code for e in common_errors}

        if avg_quality < 60:
            adjustments.append(
                ExerciseAdjustment(
                    category="load",
                    title="Reduce the target load for the next session",
                    description="Your form quality is still unstable under the current workload.",
                    action="Reduce target reps by about 20% or slow the pace until your quality stays above 75%.",
                )
            )
        elif avg_quality >= 85 and last_rep_quality >= 85:
            adjustments.append(
                ExerciseAdjustment(
                    category="load",
                    title="Progress conservatively",
                    description="Your recent reps are stable enough for a small progression.",
                    action="Increase reps slightly next session or add a harder variation only if form stays consistent.",
                )
            )

        if "KNEE_VALGUS" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="variation",
                    title="Use a more stable lower-body variation",
                    description="Knee tracking is collapsing under the current pattern.",
                    action="Switch the next set to assisted squats, goblet squats, or split squats with a mini-band cue.",
                )
            )

        if "INSUFFICIENT_DEPTH" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="mobility",
                    title="Short mobility block before repeating the exercise",
                    description="Depth is limited more by range of motion than by effort.",
                    action="Add 2-3 minutes of ankle and hip mobility, then retry with a box squat or controlled tempo reps.",
                )
            )

        if "BACK_ROUNDED" in error_codes or "EXCESSIVE_FORWARD_LEAN" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="tempo",
                    title="Use a slower technique-focused variation",
                    description="Trunk position is breaking down during the movement.",
                    action="Use bodyweight or lighter reps with a 3-second lowering phase and pause to reinforce bracing.",
                )
            )

        if "HIP_SAG" in error_codes or "HIP_PIKE" in error_codes:
            regression = (
                "incline push-ups"
                if exercise_type == ExerciseType.PUSHUP
                else "short plank holds"
            )
            adjustments.append(
                ExerciseAdjustment(
                    category="variation",
                    title="Regress to a more controllable core variation",
                    description="Your trunk is not staying stable in the current version.",
                    action=f"Move to {regression} and rebuild a straight body line before returning to the full exercise.",
                )
            )

        if "ELBOW_FLARE" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="technique",
                    title="Narrow the pushing pattern",
                    description="Upper-arm position is too wide to stay efficient and safe.",
                    action="Bring your hands slightly closer and use slower reps to keep elbows near 45 degrees.",
                )
            )

        if "KNEE_OVER_TOE" in error_codes or "TORSO_LEAN" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="variation",
                    title="Shorten the range and reset stance",
                    description="The lunge setup is too aggressive for stable mechanics.",
                    action="Use a shorter lunge depth and a slightly longer stance until balance and torso position improve.",
                )
            )

        if not adjustments:
            adjustments.append(
                ExerciseAdjustment(
                    category="technique",
                    title="Maintain the current progression",
                    description="No major compensations dominated this session.",
                    action="Repeat the same exercise setup next time and focus on keeping the same quality level.",
                )
            )

        return adjustments[:4]

    def delete_session(self, session_id: str) -> bool:
        """Delete a session."""
        if session_id in self._sessions:
            del self._sessions[session_id]
            return True
        return False

    def get_session_info(self, session_id: str) -> SessionInfo | None:
        """Get session info."""
        session = self._sessions.get(session_id)
        if session is None:
            return None

        return SessionInfo(
            session_id=session.session_id,
            exercise_type=session.exercise_type,
            created_at=session.created_at,
            status=session.status,
        )

    @property
    def active_session_count(self) -> int:
        """Get the number of active sessions."""
        return len(self._sessions)

    async def cleanup(self) -> None:
        """Cleanup all sessions."""
        if self._cleanup_task:
            self._cleanup_task.cancel()
            try:
                await self._cleanup_task
            except asyncio.CancelledError:
                pass

        self._sessions.clear()
        logger.info("Session manager cleaned up")
