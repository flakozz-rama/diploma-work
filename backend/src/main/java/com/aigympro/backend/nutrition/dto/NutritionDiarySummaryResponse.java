package com.aigympro.backend.nutrition.dto;

import java.time.LocalDate;
import java.util.List;

public record NutritionDiarySummaryResponse(
    LocalDate date,
    Integer calories,
    Integer protein,
    Integer carbs,
    Integer fats,
    List<NutritionDiaryEntryResponse> entries
) {}
