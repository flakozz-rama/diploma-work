package com.aigympro.backend.admin.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminNutritionPlanResponse(
    UUID id,
    UUID userId,
    String userName,
    String userEmail,
    String goal,
    Integer calories,
    Integer protein,
    Integer carbs,
    Integer fats,
    boolean active,
    OffsetDateTime createdAt
) {}
