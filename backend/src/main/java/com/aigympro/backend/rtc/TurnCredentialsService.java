package com.aigympro.backend.rtc;

import com.aigympro.backend.rtc.dto.IceServerResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

@Service
public class TurnCredentialsService {

    private final String turnHost;
    private final int turnPort;
    private final String turnSecret;
    private final String turnRealm;
    private final long ttlSeconds;

    public TurnCredentialsService(
        @Value("${app.rtc.turn.host:}") String turnHost,
        @Value("${app.rtc.turn.port:3478}") int turnPort,
        @Value("${app.rtc.turn.secret:}") String turnSecret,
        @Value("${app.rtc.turn.realm:aigympro}") String turnRealm,
        @Value("${app.rtc.turn.ttl-seconds:3600}") long ttlSeconds
    ) {
        this.turnHost = turnHost;
        this.turnPort = turnPort;
        this.turnSecret = turnSecret;
        this.turnRealm = turnRealm;
        this.ttlSeconds = ttlSeconds;
    }

    public IceServerResponse buildIceServers(UUID userId) {
        if (turnHost == null || turnHost.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED, "error.turn_not_configured");
        }
        if (turnSecret == null || turnSecret.isBlank() || "CHANGE_ME_TURN_SECRET".equalsIgnoreCase(turnSecret.trim())) {
            throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED, "error.turn_secret_not_configured");
        }

        long expiresAt = Instant.now().getEpochSecond() + Math.max(60, ttlSeconds);
        String username = expiresAt + ":" + userId;
        String credential = turnRestCredential(username, turnSecret);

        List<String> urls = List.of(
            "stun:" + turnHost + ":" + turnPort,
            "turn:" + turnHost + ":" + turnPort + "?transport=udp",
            "turn:" + turnHost + ":" + turnPort + "?transport=tcp"
        );

        return new IceServerResponse(List.of(new IceServerResponse.IceServer(urls, username, credential)));
    }

    public String realm() {
        return turnRealm;
    }

    private static String turnRestCredential(String username, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
            byte[] hmac = mac.doFinal(username.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hmac);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
