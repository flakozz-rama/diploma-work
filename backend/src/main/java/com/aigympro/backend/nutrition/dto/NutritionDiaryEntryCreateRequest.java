package com.aigympro.backend.nutrition.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record NutritionDiaryEntryCreateRequest(
    @NotNull
    LocalDate entryDate,

    @NotBlank
    String mealType,

    @NotBlank
    @Size(max = 150)
    String title,

    @NotNull
    @Min(0)
    Integer calories,

    @NotNull
    @Min(0)
    Integer protein,

    @NotNull
    @Min(0)
    Integer carbs,

    @NotNull
    @Min(0)
    Integer fats,

    @Size(max = 1000)
    String notes
) {}
