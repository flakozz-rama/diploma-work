package com.aigympro.backend.nutrition.ai.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record NutritionAiSessionSummaryResponse(
    UUID id,
    String title,
    String status,
    String lastMessagePreview,
    Integer totalTokens,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
