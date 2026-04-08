package com.aigympro.backend.profile.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record ProfileResponse(
    UUID userId,
    String email,
    String firstName,
    String lastName,
    String avatarUrl,
    String gender,
    LocalDate birthDate,
    Integer heightCm,
    BigDecimal weightKg,
    String fitnessLevel,
    String primaryGoal,
    Integer workoutsPerWeek,
    BigDecimal targetWeightKg,
    String goalNotes,
    String activityLevel,
    String nutritionGoal,
    Integer nutritionAge,
    Integer nutritionCalories,
    Integer nutritionProtein,
    Integer nutritionCarbs,
    Integer nutritionFats
) {}
