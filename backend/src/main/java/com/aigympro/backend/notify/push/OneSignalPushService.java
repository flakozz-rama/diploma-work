package com.aigympro.backend.notify.push;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@Service
public class OneSignalPushService {

    private final RestTemplate restTemplate = new RestTemplate();

    private final boolean enabled;
    private final String baseUrl;
    private final String appId;
    private final String restApiKey;

    public OneSignalPushService(
        @Value("${app.onesignal.enabled:false}") boolean enabled,
        @Value("${app.onesignal.base-url:https://onesignal.com}") String baseUrl,
        @Value("${app.onesignal.app-id:}") String appId,
        @Value("${app.onesignal.rest-api-key:}") String restApiKey
    ) {
        this.enabled = enabled;
        this.baseUrl = baseUrl;
        this.appId = appId;
        this.restApiKey = restApiKey;
    }

    public boolean isEnabled() {
        return enabled && appId != null && !appId.isBlank() && restApiKey != null && !restApiKey.isBlank();
    }

    public void sendToExternalIds(List<String> externalUserIds, String title, String body, Map<String, Object> data) {
        if (!isEnabled()) return;
        if (externalUserIds == null || externalUserIds.isEmpty()) return;

        String url = baseUrl.replaceAll("/+$", "") + "/api/v1/notifications";

        Map<String, Object> payload = Map.of(
            "app_id", appId,
            "include_aliases", Map.of("external_id", externalUserIds),
            "target_channel", "push",
            "headings", Map.of("en", title),
            "contents", Map.of("en", body),
            "data", data == null ? Map.of() : data
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        headers.set("Authorization", "Basic " + restApiKey);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(payload, headers);
        restTemplate.exchange(url, HttpMethod.POST, entity, String.class);
    }
}
