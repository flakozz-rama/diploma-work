package com.aigympro.backend.session.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ExerciseAnalysisRequest(
    @NotBlank String exerciseType,
    @Min(0) int totalReps,
    @Min(0) @Max(100) Integer averageQuality,
    @Min(0) Integer durationSeconds,
    @NotNull JsonNode analysisData
) {}

