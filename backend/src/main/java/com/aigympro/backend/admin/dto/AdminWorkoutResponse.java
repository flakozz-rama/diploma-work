package com.aigympro.backend.admin.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminWorkoutResponse(
    UUID id,
    String name,
    String category,
    String difficulty,
    boolean isPublic,
    String creatorName,
    String creatorEmail,
    OffsetDateTime createdAt
) {}
