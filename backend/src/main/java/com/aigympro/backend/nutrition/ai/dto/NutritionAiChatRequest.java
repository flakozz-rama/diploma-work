package com.aigympro.backend.nutrition.ai.dto;

import jakarta.validation.constraints.Size;

import java.util.UUID;

public record NutritionAiChatRequest(
    UUID sessionId,
    @Size(max = 4000)
    String message,
    String action
) {}
