package com.aigympro.backend.coach.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record CoachClientProgramResponse(
    UUID id,
    UUID coachUserId,
    UUID clientUserId,
    UUID workoutPlanId,
    String workoutName,
    String status,
    String notes,
    LocalDate startsAt,
    LocalDate endsAt,
    OffsetDateTime assignedAt
) {}

