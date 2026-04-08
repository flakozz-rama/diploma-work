package com.aigympro.backend.admin.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminConsultationResponse(
    UUID id,
    String requesterName,
    String requesterEmail,
    String assignedUserName,
    String assignedRole,
    String coachType,
    String preferredFormat,
    String goal,
    String status,
    OffsetDateTime scheduledFor,
    OffsetDateTime createdAt
) {}
