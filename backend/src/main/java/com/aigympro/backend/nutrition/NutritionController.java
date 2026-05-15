package com.aigympro.backend.nutrition;

import com.aigympro.backend.auth.AuthUtils;
import com.aigympro.backend.nutrition.dto.CalculateNutritionPlanRequest;
import com.aigympro.backend.nutrition.dto.NutritionDiaryEntryCreateRequest;
import com.aigympro.backend.nutrition.dto.NutritionDiaryEntryResponse;
import com.aigympro.backend.nutrition.dto.NutritionMealPlanGenerateRequest;
import com.aigympro.backend.nutrition.dto.NutritionMealPlanGenerateResponse;
import com.aigympro.backend.nutrition.dto.NutritionOverviewResponse;
import com.aigympro.backend.nutrition.dto.NutritionPlanResponse;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/nutrition")
public class NutritionController {

    private final NutritionService nutritionService;

    public NutritionController(NutritionService nutritionService) {
        this.nutritionService = nutritionService;
    }

    @GetMapping("/plans/me")
    public NutritionOverviewResponse getMyPlans(Authentication auth) {
        return nutritionService.getOverview(AuthUtils.extractUserId(auth));
    }

    @PostMapping("/plans/calculate")
    public NutritionPlanResponse calculatePlan(
        Authentication auth,
        @Valid @RequestBody CalculateNutritionPlanRequest request
    ) {
        return nutritionService.calculateAndSave(AuthUtils.extractUserId(auth), request);
    }

    @PostMapping("/diary")
    public NutritionDiaryEntryResponse addDiaryEntry(
        Authentication auth,
        @Valid @RequestBody NutritionDiaryEntryCreateRequest request
    ) {
        return nutritionService.addDiaryEntry(AuthUtils.extractUserId(auth), request);
    }

    @PostMapping("/meal-plans/generate")
    public NutritionMealPlanGenerateResponse generateMealPlan(
        Authentication auth,
        @Valid @RequestBody NutritionMealPlanGenerateRequest request
    ) {
        return nutritionService.generateMealPlan(AuthUtils.extractUserId(auth), request);
    }
}
