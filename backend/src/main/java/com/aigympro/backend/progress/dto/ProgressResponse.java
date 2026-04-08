package com.aigympro.backend.progress.dto;

import java.util.List;

public record ProgressResponse(
    StatsDto stats,
    List<QualityTrendPoint> qualityTrend,
    List<DailyRepsPoint> dailyReps,
    List<ExerciseDistribution> exerciseDistribution,
    List<RecentSession> recentSessions
) {
    public record StatsDto(
        long totalWorkouts,
        long totalReps,
        double averageQuality,
        int currentStreak
    ) {}

    public record QualityTrendPoint(
        String date,
        double quality
    ) {}

    public record DailyRepsPoint(
        String date,
        int reps
    ) {}

    public record ExerciseDistribution(
        String exerciseType,
        double percentage,
        int count
    ) {}

    public record RecentSession(
        String id,
        String exerciseType,
        String date,
        int reps,
        double quality
    ) {}
}
