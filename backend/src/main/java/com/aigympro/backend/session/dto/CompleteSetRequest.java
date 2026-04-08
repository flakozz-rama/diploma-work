package com.aigympro.backend.session.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record CompleteSetRequest(
    @NotNull UUID exerciseId,
    @Min(1) int setNumber,
    @Min(0) int reps,
    @Min(0) @Max(100) Integer quality
) {}
