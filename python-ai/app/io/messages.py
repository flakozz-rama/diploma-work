from app.schemas import (
    ErrorSeverity,
    FormError,
    FrameAnalysis,
    Phase,
)


def format_phase_message(phase: Phase) -> str:
    """Format a human-readable message for the current phase."""
    messages = {
        Phase.STANDING: "Ready position",
        Phase.ECCENTRIC: "Lowering...",
        Phase.BOTTOM: "Hold the bottom position",
        Phase.CONCENTRIC: "Push up!",
    }
    return messages.get(phase, "")


def format_rep_complete_message(rep_count: int, quality_score: float) -> str:
    """Format a message for a completed rep."""
    if quality_score >= 90:
        quality = "Excellent"
    elif quality_score >= 75:
        quality = "Good"
    elif quality_score >= 50:
        quality = "Fair"
    else:
        quality = "Needs improvement"

    return f"Rep {rep_count} complete! {quality} ({quality_score:.0f}%)"


def format_error_message(error: FormError) -> str:
    """Format an error for display to user."""
    prefix = "⚠️" if error.severity == ErrorSeverity.WARNING else "❌"
    return f"{prefix} {error.message}"


def get_encouragement_message(rep_count: int, avg_quality: float) -> str:
    """Get an encouragement message based on progress."""
    if rep_count == 0:
        return "Let's go! Start your first rep."

    if avg_quality >= 90:
        messages = [
            "Perfect form! Keep it up!",
            "You're crushing it!",
            "Excellent technique!",
        ]
    elif avg_quality >= 75:
        messages = [
            "Great work! Stay focused.",
            "Looking good! Maintain that form.",
            "Nice progress!",
        ]
    elif avg_quality >= 50:
        messages = [
            "Keep going! Focus on the cues.",
            "You've got this! Pay attention to form.",
            "Good effort! Let's improve.",
        ]
    else:
        messages = [
            "Slow down and focus on form.",
            "Quality over quantity!",
            "Take a breath and reset.",
        ]

    return messages[rep_count % len(messages)]


def format_analysis_summary(analysis: FrameAnalysis) -> dict:
    """Format frame analysis for simple display."""
    return {
        "phase": analysis.phase.current.value,
        "rep_count": analysis.rep_count,
        "errors": [format_error_message(e) for e in analysis.errors],
        "facing": analysis.facing.value,
    }
