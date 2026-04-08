package com.aigympro.backend.coach.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record CoachDashboardResponse(
    Stats stats,
    List<RecentWorkout> recentWorkouts,
    List<CoachConsultationItem> consultations,
    List<CoachConsultationItem> scheduledConsultations
) {
    public record Stats(
        int activeClients,
        int pendingConsultations,
        int scheduledConsultations,
        int completedSessions
    ) {}

    public record RecentWorkout(
        UUID sessionId,
        String clientName,
        String clientEmail,
        String workoutName,
        int totalReps,
        double averageQuality,
        OffsetDateTime completedAt
    ) {}

    public record CoachConsultationItem(
        UUID id,
        String requesterName,
        String requesterEmail,
        String coachType,
        String preferredFormat,
        String goal,
        String status,
        OffsetDateTime scheduledFor,
        OffsetDateTime createdAt
    ) {}
}
