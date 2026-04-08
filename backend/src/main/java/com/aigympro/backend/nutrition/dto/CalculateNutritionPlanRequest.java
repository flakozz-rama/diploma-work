package com.aigympro.backend.nutrition.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record CalculateNutritionPlanRequest(
    @NotBlank
    String gender,

    @NotNull
    @Min(12)
    @Max(100)
    Integer age,

    @NotNull
    @Min(100)
    @Max(260)
    Integer heightCm,

    @NotNull
    BigDecimal weightKg,

    @NotBlank
    String activityLevel,

    @NotBlank
    String goal
) {}
