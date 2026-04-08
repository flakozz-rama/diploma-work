package com.aigympro.backend.workout.dto;

import java.util.UUID;

public record WorkoutExerciseDto(
    UUID id,
    String exerciseType,
    int sets,
    int reps,
    int restSeconds,
    int order,
    String notes
) {}
