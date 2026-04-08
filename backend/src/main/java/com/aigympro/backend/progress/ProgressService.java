package com.aigympro.backend.progress;

import com.aigympro.backend.progress.dto.ProgressResponse;
import com.aigympro.backend.progress.dto.ProgressResponse.*;
import com.aigympro.backend.session.CompletedSetEntity;
import com.aigympro.backend.session.WorkoutSessionEntity;
import com.aigympro.backend.session.WorkoutSessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ProgressService {

    private final WorkoutSessionRepository sessionRepository;

    public ProgressService(WorkoutSessionRepository sessionRepository) {
        this.sessionRepository = sessionRepository;
    }

    @Transactional(readOnly = true)
    public ProgressResponse getProgress(UUID userId, String timeRange) {
        OffsetDateTime since = calculateSince(timeRange);
        List<WorkoutSessionEntity> sessions = sessionRepository.findCompletedSince(userId, since);

        StatsDto stats = calculateStats(userId, sessions);
        List<QualityTrendPoint> qualityTrend = calculateQualityTrend(sessions, timeRange);
        List<DailyRepsPoint> dailyReps = calculateDailyReps(sessions, timeRange);
        List<ExerciseDistribution> distribution = calculateExerciseDistribution(sessions);
        List<RecentSession> recent = getRecentSessions(sessions);

        return new ProgressResponse(stats, qualityTrend, dailyReps, distribution, recent);
    }

    @Transactional(readOnly = true)
    public StatsDto getStats(UUID userId) {
        List<WorkoutSessionEntity> allSessions = sessionRepository.findCompletedByUserId(userId);
        return calculateStats(userId, allSessions);
    }

    private OffsetDateTime calculateSince(String timeRange) {
        return switch (timeRange) {
            case "month" -> OffsetDateTime.now().minusMonths(1);
            case "year" -> OffsetDateTime.now().minusYears(1);
            default -> OffsetDateTime.now().minusWeeks(1);
        };
    }

    private StatsDto calculateStats(UUID userId, List<WorkoutSessionEntity> sessions) {
        long totalWorkouts = sessions.size();

        long totalReps = sessions.stream()
            .flatMap(s -> s.getCompletedSets().stream())
            .mapToLong(CompletedSetEntity::getRepsCompleted)
            .sum();

        double avgQuality = sessions.stream()
            .flatMap(s -> s.getCompletedSets().stream())
            .filter(cs -> cs.getQualityScore() != null)
            .mapToInt(CompletedSetEntity::getQualityScore)
            .average()
            .orElse(0);

        int streak = calculateStreak(sessions);

        return new StatsDto(totalWorkouts, totalReps, avgQuality, streak);
    }

    private int calculateStreak(List<WorkoutSessionEntity> sessions) {
        if (sessions.isEmpty()) return 0;

        Set<LocalDate> workoutDates = sessions.stream()
            .filter(s -> s.getCompletedAt() != null)
            .map(s -> s.getCompletedAt().toLocalDate())
            .collect(Collectors.toSet());

        int streak = 0;
        LocalDate date = LocalDate.now();

        // Check if worked out today or yesterday
        if (!workoutDates.contains(date)) {
            date = date.minusDays(1);
            if (!workoutDates.contains(date)) {
                return 0;
            }
        }

        // Count consecutive days
        while (workoutDates.contains(date)) {
            streak++;
            date = date.minusDays(1);
        }

        return streak;
    }

    private List<QualityTrendPoint> calculateQualityTrend(List<WorkoutSessionEntity> sessions, String timeRange) {
        if ("year".equals(timeRange)) {
            DateTimeFormatter monthFormatter = DateTimeFormatter.ofPattern("MMM yyyy");
            Map<YearMonth, List<Integer>> qualityByMonth = new LinkedHashMap<>();

            for (int i = 11; i >= 0; i--) {
                YearMonth month = YearMonth.now().minusMonths(i);
                qualityByMonth.put(month, new ArrayList<>());
            }

            for (WorkoutSessionEntity session : sessions) {
                if (session.getCompletedAt() == null) continue;

                YearMonth month = YearMonth.from(session.getCompletedAt());
                for (CompletedSetEntity set : session.getCompletedSets()) {
                    if (set.getQualityScore() != null) {
                        qualityByMonth.computeIfAbsent(month, k -> new ArrayList<>())
                            .add(set.getQualityScore());
                    }
                }
            }

            return qualityByMonth.entrySet().stream()
                .map(e -> new QualityTrendPoint(
                    e.getKey().format(monthFormatter),
                    e.getValue().stream().mapToInt(Integer::intValue).average().orElse(0)
                ))
                .toList();
        }

        int dayCount = "month".equals(timeRange) ? 30 : 7;
        DateTimeFormatter dayFormatter = DateTimeFormatter.ofPattern("MMM d");
        Map<LocalDate, List<Integer>> qualityByDate = new LinkedHashMap<>();

        for (int i = dayCount - 1; i >= 0; i--) {
            qualityByDate.put(LocalDate.now().minusDays(i), new ArrayList<>());
        }

        for (WorkoutSessionEntity session : sessions) {
            if (session.getCompletedAt() == null) continue;

            LocalDate day = session.getCompletedAt().toLocalDate();
            for (CompletedSetEntity set : session.getCompletedSets()) {
                if (set.getQualityScore() != null) {
                    qualityByDate.computeIfAbsent(day, k -> new ArrayList<>())
                        .add(set.getQualityScore());
                }
            }
        }

        return qualityByDate.entrySet().stream()
            .map(e -> new QualityTrendPoint(
                e.getKey().format(dayFormatter),
                e.getValue().stream().mapToInt(Integer::intValue).average().orElse(0)
            ))
            .toList();
    }

    private List<DailyRepsPoint> calculateDailyReps(List<WorkoutSessionEntity> sessions, String timeRange) {
        if ("year".equals(timeRange)) {
            DateTimeFormatter monthFormatter = DateTimeFormatter.ofPattern("MMM yyyy");
            Map<YearMonth, Integer> repsByMonth = new LinkedHashMap<>();

            for (int i = 11; i >= 0; i--) {
                repsByMonth.put(YearMonth.now().minusMonths(i), 0);
            }

            for (WorkoutSessionEntity session : sessions) {
                if (session.getCompletedAt() == null) continue;

                YearMonth month = YearMonth.from(session.getCompletedAt());
                int reps = session.getCompletedSets().stream()
                    .mapToInt(CompletedSetEntity::getRepsCompleted)
                    .sum();

                repsByMonth.merge(month, reps, Integer::sum);
            }

            return repsByMonth.entrySet().stream()
                .map(e -> new DailyRepsPoint(e.getKey().format(monthFormatter), e.getValue()))
                .toList();
        }

        int dayCount = "month".equals(timeRange) ? 30 : 7;
        DateTimeFormatter dayFormatter = DateTimeFormatter.ofPattern("MMM d");
        Map<LocalDate, Integer> repsByDate = new LinkedHashMap<>();

        for (int i = dayCount - 1; i >= 0; i--) {
            repsByDate.put(LocalDate.now().minusDays(i), 0);
        }

        for (WorkoutSessionEntity session : sessions) {
            if (session.getCompletedAt() == null) continue;

            LocalDate day = session.getCompletedAt().toLocalDate();
            int reps = session.getCompletedSets().stream()
                .mapToInt(CompletedSetEntity::getRepsCompleted)
                .sum();

            repsByDate.merge(day, reps, Integer::sum);
        }

        return repsByDate.entrySet().stream()
            .map(e -> new DailyRepsPoint(e.getKey().format(dayFormatter), e.getValue()))
            .toList();
    }

    private List<ExerciseDistribution> calculateExerciseDistribution(List<WorkoutSessionEntity> sessions) {
        Map<String, Integer> countByExercise = new HashMap<>();

        for (WorkoutSessionEntity session : sessions) {
            for (CompletedSetEntity set : session.getCompletedSets()) {
                String type = set.getExercise().getExerciseType();
                countByExercise.merge(type, 1, Integer::sum);
            }
        }

        int total = countByExercise.values().stream().mapToInt(Integer::intValue).sum();
        if (total == 0) return List.of();

        return countByExercise.entrySet().stream()
            .map(e -> new ExerciseDistribution(
                e.getKey(),
                (e.getValue() * 100.0) / total,
                e.getValue()
            ))
            .sorted((a, b) -> Double.compare(b.percentage(), a.percentage()))
            .toList();
    }

    private List<RecentSession> getRecentSessions(List<WorkoutSessionEntity> sessions) {
        return sessions.stream()
            .limit(5)
            .map(s -> {
                // Get primary exercise type (first one)
                String exerciseType = s.getCompletedSets().isEmpty()
                    ? "Unknown"
                    : s.getCompletedSets().get(0).getExercise().getExerciseType();

                int totalReps = s.getCompletedSets().stream()
                    .mapToInt(CompletedSetEntity::getRepsCompleted)
                    .sum();

                double avgQuality = s.getCompletedSets().stream()
                    .filter(cs -> cs.getQualityScore() != null)
                    .mapToInt(CompletedSetEntity::getQualityScore)
                    .average()
                    .orElse(0);

                String date = formatRelativeDate(s.getCompletedAt());

                return new RecentSession(
                    s.getId().toString(),
                    exerciseType,
                    date,
                    totalReps,
                    avgQuality
                );
            })
            .toList();
    }

    private String formatRelativeDate(OffsetDateTime dateTime) {
        if (dateTime == null) return "Unknown";

        LocalDate date = dateTime.toLocalDate();
        LocalDate today = LocalDate.now();

        if (date.equals(today)) return "Today";
        if (date.equals(today.minusDays(1))) return "Yesterday";
        if (date.isAfter(today.minusDays(7))) {
            long days = today.toEpochDay() - date.toEpochDay();
            return days + " days ago";
        }

        return date.format(DateTimeFormatter.ofPattern("MMM d"));
    }
}
