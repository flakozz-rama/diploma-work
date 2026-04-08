package com.aigympro.backend.coach.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CoachClientSummaryResponse(
    UUID userId,
    String clientName,
    String email,
    String fitnessLevel,
    String primaryGoal,
    Integer activeConsultations,
    Integer pendingConsultations,
    Integer completedWorkouts,
    Double averageQuality,
    Integer currentCalories,
    String currentNutritionGoal,
    OffsetDateTime lastWorkoutAt
) {}
