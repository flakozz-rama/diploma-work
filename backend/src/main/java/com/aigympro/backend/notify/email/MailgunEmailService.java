package com.aigympro.backend.notify.email;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

@Service
public class MailgunEmailService {

    private final RestTemplate restTemplate = new RestTemplate();

    private final boolean enabled;
    private final String baseUrl;
    private final String apiKey;
    private final String domain;
    private final String from;

    public MailgunEmailService(
        @Value("${app.mailgun.enabled:false}") boolean enabled,
        @Value("${app.mailgun.base-url:https://api.mailgun.net}") String baseUrl,
        @Value("${app.mailgun.api-key:}") String apiKey,
        @Value("${app.mailgun.domain:}") String domain,
        @Value("${app.mailgun.from:}") String from
    ) {
        this.enabled = enabled;
        this.baseUrl = baseUrl;
        this.apiKey = apiKey;
        this.domain = domain;
        this.from = from;
    }

    public boolean isEnabled() {
        return enabled && apiKey != null && !apiKey.isBlank() && domain != null && !domain.isBlank() && from != null && !from.isBlank();
    }

    public void send(EmailMessage msg) {
        if (!isEnabled()) return;

        String url = baseUrl.replaceAll("/+$", "") + "/v3/" + domain + "/messages";

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("from", from);
        form.add("to", msg.to());
        form.add("subject", msg.subject());
        if (msg.text() != null && !msg.text().isBlank()) {
            form.add("text", msg.text());
        }
        if (msg.html() != null && !msg.html().isBlank()) {
            form.add("html", msg.html());
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
        headers.setAccept(java.util.List.of(MediaType.APPLICATION_JSON));
        headers.set("Authorization", "Basic " + basicAuth("api", apiKey));

        HttpEntity<MultiValueMap<String, String>> entity = new HttpEntity<>(form, headers);
        restTemplate.exchange(url, HttpMethod.POST, entity, String.class);
    }

    private static String basicAuth(String username, String password) {
        String value = username + ":" + password;
        return Base64.getEncoder().encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }
}

