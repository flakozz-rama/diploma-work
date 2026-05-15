package com.aigympro.backend.admin.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminConsultationMessageResponse(
    UUID id,
    UUID consultationId,
    UUID authorUserId,
    String authorRole,
    String authorName,
    String messageText,
    String attachmentUrl,
    String attachmentKey,
    OffsetDateTime createdAt
) {}

