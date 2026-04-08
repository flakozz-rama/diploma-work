package com.aigympro.backend.coach.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CoachClientTaskResponse(
    UUID id,
    UUID coachUserId,
    UUID clientUserId,
    String title,
    String description,
    String status,
    OffsetDateTime dueAt,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
