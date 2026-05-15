package com.aigympro.backend.nutrition.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record NutritionMealPlanGenerateRequest(
    @NotNull LocalDate entryDate,
    Boolean overwrite
) {}

