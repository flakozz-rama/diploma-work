package com.aigympro.backend.consultation.dto;

import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConsultationUpdateRequest(
    @Size(max = 20)
    String status,

    UUID assignedUserId,

    @Size(max = 20)
    String assignedRole,

    @Size(max = 2000)
    String staffNotes,

    @Size(max = 2000)
    String lastResponse,

    OffsetDateTime scheduledFor
) {}
