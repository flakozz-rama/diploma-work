package com.aigympro.backend.nutrition.ai;

import com.aigympro.backend.auth.AuthUtils;
import com.aigympro.backend.nutrition.ai.dto.NutritionAiChatRequest;
import com.aigympro.backend.nutrition.ai.dto.NutritionAiSessionDetailResponse;
import com.aigympro.backend.nutrition.ai.dto.NutritionAiSessionSummaryResponse;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/nutrition/ai")
public class NutritionAiController {

    private final NutritionAiService nutritionAiService;

    public NutritionAiController(NutritionAiService nutritionAiService) {
        this.nutritionAiService = nutritionAiService;
    }

    @GetMapping("/sessions")
    public List<NutritionAiSessionSummaryResponse> getSessions(Authentication auth) {
        return nutritionAiService.listSessions(AuthUtils.extractUserId(auth));
    }

    @GetMapping("/sessions/{id}")
    public NutritionAiSessionDetailResponse getSession(Authentication auth, @PathVariable UUID id) {
        return nutritionAiService.getSession(AuthUtils.extractUserId(auth), id);
    }

    @PostMapping("/chat")
    public NutritionAiSessionDetailResponse chat(
        Authentication auth,
        @Valid @RequestBody NutritionAiChatRequest request
    ) {
        return nutritionAiService.chat(AuthUtils.extractUserId(auth), request);
    }
}
