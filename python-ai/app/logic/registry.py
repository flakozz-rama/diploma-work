from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.exercises.deadlift import DeadliftAnalyzer
from app.logic.exercises.lunge import LungeAnalyzer
from app.logic.exercises.plank import PlankAnalyzer
from app.logic.exercises.pushup import PushupAnalyzer
from app.logic.exercises.squat import SquatAnalyzer
from app.schemas import ExerciseInfo, ExerciseType


class ExerciseRegistry:
    """Registry for exercise analyzers."""

    def __init__(self):
        self._exercises: dict[ExerciseType, type[BaseExerciseAnalyzer]] = {
            ExerciseType.SQUAT: SquatAnalyzer,
            ExerciseType.PUSHUP: PushupAnalyzer,
            ExerciseType.LUNGE: LungeAnalyzer,
            ExerciseType.PLANK: PlankAnalyzer,
            ExerciseType.DEADLIFT: DeadliftAnalyzer,
        }

        self._exercise_info: dict[ExerciseType, ExerciseInfo] = {
            ExerciseType.SQUAT: ExerciseInfo(
                type=ExerciseType.SQUAT,
                name="Squat",
                description="A compound exercise targeting legs and core. Stand with feet shoulder-width apart, lower your hips until thighs are parallel to ground.",
                target_muscles=["quadriceps", "glutes", "hamstrings", "core"],
                common_errors=[
                    "Knee valgus (knees caving inward)",
                    "Insufficient depth",
                    "Excessive forward lean",
                    "Rounded back",
                ],
                tips=[
                    "Keep your chest up and core engaged",
                    "Push your knees out over your toes",
                    "Drive through your heels",
                    "Maintain a neutral spine",
                ],
            ),
            ExerciseType.PUSHUP: ExerciseInfo(
                type=ExerciseType.PUSHUP,
                name="Push-up",
                description="Upper body exercise targeting chest, shoulders, and triceps. Maintain a straight body line from head to heels.",
                target_muscles=["chest", "shoulders", "triceps", "core"],
                common_errors=[
                    "Hip sagging",
                    "Hip piking",
                    "Elbow flaring",
                    "Insufficient depth",
                ],
                tips=[
                    "Engage your core throughout",
                    "Keep elbows at 45 degrees",
                    "Lower until chest nearly touches ground",
                    "Maintain a straight line from head to heels",
                ],
            ),
            ExerciseType.LUNGE: ExerciseInfo(
                type=ExerciseType.LUNGE,
                name="Lunge",
                description="Unilateral leg exercise for strength and balance. Step forward and lower until both knees are at 90 degrees.",
                target_muscles=["quadriceps", "glutes", "hamstrings", "calves"],
                common_errors=[
                    "Front knee going past toes",
                    "Knee caving inward",
                    "Torso leaning forward",
                    "Back knee not lowering enough",
                ],
                tips=[
                    "Keep your torso upright",
                    "Step out far enough to protect your knee",
                    "Lower your back knee toward the ground",
                    "Push through your front heel to stand",
                ],
            ),
            ExerciseType.PLANK: ExerciseInfo(
                type=ExerciseType.PLANK,
                name="Plank",
                description="Isometric core exercise. Hold a straight body position supported on forearms and toes.",
                target_muscles=["core", "shoulders", "back", "glutes"],
                common_errors=[
                    "Hip sagging",
                    "Hip piking",
                    "Head dropping",
                ],
                tips=[
                    "Squeeze your glutes and engage your core",
                    "Keep your body in a straight line",
                    "Look at the floor, not ahead",
                    "Breathe steadily throughout",
                ],
            ),
            ExerciseType.DEADLIFT: ExerciseInfo(
                type=ExerciseType.DEADLIFT,
                name="Deadlift",
                description="Compound pulling exercise targeting posterior chain. Hinge at hips to lift weight from ground while maintaining flat back.",
                target_muscles=["hamstrings", "glutes", "lower back", "traps", "forearms"],
                common_errors=[
                    "Rounded back",
                    "Knees too bent (squatting)",
                    "Knees locked",
                    "Bar drifting away from body",
                    "Hips rising faster than shoulders",
                ],
                tips=[
                    "Keep the bar close to your body",
                    "Hinge at your hips, not your knees",
                    "Maintain a flat back throughout",
                    "Drive through your heels",
                    "Squeeze your glutes at the top",
                ],
            ),
        }

    @property
    def exercises(self) -> dict[ExerciseType, type[BaseExerciseAnalyzer]]:
        return self._exercises

    def get_analyzer(self, exercise_type: ExerciseType) -> BaseExerciseAnalyzer:
        """Create a new analyzer instance for the given exercise type."""
        analyzer_class = self._exercises.get(exercise_type)
        if analyzer_class is None:
            raise ValueError(f"Unknown exercise type: {exercise_type}")
        return analyzer_class()

    def get_exercise_info(self, exercise_type: ExerciseType) -> ExerciseInfo:
        """Get information about an exercise type."""
        info = self._exercise_info.get(exercise_type)
        if info is None:
            raise ValueError(f"Unknown exercise type: {exercise_type}")
        return info

    def list_exercises(self) -> list[ExerciseInfo]:
        """List all available exercises."""
        return list(self._exercise_info.values())

    def is_supported(self, exercise_type: ExerciseType) -> bool:
        """Check if an exercise type is supported."""
        return exercise_type in self._exercises
