package com.aigympro.backend.consultation.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConsultationResponse(
    UUID id,
    UUID requesterUserId,
    String requesterEmail,
    String requesterName,
    UUID assignedUserId,
    String assignedUserEmail,
    String assignedUserName,
    String assignedRole,
    String coachType,
    String preferredFormat,
    String goal,
    String notes,
    String staffNotes,
    String lastResponse,
    String status,
    OffsetDateTime scheduledFor,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
