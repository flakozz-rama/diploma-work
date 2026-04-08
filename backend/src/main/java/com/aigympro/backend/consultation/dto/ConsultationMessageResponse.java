package com.aigympro.backend.consultation.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConsultationMessageResponse(
    UUID id,
    UUID consultationId,
    UUID authorUserId,
    String authorEmail,
    String authorName,
    String authorRole,
    String messageText,
    String attachmentUrl,
    String attachmentKey,
    OffsetDateTime createdAt
) {}
