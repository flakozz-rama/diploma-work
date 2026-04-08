package com.aigympro.backend.profile.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record UpdateProfileRequest(
    @Size(max = 100)
    String firstName,

    @Size(max = 100)
    String lastName,

    String avatarUrl,

    @Size(max = 20)
    String gender,

    LocalDate birthDate,

    @Min(50) @Max(300)
    Integer heightCm,

    @Min(20) @Max(500)
    BigDecimal weightKg,

    @Size(max = 20)
    String fitnessLevel,

    @Size(max = 50)
    String primaryGoal,

    @Min(1) @Max(14)
    Integer workoutsPerWeek,

    @Min(20) @Max(500)
    BigDecimal targetWeightKg,

    @Size(max = 1000)
    String goalNotes,

    @Size(max = 30)
    String activityLevel,

    @Size(max = 30)
    String nutritionGoal,

    @Min(10) @Max(120)
    Integer nutritionAge,

    @Min(0) @Max(20000)
    Integer nutritionCalories,

    @Min(0) @Max(1000)
    Integer nutritionProtein,

    @Min(0) @Max(2000)
    Integer nutritionCarbs,

    @Min(0) @Max(1000)
    Integer nutritionFats
) {}
