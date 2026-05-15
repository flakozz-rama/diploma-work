package com.aigympro.backend.coach.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.UUID;

public record CoachClientProgramCreateRequest(
    @NotNull UUID workoutPlanId,
    String notes,
    LocalDate startsAt,
    LocalDate endsAt
) {}

