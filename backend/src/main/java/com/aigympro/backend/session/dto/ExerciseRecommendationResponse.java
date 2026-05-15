package com.aigympro.backend.session.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ExerciseRecommendationResponse(
    UUID id,
    String exerciseType,
    UUID sourceAnalysisId,
    JsonNode recommendations,
    JsonNode adjustments,
    OffsetDateTime updatedAt
) {}

