package com.aigympro.backend.coach.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;

public record CoachClientTaskCreateRequest(
    @NotBlank
    @Size(max = 150)
    String title,

    @Size(max = 4000)
    String description,

    OffsetDateTime dueAt
) {}
