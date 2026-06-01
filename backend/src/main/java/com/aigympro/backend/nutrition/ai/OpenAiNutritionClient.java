package com.aigympro.backend.nutrition.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;

@Component
public class OpenAiNutritionClient {

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String apiKey;
    private final String baseUrl;
    private final String model;
    private final double temperature;
    private final int maxCompletionTokens;
    private final BigDecimal inputCostPer1k;
    private final BigDecimal outputCostPer1k;

    public OpenAiNutritionClient(
        ObjectMapper objectMapper,
        @Value("${app.openai.api-key:}") String apiKey,
        @Value("${app.openai.base-url:https://api.openai.com/v1}") String baseUrl,
        @Value("${app.openai.model:gpt-4.1-mini}") String model,
        @Value("${app.openai.temperature:0.7}") double temperature,
        @Value("${app.openai.max-completion-tokens:700}") int maxCompletionTokens,
        @Value("${app.openai.input-cost-per-1k:0.0004}") BigDecimal inputCostPer1k,
        @Value("${app.openai.output-cost-per-1k:0.0016}") BigDecimal outputCostPer1k
    ) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();
        this.apiKey = apiKey;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.model = model;
        this.temperature = temperature;
        this.maxCompletionTokens = maxCompletionTokens;
        this.inputCostPer1k = inputCostPer1k;
        this.outputCostPer1k = outputCostPer1k;
    }

    public NutritionAiCompletion complete(String developerPrompt, List<ChatMessage> messages) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "error.openai_api_key_not_configured");
        }

        try {
            JsonNode requestBody = buildRequestBody(developerPrompt, messages);
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/chat/completions"))
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(60))
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(requestBody)))
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "OpenAI request failed: " + response.body()
                );
            }

            JsonNode json = objectMapper.readTree(response.body());
            JsonNode choice = json.path("choices").path(0);
            String content = extractContent(choice.path("message").path("content"));
            JsonNode usage = json.path("usage");
            int promptTokens = usage.path("prompt_tokens").asInt(0);
            int completionTokens = usage.path("completion_tokens").asInt(0);
            int totalTokens = usage.path("total_tokens").asInt(promptTokens + completionTokens);

            BigDecimal estimatedCost = inputCostPer1k
                .multiply(BigDecimal.valueOf(promptTokens))
                .divide(BigDecimal.valueOf(1000), 6, RoundingMode.HALF_UP)
                .add(
                    outputCostPer1k
                        .multiply(BigDecimal.valueOf(completionTokens))
                        .divide(BigDecimal.valueOf(1000), 6, RoundingMode.HALF_UP)
                );

            return new NutritionAiCompletion(
                content,
                json.path("model").asText(model),
                promptTokens,
                completionTokens,
                totalTokens,
                estimatedCost
            );
        } catch (IOException | InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "error.failed_to_call_openai", e);
        }
    }

    private JsonNode buildRequestBody(String developerPrompt, List<ChatMessage> messages) {
        var root = objectMapper.createObjectNode();
        root.put("model", model);
        root.put("temperature", temperature);
        root.put("max_completion_tokens", maxCompletionTokens);
        var items = root.putArray("messages");
        var dev = items.addObject();
        dev.put("role", "developer");
        dev.put("content", developerPrompt);
        for (ChatMessage message : messages) {
            var item = items.addObject();
            item.put("role", message.role());
            item.put("content", message.content());
        }
        return root;
    }

    private String extractContent(JsonNode contentNode) {
        if (contentNode.isTextual()) {
            return contentNode.asText();
        }
        if (contentNode.isArray()) {
            StringBuilder builder = new StringBuilder();
            for (JsonNode node : contentNode) {
                if (node.hasNonNull("text")) {
                    if (builder.length() > 0) builder.append("\n");
                    builder.append(node.get("text").asText());
                }
            }
            return builder.toString();
        }
        return "";
    }

    public record ChatMessage(String role, String content) {}

    public record NutritionAiCompletion(
        String content,
        String model,
        int promptTokens,
        int completionTokens,
        int totalTokens,
        BigDecimal estimatedCostUsd
    ) {}
}
