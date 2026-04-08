package com.aigympro.backend.consultation.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConsultationSlotResponse(
    UUID id,
    UUID staffUserId,
    String staffName,
    String staffRole,
    String coachType,
    String preferredFormat,
    String status,
    UUID reservedConsultationId,
    String notes,
    OffsetDateTime startsAt,
    OffsetDateTime endsAt
) {}
