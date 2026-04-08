from dataclasses import dataclass
from enum import Enum
from typing import Callable

from app.pose.types import Point3D
from app.schemas import Phase, PhaseInfo


class PhaseTransition(Enum):
    """Possible phase transitions."""

    NONE = "none"
    START_ECCENTRIC = "start_eccentric"
    REACH_BOTTOM = "reach_bottom"
    START_CONCENTRIC = "start_concentric"
    COMPLETE_REP = "complete_rep"


@dataclass
class PhaseState:
    """Current phase state for tracking."""

    current_phase: Phase = Phase.STANDING
    phase_start_angle: float = 180.0
    min_angle_in_rep: float = 180.0
    max_depth_percentage: float = 0.0
    frames_in_phase: int = 0


class PhaseDetector:
    """
    State machine for detecting exercise phases.

    Phases:
    - STANDING: Initial/rest position
    - ECCENTRIC: Lowering phase (e.g., going down in squat)
    - BOTTOM: Lowest position of the movement
    - CONCENTRIC: Rising phase (e.g., standing up from squat)
    """

    def __init__(
        self,
        eccentric_threshold: float = 160.0,
        bottom_threshold: float = 100.0,
        concentric_threshold: float = 100.0,
        standing_threshold: float = 160.0,
        min_frames_for_transition: int = 2,
    ):
        """
        Initialize phase detector.

        Args:
            eccentric_threshold: Angle below which eccentric phase starts
            bottom_threshold: Angle at which bottom is reached
            concentric_threshold: Angle above which concentric phase starts
            standing_threshold: Angle above which standing is reached
            min_frames_for_transition: Minimum frames before phase transition
        """
        self.eccentric_threshold = eccentric_threshold
        self.bottom_threshold = bottom_threshold
        self.concentric_threshold = concentric_threshold
        self.standing_threshold = standing_threshold
        self.min_frames = min_frames_for_transition

        self._state = PhaseState()
        self._prev_angle: float | None = None
        self._consecutive_frames = 0
        self._rep_count = 0

    def update(self, primary_angle: float, depth_percentage: float = 0.0) -> tuple[PhaseInfo, PhaseTransition]:
        """
        Update phase state based on current angle measurement.

        Args:
            primary_angle: The primary joint angle for this exercise (e.g., knee angle for squat)
            depth_percentage: How deep the movement is (0-1, where 1 is full depth)

        Returns:
            Tuple of (PhaseInfo, PhaseTransition)
        """
        transition = PhaseTransition.NONE

        # Track direction of movement
        if self._prev_angle is not None:
            angle_change = primary_angle - self._prev_angle
            moving_down = angle_change < -1.0  # Angle decreasing = going down
            moving_up = angle_change > 1.0  # Angle increasing = going up
        else:
            moving_down = False
            moving_up = False

        self._prev_angle = primary_angle

        # Update min angle tracking
        if primary_angle < self._state.min_angle_in_rep:
            self._state.min_angle_in_rep = primary_angle
        if depth_percentage > self._state.max_depth_percentage:
            self._state.max_depth_percentage = depth_percentage

        # State machine transitions
        current = self._state.current_phase

        if current == Phase.STANDING:
            if primary_angle < self.eccentric_threshold and moving_down:
                self._consecutive_frames += 1
                if self._consecutive_frames >= self.min_frames:
                    self._state.current_phase = Phase.ECCENTRIC
                    self._state.phase_start_angle = primary_angle
                    self._state.frames_in_phase = 0
                    self._consecutive_frames = 0
                    transition = PhaseTransition.START_ECCENTRIC
            else:
                self._consecutive_frames = 0

        elif current == Phase.ECCENTRIC:
            self._state.frames_in_phase += 1
            if primary_angle <= self.bottom_threshold or (not moving_down and moving_up):
                self._consecutive_frames += 1
                if self._consecutive_frames >= self.min_frames:
                    self._state.current_phase = Phase.BOTTOM
                    self._state.frames_in_phase = 0
                    self._consecutive_frames = 0
                    transition = PhaseTransition.REACH_BOTTOM
            else:
                self._consecutive_frames = 0

        elif current == Phase.BOTTOM:
            self._state.frames_in_phase += 1
            if primary_angle > self.concentric_threshold and moving_up:
                self._consecutive_frames += 1
                if self._consecutive_frames >= self.min_frames:
                    self._state.current_phase = Phase.CONCENTRIC
                    self._state.frames_in_phase = 0
                    self._consecutive_frames = 0
                    transition = PhaseTransition.START_CONCENTRIC
            else:
                self._consecutive_frames = 0

        elif current == Phase.CONCENTRIC:
            self._state.frames_in_phase += 1
            if primary_angle >= self.standing_threshold:
                self._consecutive_frames += 1
                if self._consecutive_frames >= self.min_frames:
                    self._state.current_phase = Phase.STANDING
                    self._state.frames_in_phase = 0
                    self._consecutive_frames = 0
                    self._rep_count += 1
                    # Reset for next rep
                    self._state.min_angle_in_rep = 180.0
                    self._state.max_depth_percentage = 0.0
                    transition = PhaseTransition.COMPLETE_REP
            else:
                self._consecutive_frames = 0

        # Calculate progress through current phase
        progress = self._calculate_phase_progress(primary_angle)

        return (
            PhaseInfo(
                current=self._state.current_phase,
                progress=progress,
                depth_percentage=self._state.max_depth_percentage,
            ),
            transition,
        )

    def _calculate_phase_progress(self, angle: float) -> float:
        """Calculate progress through current phase (0-1)."""
        current = self._state.current_phase

        if current == Phase.STANDING:
            return 1.0

        elif current == Phase.ECCENTRIC:
            total_range = self.eccentric_threshold - self.bottom_threshold
            if total_range <= 0:
                return 0.0
            progress = (self.eccentric_threshold - angle) / total_range
            return max(0.0, min(1.0, progress))

        elif current == Phase.BOTTOM:
            # Just entered bottom, progress based on frames
            return min(1.0, self._state.frames_in_phase / 10.0)

        elif current == Phase.CONCENTRIC:
            total_range = self.standing_threshold - self.concentric_threshold
            if total_range <= 0:
                return 0.0
            progress = (angle - self.concentric_threshold) / total_range
            return max(0.0, min(1.0, progress))

        return 0.0

    @property
    def rep_count(self) -> int:
        return self._rep_count

    @property
    def current_phase(self) -> Phase:
        return self._state.current_phase

    def reset(self) -> None:
        """Reset the phase detector state."""
        self._state = PhaseState()
        self._prev_angle = None
        self._consecutive_frames = 0
        self._rep_count = 0
