package com.aigympro.backend.consultation.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConsultationActivityResponse(
    UUID id,
    UUID consultationId,
    UUID actorUserId,
    String actorName,
    String actorRole,
    String activityType,
    String description,
    OffsetDateTime createdAt
) {}
