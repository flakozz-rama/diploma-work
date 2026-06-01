import asyncio
from datetime import datetime
from uuid import UUID

from loguru import logger

from app.config import settings
from app.i18n import t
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
        lang: str | None = None,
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
            lang=lang or "ru",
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
        session.analyzer = self._exercise_registry.get_analyzer(exercise_type, lang=session.lang)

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
        recommendations = self._generate_recommendations(session.lang, common_errors, avg_quality)
        adjustments = self._generate_adjustments(
            session.lang,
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

    def _generate_recommendations(self, lang: str, common_errors: list[FormError], avg_quality: float) -> list[str]:
        """Generate improvement recommendations based on errors."""
        recommendations = []

        # Quality-based recommendations
        if avg_quality < 50:
            recommendations.append(t(lang, "recommendation.quality.low"))
        elif avg_quality < 75:
            recommendations.append(t(lang, "recommendation.quality.mid"))
        else:
            recommendations.append(t(lang, "recommendation.quality.high"))

        # Error-specific recommendations
        error_codes = {e.code for e in common_errors}

        if "KNEE_VALGUS" in error_codes:
            recommendations.append(t(lang, "recommendation.knee_valgus"))

        if "BACK_ROUNDED" in error_codes:
            recommendations.append(t(lang, "recommendation.back_rounded"))

        if "HIP_SAG" in error_codes:
            recommendations.append(t(lang, "recommendation.hip_sag"))

        if "INSUFFICIENT_DEPTH" in error_codes:
            recommendations.append(t(lang, "recommendation.insufficient_depth"))

        return recommendations[:4]  # Limit to 4 recommendations

    def _generate_adjustments(
        self,
        lang: str,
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
                    title=t(lang, "adjustment.load.reduce.title"),
                    description=t(lang, "adjustment.load.reduce.description"),
                    action=t(lang, "adjustment.load.reduce.action"),
                )
            )
        elif avg_quality >= 85 and last_rep_quality >= 85:
            adjustments.append(
                ExerciseAdjustment(
                    category="load",
                    title=t(lang, "adjustment.load.progress.title"),
                    description=t(lang, "adjustment.load.progress.description"),
                    action=t(lang, "adjustment.load.progress.action"),
                )
            )

        if "KNEE_VALGUS" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="variation",
                    title=t(lang, "adjustment.variation.knee_valgus.title"),
                    description=t(lang, "adjustment.variation.knee_valgus.description"),
                    action=t(lang, "adjustment.variation.knee_valgus.action"),
                )
            )

        if "INSUFFICIENT_DEPTH" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="mobility",
                    title=t(lang, "adjustment.mobility.depth.title"),
                    description=t(lang, "adjustment.mobility.depth.description"),
                    action=t(lang, "adjustment.mobility.depth.action"),
                )
            )

        if "BACK_ROUNDED" in error_codes or "EXCESSIVE_FORWARD_LEAN" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="tempo",
                    title=t(lang, "adjustment.tempo.trunk.title"),
                    description=t(lang, "adjustment.tempo.trunk.description"),
                    action=t(lang, "adjustment.tempo.trunk.action"),
                )
            )

        if "HIP_SAG" in error_codes or "HIP_PIKE" in error_codes:
            regression = (
                t(lang, "adjustment.variation.core_regression.incline_pushups")
                if exercise_type == ExerciseType.PUSHUP
                else t(lang, "adjustment.variation.core_regression.short_planks")
            )
            adjustments.append(
                ExerciseAdjustment(
                    category="variation",
                    title=t(lang, "adjustment.variation.core_regression.title"),
                    description=t(lang, "adjustment.variation.core_regression.description"),
                    action=t(lang, "adjustment.variation.core_regression.action", regression=regression),
                )
            )

        if "ELBOW_FLARE" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="technique",
                    title=t(lang, "adjustment.technique.elbow_flare.title"),
                    description=t(lang, "adjustment.technique.elbow_flare.description"),
                    action=t(lang, "adjustment.technique.elbow_flare.action"),
                )
            )

        if "KNEE_OVER_TOE" in error_codes or "TORSO_LEAN" in error_codes:
            adjustments.append(
                ExerciseAdjustment(
                    category="variation",
                    title=t(lang, "adjustment.variation.lunge_setup.title"),
                    description=t(lang, "adjustment.variation.lunge_setup.description"),
                    action=t(lang, "adjustment.variation.lunge_setup.action"),
                )
            )

        if not adjustments:
            adjustments.append(
                ExerciseAdjustment(
                    category="technique",
                    title=t(lang, "adjustment.technique.maintain.title"),
                    description=t(lang, "adjustment.technique.maintain.description"),
                    action=t(lang, "adjustment.technique.maintain.action"),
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
