package com.aigympro.backend.consultation.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record BookConsultationSlotRequest(
    @NotNull
    UUID slotId
) {}
