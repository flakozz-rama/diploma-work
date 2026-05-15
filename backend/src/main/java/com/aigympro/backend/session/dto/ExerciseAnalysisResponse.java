package com.aigympro.backend.session.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ExerciseAnalysisResponse(
    UUID id,
    String exerciseType,
    int totalReps,
    Integer averageQuality,
    Integer durationSeconds,
    OffsetDateTime createdAt,
    JsonNode analysisData
) {}

