package com.aigympro.backend.workout.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record WorkoutPlanResponse(
    UUID id,
    String name,
    String description,
    String difficulty,
    String category,
    Integer durationMinutes,
    List<WorkoutExerciseDto> exercises,
    List<String> targetMuscles,
    List<String> tips,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
