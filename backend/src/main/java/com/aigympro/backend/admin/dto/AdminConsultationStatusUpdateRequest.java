package com.aigympro.backend.admin.dto;

import jakarta.validation.constraints.NotBlank;

public record AdminConsultationStatusUpdateRequest(
    @NotBlank
    String status
) {}
