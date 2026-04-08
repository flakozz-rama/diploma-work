package com.aigympro.backend.nutrition.ai.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record NutritionAiMessageResponse(
    UUID id,
    String role,
    String messageType,
    String content,
    String model,
    Integer promptTokens,
    Integer completionTokens,
    Integer totalTokens,
    BigDecimal estimatedCostUsd,
    OffsetDateTime createdAt
) {}
