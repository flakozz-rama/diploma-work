package com.aigympro.backend.coach.dto;

import com.aigympro.backend.consultation.dto.ConsultationResponse;
import com.aigympro.backend.coach.dto.CoachClientNoteResponse;
import com.aigympro.backend.coach.dto.CoachClientProgramResponse;
import com.aigympro.backend.coach.dto.CoachClientTaskResponse;
import com.aigympro.backend.nutrition.dto.NutritionPlanResponse;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record CoachClientDetailResponse(
    CoachClientSummaryResponse client,
    List<ConsultationResponse> consultations,
    List<ClientWorkoutItem> recentWorkouts,
    List<NutritionPlanResponse> nutritionHistory,
    List<CoachClientProgramResponse> programs,
    List<CoachClientNoteResponse> notes,
    List<CoachClientTaskResponse> tasks
) {
    public record ClientWorkoutItem(
        UUID sessionId,
        String workoutName,
        Integer totalReps,
        Double averageQuality,
        OffsetDateTime completedAt
    ) {}
}
