package com.aigympro.backend.consultation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;

public record ConsultationSlotCreateRequest(
    @NotBlank
    String coachType,

    @NotBlank
    String preferredFormat,

    @NotNull
    OffsetDateTime startsAt,

    @NotNull
    OffsetDateTime endsAt,

    @Size(max = 1000)
    String notes
) {}
