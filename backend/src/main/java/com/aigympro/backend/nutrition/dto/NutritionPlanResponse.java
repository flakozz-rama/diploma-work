package com.aigympro.backend.nutrition.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record NutritionPlanResponse(
    UUID id,
    String gender,
    Integer age,
    Integer heightCm,
    BigDecimal weightKg,
    String activityLevel,
    String goal,
    Integer calories,
    Integer protein,
    Integer carbs,
    Integer fats,
    boolean active,
    OffsetDateTime createdAt
) {}
