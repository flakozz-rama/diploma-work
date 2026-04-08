package com.aigympro.backend.workout.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateWorkoutRequest(
    @NotBlank
    @Size(max = 100)
    String name,

    String description,

    @NotBlank
    String difficulty,

    String category,

    Integer durationMinutes,

    @NotNull
    @Valid
    List<ExerciseInput> exercises,

    List<String> targetMuscles,

    List<String> tips
) {
    public record ExerciseInput(
        @NotBlank String exerciseType,
        int sets,
        int reps,
        int restSeconds,
        String notes
    ) {}
}
