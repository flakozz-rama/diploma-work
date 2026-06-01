from dataclasses import dataclass
from typing import ClassVar

from app.schemas import ErrorSeverity


@dataclass
class ErrorDefinition:
    """Definition of a form error."""

    code: str
    message_key: str
    severity: ErrorSeverity
    affected_joints: list[str]


# ============ Squat Errors ============

SQUAT_KNEE_VALGUS = ErrorDefinition(
    code="KNEE_VALGUS",
    message_key="form_error.squat.knee_valgus",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_knee", "right_knee"],
)

SQUAT_INSUFFICIENT_DEPTH = ErrorDefinition(
    code="INSUFFICIENT_DEPTH",
    message_key="form_error.squat.insufficient_depth",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_hip", "right_hip", "left_knee", "right_knee"],
)

SQUAT_BACK_ROUNDED = ErrorDefinition(
    code="BACK_ROUNDED",
    message_key="form_error.squat.back_rounded",
    severity=ErrorSeverity.ERROR,
    affected_joints=["spine"],
)

SQUAT_EXCESSIVE_FORWARD_LEAN = ErrorDefinition(
    code="EXCESSIVE_FORWARD_LEAN",
    message_key="form_error.squat.excessive_forward_lean",
    severity=ErrorSeverity.WARNING,
    affected_joints=["spine"],
)

SQUAT_HEELS_RISING = ErrorDefinition(
    code="HEELS_RISING",
    message_key="form_error.squat.heels_rising",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_ankle", "right_ankle"],
)

# ============ Push-up Errors ============

PUSHUP_HIP_SAG = ErrorDefinition(
    code="HIP_SAG",
    message_key="form_error.pushup.hip_sag",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_hip", "right_hip"],
)

PUSHUP_HIP_PIKE = ErrorDefinition(
    code="HIP_PIKE",
    message_key="form_error.pushup.hip_pike",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_hip", "right_hip"],
)

PUSHUP_ELBOW_FLARE = ErrorDefinition(
    code="ELBOW_FLARE",
    message_key="form_error.pushup.elbow_flare",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_elbow", "right_elbow"],
)

PUSHUP_INSUFFICIENT_DEPTH = ErrorDefinition(
    code="INSUFFICIENT_DEPTH",
    message_key="form_error.pushup.insufficient_depth",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_elbow", "right_elbow"],
)

PUSHUP_NECK_DROP = ErrorDefinition(
    code="NECK_DROP",
    message_key="form_error.pushup.neck_drop",
    severity=ErrorSeverity.WARNING,
    affected_joints=["nose"],
)

# ============ Lunge Errors ============

LUNGE_KNEE_OVER_TOE = ErrorDefinition(
    code="KNEE_OVER_TOE",
    message_key="form_error.lunge.knee_over_toe",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

LUNGE_KNEE_VALGUS = ErrorDefinition(
    code="KNEE_VALGUS",
    message_key="form_error.lunge.knee_valgus",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_knee", "right_knee"],
)

LUNGE_TORSO_LEAN = ErrorDefinition(
    code="TORSO_LEAN",
    message_key="form_error.lunge.torso_lean",
    severity=ErrorSeverity.WARNING,
    affected_joints=["spine"],
)

LUNGE_BACK_KNEE_HIGH = ErrorDefinition(
    code="BACK_KNEE_HIGH",
    message_key="form_error.lunge.back_knee_high",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

# ============ Plank Errors ============

PLANK_HIP_SAG = ErrorDefinition(
    code="HIP_SAG",
    message_key="form_error.plank.hip_sag",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_hip", "right_hip"],
)

PLANK_HIP_PIKE = ErrorDefinition(
    code="HIP_PIKE",
    message_key="form_error.plank.hip_pike",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_hip", "right_hip"],
)

PLANK_NECK_POSITION = ErrorDefinition(
    code="NECK_POSITION",
    message_key="form_error.plank.neck_position",
    severity=ErrorSeverity.WARNING,
    affected_joints=["nose"],
)

# ============ Deadlift Errors ============

DEADLIFT_BACK_ROUNDED = ErrorDefinition(
    code="BACK_ROUNDED",
    message_key="form_error.deadlift.back_rounded",
    severity=ErrorSeverity.ERROR,
    affected_joints=["spine"],
)

DEADLIFT_KNEES_TOO_BENT = ErrorDefinition(
    code="KNEES_TOO_BENT",
    message_key="form_error.deadlift.knees_too_bent",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

DEADLIFT_KNEES_LOCKED = ErrorDefinition(
    code="KNEES_LOCKED",
    message_key="form_error.deadlift.knees_locked",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_knee", "right_knee"],
)

DEADLIFT_BAR_DRIFT = ErrorDefinition(
    code="BAR_DRIFT",
    message_key="form_error.deadlift.bar_drift",
    severity=ErrorSeverity.WARNING,
    affected_joints=["left_wrist", "right_wrist"],
)

DEADLIFT_HIPS_RISING_FAST = ErrorDefinition(
    code="HIPS_RISING_FAST",
    message_key="form_error.deadlift.hips_rising_fast",
    severity=ErrorSeverity.ERROR,
    affected_joints=["left_hip", "right_hip"],
)
