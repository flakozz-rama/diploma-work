package com.aigympro.backend.session.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record SessionResponse(
    UUID id,
    UUID workoutPlanId,
    String workoutName,
    String status,
    OffsetDateTime startedAt,
    OffsetDateTime completedAt,
    List<CompletedSetDto> completedSets
) {
    public record CompletedSetDto(
        UUID exerciseId,
        String exerciseType,
        int setNumber,
        int repsCompleted,
        Integer qualityScore,
        OffsetDateTime completedAt
    ) {}
}
