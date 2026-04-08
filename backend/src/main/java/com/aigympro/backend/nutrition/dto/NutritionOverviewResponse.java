package com.aigympro.backend.nutrition.dto;

import java.util.List;

public record NutritionOverviewResponse(
    NutritionPlanResponse currentPlan,
    List<NutritionPlanResponse> history,
    List<NutritionDiarySummaryResponse> diary
) {}
