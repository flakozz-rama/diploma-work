package com.aigympro.backend.session.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record SessionSummaryResponse(
    UUID id,
    String workoutName,
    int totalSets,
    int completedSets,
    int totalReps,
    double averageQuality,
    long durationMinutes,
    OffsetDateTime completedAt
) {}
