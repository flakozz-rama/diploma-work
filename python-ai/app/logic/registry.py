from app.logic.exercises.base import BaseExerciseAnalyzer
from app.logic.exercises.deadlift import DeadliftAnalyzer
from app.logic.exercises.lunge import LungeAnalyzer
from app.logic.exercises.plank import PlankAnalyzer
from app.logic.exercises.pushup import PushupAnalyzer
from app.logic.exercises.squat import SquatAnalyzer
from app.schemas import ExerciseInfo, ExerciseType
from app.i18n import t, normalize_lang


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

        self._exercise_muscles: dict[ExerciseType, list[str]] = {
            ExerciseType.SQUAT: ["quadriceps", "glutes", "hamstrings", "core"],
            ExerciseType.PUSHUP: ["chest", "shoulders", "triceps", "core"],
            ExerciseType.LUNGE: ["quadriceps", "glutes", "hamstrings", "calves"],
            ExerciseType.PLANK: ["core", "shoulders", "back", "glutes"],
            ExerciseType.DEADLIFT: ["hamstrings", "glutes", "lower back", "traps", "forearms"],
        }

    @property
    def exercises(self) -> dict[ExerciseType, type[BaseExerciseAnalyzer]]:
        return self._exercises

    def get_analyzer(self, exercise_type: ExerciseType, lang: str | None = None) -> BaseExerciseAnalyzer:
        """Create a new analyzer instance for the given exercise type."""
        analyzer_class = self._exercises.get(exercise_type)
        if analyzer_class is None:
            raise ValueError(f"Unknown exercise type: {exercise_type}")
        return analyzer_class(lang=lang)

    def get_exercise_info(self, exercise_type: ExerciseType, lang: str | None = None) -> ExerciseInfo:
        """Get information about an exercise type."""
        if exercise_type not in self._exercises:
            raise ValueError(f"Unknown exercise type: {exercise_type}")
        l = normalize_lang(lang)
        key_base = f"exercise.{exercise_type.value}"
        common_errors = self._collect_list(l, f"{key_base}.common_errors")
        tips = self._collect_list(l, f"{key_base}.tips")
        return ExerciseInfo(
            type=exercise_type,
            name=t(l, f"{key_base}.name"),
            description=t(l, f"{key_base}.description"),
            target_muscles=self._exercise_muscles.get(exercise_type, []),
            common_errors=common_errors,
            tips=tips,
        )

    def _collect_list(self, lang: str, prefix: str, max_items: int = 8) -> list[str]:
        items: list[str] = []
        for i in range(1, max_items + 1):
            key = f"{prefix}.{i}"
            value = t(lang, key)
            if value == key:
                break
            items.append(value)
        return items

    def list_exercises(self, lang: str | None = None) -> list[ExerciseInfo]:
        """List all available exercises."""
        return [self.get_exercise_info(et, lang=lang) for et in self._exercises.keys()]

    def is_supported(self, exercise_type: ExerciseType) -> bool:
        """Check if an exercise type is supported."""
        return exercise_type in self._exercises
