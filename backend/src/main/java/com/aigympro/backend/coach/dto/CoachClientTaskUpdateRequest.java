package com.aigympro.backend.coach.dto;

import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;

public record CoachClientTaskUpdateRequest(
    @Size(max = 150)
    String title,
    @Size(max = 4000)
    String description,
    @Size(max = 20)
    String status,
    OffsetDateTime dueAt
) {}
