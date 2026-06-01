package com.aigympro.backend.nutrition.ai;

import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.nutrition.NutritionDiaryEntryEntity;
import com.aigympro.backend.nutrition.NutritionDiaryEntryRepository;
import com.aigympro.backend.nutrition.NutritionPlanEntity;
import com.aigympro.backend.nutrition.NutritionPlanRepository;
import com.aigympro.backend.nutrition.ai.dto.NutritionAiChatRequest;
import com.aigympro.backend.nutrition.ai.dto.NutritionAiMessageResponse;
import com.aigympro.backend.nutrition.ai.dto.NutritionAiSessionDetailResponse;
import com.aigympro.backend.nutrition.ai.dto.NutritionAiSessionSummaryResponse;
import com.aigympro.backend.profile.ProfileEntity;
import com.aigympro.backend.profile.ProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class NutritionAiService {

    private final AiNutritionSessionRepository sessionRepository;
    private final AiNutritionMessageRepository messageRepository;
    private final AiNutritionUsageRepository usageRepository;
    private final NutritionPlanRepository nutritionPlanRepository;
    private final NutritionDiaryEntryRepository nutritionDiaryEntryRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final OpenAiNutritionClient openAiNutritionClient;

    public NutritionAiService(
        AiNutritionSessionRepository sessionRepository,
        AiNutritionMessageRepository messageRepository,
        AiNutritionUsageRepository usageRepository,
        NutritionPlanRepository nutritionPlanRepository,
        NutritionDiaryEntryRepository nutritionDiaryEntryRepository,
        ProfileRepository profileRepository,
        UserRepository userRepository,
        OpenAiNutritionClient openAiNutritionClient
    ) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.usageRepository = usageRepository;
        this.nutritionPlanRepository = nutritionPlanRepository;
        this.nutritionDiaryEntryRepository = nutritionDiaryEntryRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.openAiNutritionClient = openAiNutritionClient;
    }

    @Transactional(readOnly = true)
    public List<NutritionAiSessionSummaryResponse> listSessions(UUID userId) {
        return sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId).stream()
            .map(this::toSummary)
            .toList();
    }

    @Transactional(readOnly = true)
    public NutritionAiSessionDetailResponse getSession(UUID userId, UUID sessionId) {
        AiNutritionSessionEntity session = requireOwnedSession(userId, sessionId);
        return toDetail(session);
    }

    @Transactional
    public NutritionAiSessionDetailResponse chat(UUID userId, NutritionAiChatRequest request) {
        String action = normalizeAction(request.action());
        String userPrompt = resolveUserPrompt(action, request.message());
        if (userPrompt.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.message_required");
        }

        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        AiNutritionSessionEntity session = request.sessionId() == null
            ? createSession(user, userPrompt, action)
            : requireOwnedSession(userId, request.sessionId());

        AiNutritionMessageEntity userMessage = new AiNutritionMessageEntity();
        userMessage.setSession(session);
        userMessage.setRole("USER");
        userMessage.setMessageType(action);
        userMessage.setContent(userPrompt);
        userMessage.setMetadataJson("{\"action\":\"" + action + "\"}");
        messageRepository.save(userMessage);

        String developerPrompt = buildDeveloperPrompt(userId, action);
        List<OpenAiNutritionClient.ChatMessage> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId()).stream()
            .map(message -> new OpenAiNutritionClient.ChatMessage(
                "ASSISTANT".equalsIgnoreCase(message.getRole()) ? "assistant" : "user",
                message.getContent()
            ))
            .toList();

        OpenAiNutritionClient.NutritionAiCompletion completion = openAiNutritionClient.complete(developerPrompt, messages);

        AiNutritionMessageEntity assistantMessage = new AiNutritionMessageEntity();
        assistantMessage.setSession(session);
        assistantMessage.setRole("ASSISTANT");
        assistantMessage.setMessageType(action);
        assistantMessage.setContent(completion.content());
        assistantMessage.setModel(completion.model());
        assistantMessage.setMetadataJson("{\"action\":\"" + action + "\"}");
        assistantMessage = messageRepository.save(assistantMessage);

        AiNutritionUsageEntity usage = new AiNutritionUsageEntity();
        usage.setSession(session);
        usage.setMessage(assistantMessage);
        usage.setModel(completion.model());
        usage.setPromptTokens(completion.promptTokens());
        usage.setCompletionTokens(completion.completionTokens());
        usage.setTotalTokens(completion.totalTokens());
        usage.setEstimatedCostUsd(completion.estimatedCostUsd());
        usageRepository.save(usage);

        session.setStatus("ACTIVE");
        sessionRepository.save(session);

        return toDetail(session);
    }

    private AiNutritionSessionEntity createSession(UserEntity user, String firstPrompt, String action) {
        AiNutritionSessionEntity session = new AiNutritionSessionEntity();
        session.setUser(user);
        session.setTitle(buildTitle(firstPrompt, action));
        session.setStatus("ACTIVE");
        return sessionRepository.save(session);
    }

    private String buildTitle(String firstPrompt, String action) {
        if (!"CHAT".equals(action)) {
            return switch (action) {
                case "ANALYZE_DIARY" -> "Diary analysis";
                case "GENERATE_PLAN" -> "Plan guidance";
                case "WEEKLY_REVIEW" -> "Weekly review";
                default -> "Nutrition chat";
            };
        }
        String trimmed = firstPrompt.trim();
        return trimmed.length() > 60 ? trimmed.substring(0, 60) + "..." : trimmed;
    }

    private String resolveUserPrompt(String action, String message) {
        String trimmed = message == null ? "" : message.trim();
        return switch (action) {
            case "ANALYZE_DIARY" -> trimmed.isBlank()
                ? "Analyze my recent food diary and tell me what is working, what is off, and what I should change next."
                : trimmed;
            case "GENERATE_PLAN" -> trimmed.isBlank()
                ? "Based on my profile and current nutrition plan, explain how I should structure meals today."
                : trimmed;
            case "WEEKLY_REVIEW" -> trimmed.isBlank()
                ? "Give me a weekly nutrition review based on my recent diary and current plan."
                : trimmed;
            default -> trimmed;
        };
    }

    private String normalizeAction(String action) {
        if (action == null || action.isBlank()) {
            return "CHAT";
        }
        return action.trim().toUpperCase(Locale.ROOT);
    }

    private String buildDeveloperPrompt(UUID userId, String action) {
        ProfileEntity profile = profileRepository.findByUserId(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "error.profile_not_found"));
        NutritionPlanEntity currentPlan = nutritionPlanRepository.findFirstByUserIdAndActiveTrueOrderByCreatedAtDesc(userId).orElse(null);
        List<NutritionDiaryEntryEntity> diaryEntries = nutritionDiaryEntryRepository
            .findByUserIdAndEntryDateBetweenOrderByEntryDateDescCreatedAtDesc(userId, LocalDate.now().minusDays(6), LocalDate.now());

        StringBuilder diarySummary = new StringBuilder();
        if (diaryEntries.isEmpty()) {
            diarySummary.append("No diary entries for the last 7 days.");
        } else {
            var grouped = diaryEntries.stream().collect(java.util.stream.Collectors.groupingBy(
                NutritionDiaryEntryEntity::getEntryDate,
                java.util.LinkedHashMap::new,
                java.util.stream.Collectors.toList()
            ));
            grouped.forEach((date, entries) -> {
                int calories = entries.stream().mapToInt(NutritionDiaryEntryEntity::getCalories).sum();
                int protein = entries.stream().mapToInt(NutritionDiaryEntryEntity::getProtein).sum();
                int carbs = entries.stream().mapToInt(NutritionDiaryEntryEntity::getCarbs).sum();
                int fats = entries.stream().mapToInt(NutritionDiaryEntryEntity::getFats).sum();
                diarySummary.append(date).append(": ")
                    .append(calories).append(" kcal, ")
                    .append(protein).append("P/")
                    .append(carbs).append("C/")
                    .append(fats).append("F. Meals: ");
                diarySummary.append(entries.stream().map(NutritionDiaryEntryEntity::getTitle).distinct().reduce((a, b) -> a + ", " + b).orElse("-"));
                diarySummary.append("\n");
            });
        }

        String planSummary = currentPlan == null
            ? "No active nutrition plan."
            : "Active plan: " + currentPlan.getGoal() + ", " + currentPlan.getCalories() + " kcal, "
                + currentPlan.getProtein() + "P/" + currentPlan.getCarbs() + "C/" + currentPlan.getFats() + "F.";

        return """
You are an AI nutritionist inside a fitness app. Give practical, concise, personalized guidance.
Do not claim to be a doctor. Do not provide dangerous medical or eating-disorder advice.
Prefer behavior changes, meal structure, adherence feedback, and clear next steps.
If the user needs medical attention, say so briefly.

Current action: %s

User profile:
- Gender: %s
- Height: %s cm
- Weight: %s kg
- Fitness level: %s
- Primary goal: %s
- Activity level: %s

%s

Diary summary (last 7 days):
%s

Response style:
- keep it actionable
- use short paragraphs or bullets
- if suggesting changes, explain why
- if the user asks for a plan, give a practical day structure
""".formatted(
            action,
            nullSafe(profile.getGender()),
            nullSafe(profile.getHeightCm()),
            nullSafe(profile.getWeightKg()),
            nullSafe(profile.getFitnessLevel()),
            nullSafe(profile.getPrimaryGoal()),
            nullSafe(profile.getActivityLevel()),
            planSummary,
            diarySummary.toString().trim()
        );
    }

    private NutritionAiSessionSummaryResponse toSummary(AiNutritionSessionEntity session) {
        List<AiNutritionMessageEntity> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());
        List<AiNutritionUsageEntity> usages = usageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());
        String preview = messages.isEmpty() ? null : messages.get(messages.size() - 1).getContent();
        int totalTokens = usages.stream().mapToInt(AiNutritionUsageEntity::getTotalTokens).sum();
        if (preview != null && preview.length() > 120) {
            preview = preview.substring(0, 120) + "...";
        }
        return new NutritionAiSessionSummaryResponse(
            session.getId(),
            session.getTitle(),
            session.getStatus(),
            preview,
            totalTokens,
            session.getCreatedAt(),
            session.getUpdatedAt()
        );
    }

    private NutritionAiSessionDetailResponse toDetail(AiNutritionSessionEntity session) {
        List<AiNutritionMessageEntity> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());
        List<AiNutritionUsageEntity> usages = usageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());

        int totalPrompt = usages.stream().mapToInt(AiNutritionUsageEntity::getPromptTokens).sum();
        int totalCompletion = usages.stream().mapToInt(AiNutritionUsageEntity::getCompletionTokens).sum();
        int total = usages.stream().mapToInt(AiNutritionUsageEntity::getTotalTokens).sum();
        BigDecimal totalCost = usages.stream()
            .map(AiNutritionUsageEntity::getEstimatedCostUsd)
            .filter(java.util.Objects::nonNull)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<NutritionAiMessageResponse> messageResponses = messages.stream()
            .map(message -> {
                AiNutritionUsageEntity usage = usages.stream()
                    .filter(item -> item.getMessage().getId().equals(message.getId()))
                    .findFirst()
                    .orElse(null);
                return new NutritionAiMessageResponse(
                    message.getId(),
                    message.getRole(),
                    message.getMessageType(),
                    message.getContent(),
                    message.getModel(),
                    usage != null ? usage.getPromptTokens() : 0,
                    usage != null ? usage.getCompletionTokens() : 0,
                    usage != null ? usage.getTotalTokens() : 0,
                    usage != null ? usage.getEstimatedCostUsd() : BigDecimal.ZERO,
                    message.getCreatedAt()
                );
            })
            .toList();

        return new NutritionAiSessionDetailResponse(
            session.getId(),
            session.getTitle(),
            session.getStatus(),
            totalPrompt,
            totalCompletion,
            total,
            totalCost,
            session.getCreatedAt(),
            session.getUpdatedAt(),
            messageResponses
        );
    }

    private AiNutritionSessionEntity requireOwnedSession(UUID userId, UUID sessionId) {
        return sessionRepository.findById(sessionId)
            .filter(session -> session.getUser().getId().equals(userId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "error.ai_nutrition_session_not_found"));
    }

    private String nullSafe(Object value) {
        return value == null ? "not set" : value.toString();
    }
}
