package com.aigympro.backend.nutrition.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record NutritionDiaryEntryResponse(
    UUID id,
    LocalDate entryDate,
    String mealType,
    String title,
    Integer calories,
    Integer protein,
    Integer carbs,
    Integer fats,
    String notes,
    OffsetDateTime createdAt
) {}
