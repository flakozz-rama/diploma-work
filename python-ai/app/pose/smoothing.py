import math
from dataclasses import dataclass, field

from app.pose.types import Point3D


@dataclass
class OneEuroFilterParams:
    """Parameters for One Euro Filter."""

    min_cutoff: float = 1.0  # Minimum cutoff frequency
    beta: float = 0.007  # Speed coefficient
    d_cutoff: float = 1.0  # Cutoff frequency for derivative


@dataclass
class OneEuroFilterState:
    """State for a single One Euro Filter instance."""

    x_prev: float = 0.0
    dx_prev: float = 0.0
    t_prev: float = 0.0
    initialized: bool = False


def _smoothing_factor(t_e: float, cutoff: float) -> float:
    """Calculate smoothing factor alpha."""
    r = 2 * math.pi * cutoff * t_e
    return r / (r + 1)


def _exponential_smoothing(a: float, x: float, x_prev: float) -> float:
    """Apply exponential smoothing."""
    return a * x + (1 - a) * x_prev


class OneEuroFilter:
    """
    One Euro Filter for smoothing noisy signals with minimal latency.

    This filter adapts its cutoff frequency based on the rate of change,
    providing strong smoothing when the signal is stable and less smoothing
    when it's changing quickly.

    Reference: https://cristal.univ-lille.fr/~casiez/1euro/
    """

    def __init__(
        self,
        min_cutoff: float = 1.0,
        beta: float = 0.007,
        d_cutoff: float = 1.0,
    ):
        self.params = OneEuroFilterParams(
            min_cutoff=min_cutoff,
            beta=beta,
            d_cutoff=d_cutoff,
        )
        self._state = OneEuroFilterState()

    def filter(self, x: float, t: float) -> float:
        """
        Apply the filter to a new value.

        Args:
            x: New signal value
            t: Timestamp in seconds

        Returns:
            Filtered value
        """
        if not self._state.initialized:
            self._state.x_prev = x
            self._state.dx_prev = 0.0
            self._state.t_prev = t
            self._state.initialized = True
            return x

        # Time delta
        t_e = t - self._state.t_prev
        if t_e <= 0:
            return self._state.x_prev

        # Estimate derivative
        a_d = _smoothing_factor(t_e, self.params.d_cutoff)
        dx = (x - self._state.x_prev) / t_e
        dx_hat = _exponential_smoothing(a_d, dx, self._state.dx_prev)

        # Adaptive cutoff based on derivative
        cutoff = self.params.min_cutoff + self.params.beta * abs(dx_hat)

        # Filter the signal
        a = _smoothing_factor(t_e, cutoff)
        x_hat = _exponential_smoothing(a, x, self._state.x_prev)

        # Update state
        self._state.x_prev = x_hat
        self._state.dx_prev = dx_hat
        self._state.t_prev = t

        return x_hat

    def reset(self) -> None:
        """Reset the filter state."""
        self._state = OneEuroFilterState()


@dataclass
class LandmarkSmoother:
    """Smoother for all 33 pose landmarks using One Euro Filters."""

    params: OneEuroFilterParams = field(default_factory=OneEuroFilterParams)
    _filters: list[tuple[OneEuroFilter, OneEuroFilter, OneEuroFilter]] = field(
        default_factory=list, init=False
    )

    def __post_init__(self):
        # Create filters for each landmark (x, y, z)
        self._filters = [
            (
                OneEuroFilter(
                    self.params.min_cutoff, self.params.beta, self.params.d_cutoff
                ),
                OneEuroFilter(
                    self.params.min_cutoff, self.params.beta, self.params.d_cutoff
                ),
                OneEuroFilter(
                    self.params.min_cutoff, self.params.beta, self.params.d_cutoff
                ),
            )
            for _ in range(33)
        ]

    def smooth(self, landmarks: list[Point3D], timestamp_sec: float) -> list[Point3D]:
        """
        Apply smoothing to all landmarks.

        Args:
            landmarks: List of 33 Point3D landmarks
            timestamp_sec: Current timestamp in seconds

        Returns:
            Smoothed list of Point3D landmarks
        """
        if len(landmarks) != 33:
            raise ValueError(f"Expected 33 landmarks, got {len(landmarks)}")

        smoothed = []
        for i, lm in enumerate(landmarks):
            fx, fy, fz = self._filters[i]
            smoothed.append(
                Point3D(
                    x=fx.filter(lm.x, timestamp_sec),
                    y=fy.filter(lm.y, timestamp_sec),
                    z=fz.filter(lm.z, timestamp_sec),
                    visibility=lm.visibility,  # Don't smooth visibility
                )
            )

        return smoothed

    def reset(self) -> None:
        """Reset all filters."""
        for fx, fy, fz in self._filters:
            fx.reset()
            fy.reset()
            fz.reset()
