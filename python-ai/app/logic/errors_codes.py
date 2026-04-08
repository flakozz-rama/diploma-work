from dataclasses import dataclass
from typing import ClassVar

from app.schemas import ErrorSeverity


@dataclass
class ErrorDefinition:
    """Definition of a form error."""

    code: str
    message: str
    severity: ErrorSeverity
    affected_joints: list[str]


# ============ Squat Errors ============

SQUAT_KNEE_VALGUS = ErrorDefinition(
    code="KNEE_VALGUS",
    message="Knees are caving inward. Push your knees out over your toes.",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_knee", "right_knee"],
)

SQUAT_INSUFFICIENT_DEPTH = ErrorDefinition(
    code="INSUFFICIENT_DEPTH",
    message="Go deeper. Try to get your hip crease below your knees.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_hip", "right_hip", "left_knee", "right_knee"],
)

SQUAT_BACK_ROUNDED = ErrorDefinition(
    code="BACK_ROUNDED",
    message="Keep your back straight. Engage your core and look forward.",
    severity=ErrorSeverity.ERROR,
    affected_joints=["spine"],
)

SQUAT_EXCESSIVE_FORWARD_LEAN = ErrorDefinition(
    code="EXCESSIVE_FORWARD_LEAN",
    message="Too much forward lean. Keep your chest up.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["spine"],
)

SQUAT_HEELS_RISING = ErrorDefinition(
    code="HEELS_RISING",
    message="Keep your heels on the ground. Shift weight back.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_ankle", "right_ankle"],
)

# ============ Push-up Errors ============

PUSHUP_HIP_SAG = ErrorDefinition(
    code="HIP_SAG",
    message="Hips are sagging. Engage your core to maintain a straight body line.",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_hip", "right_hip"],
)

PUSHUP_HIP_PIKE = ErrorDefinition(
    code="HIP_PIKE",
    message="Hips are too high. Lower them to form a straight line from head to heels.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_hip", "right_hip"],
)

PUSHUP_ELBOW_FLARE = ErrorDefinition(
    code="ELBOW_FLARE",
    message="Elbows are flaring out too much. Keep them at about 45 degrees from your body.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_elbow", "right_elbow"],
)

PUSHUP_INSUFFICIENT_DEPTH = ErrorDefinition(
    code="INSUFFICIENT_DEPTH",
    message="Go lower. Your chest should nearly touch the ground.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_elbow", "right_elbow"],
)

PUSHUP_NECK_DROP = ErrorDefinition(
    code="NECK_DROP",
    message="Keep your head in line with your spine. Don't drop your head.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["nose"],
)

# ============ Lunge Errors ============

LUNGE_KNEE_OVER_TOE = ErrorDefinition(
    code="KNEE_OVER_TOE",
    message="Front knee is going too far past your toe. Step out further.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

LUNGE_KNEE_VALGUS = ErrorDefinition(
    code="KNEE_VALGUS",
    message="Front knee is caving inward. Keep it aligned with your toe.",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_knee", "right_knee"],
)

LUNGE_TORSO_LEAN = ErrorDefinition(
    code="TORSO_LEAN",
    message="Keep your torso upright. Engage your core.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["spine"],
)

LUNGE_BACK_KNEE_HIGH = ErrorDefinition(
    code="BACK_KNEE_HIGH",
    message="Lower your back knee closer to the ground.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

# ============ Plank Errors ============

PLANK_HIP_SAG = ErrorDefinition(
    code="HIP_SAG",
    message="Hips are dropping. Squeeze your glutes and engage your core.",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_hip", "right_hip"],
)

PLANK_HIP_PIKE = ErrorDefinition(
    code="HIP_PIKE",
    message="Hips are too high. Lower them to form a straight line.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_hip", "right_hip"],
)

PLANK_NECK_POSITION = ErrorDefinition(
    code="NECK_POSITION",
    message="Keep your neck neutral. Look at the floor about a foot in front of you.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["nose"],
)

# ============ Deadlift Errors ============

DEADLIFT_BACK_ROUNDED = ErrorDefinition(
    code="BACK_ROUNDED",
    message="Keep your back flat. Engage your lats and maintain a neutral spine.",
    severity=ErrorSeverity.ERROR,
    affected_joints=["spine"],
)

DEADLIFT_KNEES_TOO_BENT = ErrorDefinition(
    code="KNEES_TOO_BENT",
    message="Don't squat the deadlift. Keep knees slightly bent, hinge at the hips.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

DEADLIFT_KNEES_LOCKED = ErrorDefinition(
    code="KNEES_LOCKED",
    message="Keep a slight bend in your knees to protect your joints.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

DEADLIFT_BAR_DRIFT = ErrorDefinition(
    code="BAR_DRIFT",
    message="Keep the bar close to your body throughout the movement.",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_wrist", "right_wrist"],
)

DEADLIFT_HIPS_RISING_FAST = ErrorDefinition(
    code="HIPS_RISING_FAST",
    message="Your hips are rising faster than your shoulders. Drive through your legs.",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_hip", "right_hip"],
)
