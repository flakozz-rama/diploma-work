package com.aigympro.backend.consultation.dto;

import jakarta.validation.constraints.Size;

public record ConsultationMessageCreateRequest(
    @Size(max = 4000)
    String messageText,

    @Size(max = 2048)
    String attachmentUrl,

    @Size(max = 2048)
    String attachmentKey
) {}
