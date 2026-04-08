package com.aigympro.backend.consultation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ConsultationCreateRequest(
    @NotBlank @Size(max = 50)
    String coachType,

    @NotBlank @Size(max = 30)
    String preferredFormat,

    @NotBlank @Size(max = 255)
    String goal,

    @Size(max = 2000)
    String notes
) {}
