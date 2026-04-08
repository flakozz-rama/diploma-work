package com.aigympro.backend.nutrition.ai.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record NutritionAiSessionDetailResponse(
    UUID id,
    String title,
    String status,
    Integer totalPromptTokens,
    Integer totalCompletionTokens,
    Integer totalTokens,
    BigDecimal totalEstimatedCostUsd,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt,
    List<NutritionAiMessageResponse> messages
) {}
