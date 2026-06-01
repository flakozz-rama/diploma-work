from datetime import datetime
from enum import Enum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


# ============ Enums ============

class ExerciseType(str, Enum):
    SQUAT = "squat"
    PUSHUP = "pushup"
    LUNGE = "lunge"
    PLANK = "plank"
    DEADLIFT = "deadlift"


class Phase(str, Enum):
    STANDING = "standing"
    ECCENTRIC = "eccentric"  # Lowering phase
    BOTTOM = "bottom"  # Lowest position
    CONCENTRIC = "concentric"  # Rising phase


class ErrorSeverity(str, Enum):
    WARNING = "warning"
    ERROR = "error"


class Facing(str, Enum):
    FRONT = "front"
    BACK = "back"
    LEFT = "left"
    RIGHT = "right"
    UNKNOWN = "unknown"


# ============ Pose Data ============

class Landmark(BaseModel):
    """Single pose landmark with 3D coordinates and visibility."""

    x: float = Field(..., description="X coordinate (0-1, left to right)")
    y: float = Field(..., description="Y coordinate (0-1, top to bottom)")
    z: float = Field(..., description="Z coordinate (depth, smaller = closer)")
    visibility: float = Field(..., ge=0.0, le=1.0, description="Visibility confidence")


class PoseData(BaseModel):
    """Complete pose data with all 33 landmarks."""

    landmarks: list[Landmark] = Field(..., min_length=33, max_length=33)
    timestamp_ms: int = Field(..., description="Frame timestamp in milliseconds")


class JointAngles(BaseModel):
    """Calculated joint angles in degrees."""

    left_knee: float | None = None
    right_knee: float | None = None
    left_hip: float | None = None
    right_hip: float | None = None
    left_elbow: float | None = None
    right_elbow: float | None = None
    left_shoulder: float | None = None
    right_shoulder: float | None = None
    spine: float | None = None


# ============ Analysis Results ============

class FormError(BaseModel):
    """Detected form error during exercise."""

    code: str = Field(..., description="Error code (e.g., KNEE_VALGUS, BACK_ROUNDED)")
    severity: ErrorSeverity
    message: str = Field(..., description="Human-readable error message")
    affected_joints: list[str] = Field(default_factory=list)


class PhaseInfo(BaseModel):
    """Current exercise phase information."""

    current: Phase
    progress: float = Field(..., ge=0.0, le=1.0, description="Progress through current phase")
    depth_percentage: float | None = Field(None, description="For squats/lunges - depth as % of target")


class FrameAnalysis(BaseModel):
    """Analysis result for a single frame."""

    timestamp_ms: int
    phase: PhaseInfo
    joint_angles: JointAngles
    errors: list[FormError] = Field(default_factory=list)
    rep_count: int = Field(default=0, ge=0)
    current_phase: str | None = None
    form_feedback: list[str] = Field(default_factory=list)
    quality_score: float = Field(default=0.0, ge=0.0, le=100.0)
    exercise_name: str | None = None
    facing: Facing = Facing.UNKNOWN
    landmarks: list[Landmark] | None = None


class RepSummary(BaseModel):
    """Summary of a completed repetition."""

    rep_number: int
    duration_ms: int
    min_depth_percentage: float
    errors: list[FormError]
    quality_score: float = Field(..., ge=0.0, le=100.0)


# ============ Session ============

class SessionCreate(BaseModel):
    """Request to create a new analysis session."""

    exercise_type: ExerciseType
    user_id: UUID | None = None
    lang: str | None = Field(None, description="UI language: ru|en|kz")


class SessionInfo(BaseModel):
    """Session information."""

    session_id: str
    exercise_type: ExerciseType
    created_at: datetime
    status: Literal["active", "paused", "completed"] = "active"


class ExerciseAdjustment(BaseModel):
    """Structured adaptive recommendation for the next attempt or session."""

    category: Literal["load", "variation", "tempo", "mobility", "technique", "camera"]
    title: str
    description: str
    action: str


class SessionSummary(BaseModel):
    """Summary of a completed session."""

    session_id: str
    exercise_type: ExerciseType
    total_reps: int
    total_duration_ms: int
    reps: list[RepSummary]
    average_quality_score: float
    common_errors: list[FormError]
    recommendations: list[str]
    adjustments: list[ExerciseAdjustment] = Field(default_factory=list)


# ============ API Requests/Responses ============

class VideoAnalysisRequest(BaseModel):
    """Request for video file analysis."""

    exercise_type: ExerciseType
    user_id: UUID | None = None


class VideoAnalysisResponse(BaseModel):
    """Response from video analysis."""

    session_id: str
    summary: SessionSummary
    frame_analyses: list[FrameAnalysis] | None = None


class ExerciseInfo(BaseModel):
    """Information about an available exercise."""

    type: ExerciseType
    name: str
    description: str
    target_muscles: list[str]
    common_errors: list[str]
    tips: list[str]


class ExerciseListResponse(BaseModel):
    """List of available exercises."""

    exercises: list[ExerciseInfo]


# ============ WebSocket Messages ============

class WSFrameMessage(BaseModel):
    """WebSocket message containing a frame for analysis."""

    type: Literal["frame"] = "frame"
    data: str = Field(..., description="Base64 encoded frame image")
    timestamp_ms: int


class WSLandmarksMessage(BaseModel):
    """WebSocket message containing pre-extracted landmarks."""

    type: Literal["landmarks"] = "landmarks"
    landmarks: list[Landmark]
    timestamp_ms: int


class WSAnalysisResult(BaseModel):
    """WebSocket message with analysis result."""

    type: Literal["analysis"] = "analysis"
    frame_analysis: FrameAnalysis


class WSErrorMessage(BaseModel):
    """WebSocket error message."""

    type: Literal["error"] = "error"
    code: str
    message: str


class WSSessionEnd(BaseModel):
    """WebSocket session end message."""

    type: Literal["session_end"] = "session_end"
    summary: SessionSummary


# ============ Health Check ============

class HealthResponse(BaseModel):
    """Health check response."""

    status: Literal["healthy", "degraded", "unhealthy"]
    version: str
    pose_backend: str
    active_sessions: int
