package com.aigympro.backend.admin.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminNutritionDiaryEntryResponse(
    UUID id,
    UUID userId,
    String userName,
    String userEmail,
    LocalDate entryDate,
    String mealType,
    String title,
    int calories,
    int protein,
    int carbs,
    int fats,
    String notes,
    OffsetDateTime createdAt
) {}

