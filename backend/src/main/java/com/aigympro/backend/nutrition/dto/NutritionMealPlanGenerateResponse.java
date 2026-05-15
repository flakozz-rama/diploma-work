package com.aigympro.backend.nutrition.dto;

import java.time.LocalDate;
import java.util.List;

public record NutritionMealPlanGenerateResponse(
    LocalDate date,
    int calories,
    int protein,
    int carbs,
    int fats,
    List<NutritionDiaryEntryResponse> entries
) {}

