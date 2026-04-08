package com.aigympro.backend.coach.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CoachClientNoteResponse(
    UUID id,
    UUID coachUserId,
    UUID clientUserId,
    String title,
    String body,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
