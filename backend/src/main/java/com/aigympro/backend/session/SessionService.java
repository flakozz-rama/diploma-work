package com.aigympro.backend.session;

import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.i18n.LocalizedResponseStatusException;
import com.aigympro.backend.session.dto.*;
import com.aigympro.backend.workout.WorkoutExerciseEntity;
import com.aigympro.backend.workout.WorkoutPlanEntity;
import com.aigympro.backend.workout.WorkoutPlanRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class SessionService {

    private final WorkoutSessionRepository sessionRepository;
    private final WorkoutPlanRepository workoutPlanRepository;
    private final UserRepository userRepository;
    private final ExerciseAnalysisRepository exerciseAnalysisRepository;
    private final ExerciseRecommendationRepository exerciseRecommendationRepository;
    private final ObjectMapper objectMapper;

    public SessionService(
        WorkoutSessionRepository sessionRepository,
        WorkoutPlanRepository workoutPlanRepository,
        UserRepository userRepository,
        ExerciseAnalysisRepository exerciseAnalysisRepository,
        ExerciseRecommendationRepository exerciseRecommendationRepository,
        ObjectMapper objectMapper
    ) {
        this.sessionRepository = sessionRepository;
        this.workoutPlanRepository = workoutPlanRepository;
        this.userRepository = userRepository;
        this.exerciseAnalysisRepository = exerciseAnalysisRepository;
        this.exerciseRecommendationRepository = exerciseRecommendationRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public SessionResponse startSession(UUID userId, StartSessionRequest request) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        WorkoutPlanEntity plan = workoutPlanRepository.findById(request.workoutPlanId())
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.workout_plan_not_found"));

        WorkoutSessionEntity session = new WorkoutSessionEntity();
        session.setUser(user);
        session.setWorkoutPlan(plan);
        session.setStatus("in_progress");

        session = sessionRepository.save(session);
        return toResponse(session);
    }

    @Transactional(readOnly = true)
    public SessionResponse getSession(UUID sessionId, UUID userId) {
        WorkoutSessionEntity session = sessionRepository.findByIdWithDetails(sessionId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.session_not_found"));

        if (!session.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.session_not_yours");
        }

        return toResponse(session);
    }

    @Transactional
    public SessionResponse completeSet(UUID sessionId, UUID userId, CompleteSetRequest request) {
        WorkoutSessionEntity session = sessionRepository.findByIdWithDetails(sessionId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.session_not_found"));

        if (!session.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.session_not_yours");
        }

        if (!"in_progress".equals(session.getStatus())) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.session_not_in_progress");
        }

        // Find the exercise in the workout plan
        WorkoutExerciseEntity exercise = session.getWorkoutPlan().getExercises().stream()
            .filter(e -> e.getId().equals(request.exerciseId()))
            .findFirst()
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.exercise_not_found_in_workout"));

        CompletedSetEntity completedSet = session.getCompletedSets().stream()
            .filter(s -> s.getExercise().getId().equals(exercise.getId()))
            .filter(s -> s.getSetNumber() == request.setNumber())
            .findFirst()
            .orElse(null);

        if (completedSet == null) {
            completedSet = new CompletedSetEntity();
            completedSet.setSession(session);
            completedSet.setExercise(exercise);
            completedSet.setSetNumber(request.setNumber());
            session.getCompletedSets().add(completedSet);
        }

        completedSet.setRepsCompleted(request.reps());
        completedSet.setQualityScore(request.quality());

        session = sessionRepository.save(session);

        return toResponse(session);
    }

    @Transactional
    public SessionSummaryResponse completeSession(UUID sessionId, UUID userId) {
        WorkoutSessionEntity session = sessionRepository.findByIdWithDetails(sessionId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.session_not_found"));

        if (!session.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.session_not_yours");
        }

        session.setStatus("completed");
        session.setCompletedAt(OffsetDateTime.now());
        session = sessionRepository.save(session);

        return toSummary(session);
    }

    @Transactional
    public void cancelSession(UUID sessionId, UUID userId) {
        WorkoutSessionEntity session = sessionRepository.findById(sessionId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.session_not_found"));

        if (!session.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.session_not_yours");
        }

        session.setStatus("cancelled");
        sessionRepository.save(session);
    }

    @Transactional(readOnly = true)
    public List<SessionSummaryResponse> getHistory(UUID userId, int limit, int offset) {
        List<WorkoutSessionEntity> sessions = sessionRepository.findCompletedByUserId(userId);

        return sessions.stream()
            .skip(offset)
            .limit(limit)
            .map(this::toSummary)
            .toList();
    }

    @Transactional
    public ExerciseAnalysisResponse submitExerciseAnalysis(UUID sessionId, UUID userId, ExerciseAnalysisRequest request) {
        WorkoutSessionEntity session = sessionRepository.findById(sessionId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.session_not_found"));

        if (!session.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.session_not_yours");
        }

        UserEntity user = session.getUser();

        ExerciseAnalysisEntity entity = new ExerciseAnalysisEntity();
        entity.setUser(user);
        entity.setSession(session);
        entity.setExerciseType(request.exerciseType());
        entity.setTotalReps(request.totalReps());
        entity.setAverageQuality(request.averageQuality());
        entity.setDurationSeconds(request.durationSeconds());
        try {
            entity.setAnalysisDataJson(objectMapper.writeValueAsString(request.analysisData()));
        } catch (Exception e) {
                throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.invalid_analysisdata_json", e);
            }

        entity = exerciseAnalysisRepository.save(entity);

        return new ExerciseAnalysisResponse(
            entity.getId(),
            entity.getExerciseType(),
            entity.getTotalReps(),
            entity.getAverageQuality(),
            entity.getDurationSeconds(),
            entity.getCreatedAt(),
            request.analysisData()
        );
    }

    @Transactional(readOnly = true)
    public List<ExerciseAnalysisResponse> getExerciseAnalyses(UUID sessionId, UUID userId) {
        WorkoutSessionEntity session = sessionRepository.findById(sessionId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.session_not_found"));

        if (!session.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.session_not_yours");
        }

        return exerciseAnalysisRepository.findBySessionId(userId, sessionId).stream()
            .map(entity -> {
                try {
                    return new ExerciseAnalysisResponse(
                        entity.getId(),
                        entity.getExerciseType(),
                        entity.getTotalReps(),
                        entity.getAverageQuality(),
                        entity.getDurationSeconds(),
                        entity.getCreatedAt(),
                        objectMapper.readTree(entity.getAnalysisDataJson() == null ? "{}" : entity.getAnalysisDataJson())
                    );
                } catch (Exception e) {
                    return new ExerciseAnalysisResponse(
                        entity.getId(),
                        entity.getExerciseType(),
                        entity.getTotalReps(),
                        entity.getAverageQuality(),
                        entity.getDurationSeconds(),
                        entity.getCreatedAt(),
                        objectMapper.createObjectNode()
                    );
                }
            })
            .toList();
    }

    @Transactional
    public ExerciseRecommendationResponse applyLatestExerciseRecommendation(UUID sessionId, UUID analysisId, UUID userId) {
        WorkoutSessionEntity session = sessionRepository.findById(sessionId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.session_not_found"));
        if (!session.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.session_not_yours");
        }

        ExerciseAnalysisEntity analysis = exerciseAnalysisRepository.findById(analysisId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.analysis_not_found"));
        if (analysis.getSession() == null || !analysis.getSession().getId().equals(sessionId) || !analysis.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.analysis_not_belong_to_session");
        }

        try {
            var root = objectMapper.readTree(analysis.getAnalysisDataJson() == null ? "{}" : analysis.getAnalysisDataJson());
            var recNode = root.path("recommendations");
            var adjNode = root.path("adjustments");

            String exerciseType = analysis.getExerciseType();
            if (exerciseType == null || exerciseType.isBlank()) {
                throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.exercise_type_required");
            }

            ExerciseRecommendationEntity entity = exerciseRecommendationRepository
                .findByUserIdAndExerciseType(userId, exerciseType)
                .orElseGet(ExerciseRecommendationEntity::new);

            entity.setUser(session.getUser());
            entity.setExerciseType(exerciseType);
            entity.setSourceAnalysis(analysis);
            entity.setRecommendationsJson(objectMapper.writeValueAsString(recNode.isMissingNode() ? objectMapper.createArrayNode() : recNode));
            entity.setAdjustmentsJson(objectMapper.writeValueAsString(adjNode.isMissingNode() ? objectMapper.createArrayNode() : adjNode));

            entity = exerciseRecommendationRepository.save(entity);

            return new ExerciseRecommendationResponse(
                entity.getId(),
                entity.getExerciseType(),
                analysis.getId(),
                objectMapper.readTree(entity.getRecommendationsJson() == null ? "[]" : entity.getRecommendationsJson()),
                objectMapper.readTree(entity.getAdjustmentsJson() == null ? "[]" : entity.getAdjustmentsJson()),
                entity.getUpdatedAt()
            );
        } catch (LocalizedResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.failed_to_apply_recommendation", e);
        }
    }

    @Transactional(readOnly = true)
    public List<ExerciseRecommendationResponse> listExerciseRecommendations(UUID userId) {
        return exerciseRecommendationRepository.findByUserId(userId).stream()
            .map(entity -> {
                try {
                    return new ExerciseRecommendationResponse(
                        entity.getId(),
                        entity.getExerciseType(),
                        entity.getSourceAnalysis() == null ? null : entity.getSourceAnalysis().getId(),
                        objectMapper.readTree(entity.getRecommendationsJson() == null ? "[]" : entity.getRecommendationsJson()),
                        objectMapper.readTree(entity.getAdjustmentsJson() == null ? "[]" : entity.getAdjustmentsJson()),
                        entity.getUpdatedAt()
                    );
                } catch (Exception e) {
                    ArrayNode empty = objectMapper.createArrayNode();
                    return new ExerciseRecommendationResponse(
                        entity.getId(),
                        entity.getExerciseType(),
                        entity.getSourceAnalysis() == null ? null : entity.getSourceAnalysis().getId(),
                        empty,
                        empty,
                        entity.getUpdatedAt()
                    );
                }
            })
            .toList();
    }

    private SessionResponse toResponse(WorkoutSessionEntity session) {
        List<SessionResponse.CompletedSetDto> sets = session.getCompletedSets().stream()
            .map(s -> new SessionResponse.CompletedSetDto(
                s.getExercise().getId(),
                s.getExercise().getExerciseType(),
                s.getSetNumber(),
                s.getRepsCompleted(),
                s.getQualityScore(),
                s.getCompletedAt()
            ))
            .toList();

        return new SessionResponse(
            session.getId(),
            session.getWorkoutPlan().getId(),
            session.getWorkoutPlan().getName(),
            session.getStatus(),
            session.getStartedAt(),
            session.getCompletedAt(),
            sets
        );
    }

    private SessionSummaryResponse toSummary(WorkoutSessionEntity session) {
        int totalSets = session.getWorkoutPlan().getExercises().stream()
            .mapToInt(WorkoutExerciseEntity::getSets)
            .sum();

        int completedSets = session.getCompletedSets().size();

        int totalReps = session.getCompletedSets().stream()
            .mapToInt(CompletedSetEntity::getRepsCompleted)
            .sum();

        double avgQuality = session.getCompletedSets().stream()
            .filter(s -> s.getQualityScore() != null)
            .mapToInt(CompletedSetEntity::getQualityScore)
            .average()
            .orElse(0);

        long durationMinutes = 0;
        if (session.getCompletedAt() != null) {
            durationMinutes = Duration.between(session.getStartedAt(), session.getCompletedAt()).toMinutes();
        }

        return new SessionSummaryResponse(
            session.getId(),
            session.getWorkoutPlan().getName(),
            totalSets,
            completedSets,
            totalReps,
            avgQuality,
            durationMinutes,
            session.getCompletedAt()
        );
    }
}
