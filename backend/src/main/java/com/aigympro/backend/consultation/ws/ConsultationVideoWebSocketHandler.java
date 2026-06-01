package com.aigympro.backend.consultation.ws;

import com.aigympro.backend.consultation.ConsultationService;
import com.aigympro.backend.i18n.LocaleSupport;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.MessageSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * WebRTC signaling channel for 1:1 consultation video calls.
 *
 * Clients exchange "offer"/"answer"/"ice" messages via this WebSocket.
 * Media flows peer-to-peer (WebRTC), server only forwards signaling.
 */
@Component
public class ConsultationVideoWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(ConsultationVideoWebSocketHandler.class);

    private final ObjectMapper objectMapper;
    private final ConsultationService consultationService;
    private final MessageSource messages;

    // consultationId -> sessions
    private final Map<UUID, CopyOnWriteArrayList<WebSocketSession>> rooms = new ConcurrentHashMap<>();

    public ConsultationVideoWebSocketHandler(ObjectMapper objectMapper, ConsultationService consultationService, MessageSource messages) {
        this.objectMapper = objectMapper;
        this.consultationService = consultationService;
        this.messages = messages;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        UUID consultationId = extractConsultationId(session);
        UUID userId = (UUID) session.getAttributes().get("userId");
        @SuppressWarnings("unchecked")
        List<String> roles = (List<String>) session.getAttributes().getOrDefault("roles", List.of());

        // Validate access (reuses existing authorization logic).
        consultationService.getMessages(userId, roles, consultationId);

        CopyOnWriteArrayList<WebSocketSession> list = rooms.computeIfAbsent(consultationId, __ -> new CopyOnWriteArrayList<>());
        list.add(session);

        // Snapshot of connected peers (userIds) excluding self.
        var peers = list.stream()
            .map(s -> (UUID) s.getAttributes().get("userId"))
            .filter(Objects::nonNull)
            .distinct()
            .filter(id -> !id.equals(userId))
            .map(UUID::toString)
            .toList();

        // Notify self.
        var joined = objectMapper.createObjectNode();
        joined.put("type", "joined");
        joined.put("consultationId", consultationId.toString());
        joined.put("userId", userId.toString());
        joined.set("peers", objectMapper.valueToTree(peers));
        session.sendMessage(new TextMessage(joined.toString()));

        // Notify others.
        broadcastExcept(
            consultationId,
            session,
            objectMapper.createObjectNode()
                .put("type", "peer_joined")
                .put("userId", userId.toString())
        );
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        UUID consultationId = extractConsultationId(session);
        UUID userId = (UUID) session.getAttributes().get("userId");

        JsonNode node = objectMapper.readTree(message.getPayload());
        String type = node.path("type").asText("");
        String to = node.path("to").asText("");

        if (!List.of("offer", "answer", "ice", "hangup").contains(type)) {
            sendError(session, "UNKNOWN_MESSAGE", "error.ws_unknown_message_type");
            return;
        }

        // Forward signaling to others in the room.
        // If "to" is provided, route to the specific userId (supports multi-party mesh).
        var payload = objectMapper.createObjectNode();
        payload.put("type", type);
        payload.put("from", userId == null ? null : userId.toString());
        payload.put("to", to.isBlank() ? null : to);
        payload.set("data", node.path("data").isMissingNode() ? objectMapper.nullNode() : node.path("data"));

        if (!to.isBlank()) {
            sendToUser(consultationId, to, payload);
        } else {
            broadcastExcept(consultationId, session, payload);
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        try {
            UUID consultationId = extractConsultationId(session);
            UUID userId = (UUID) session.getAttributes().get("userId");

            CopyOnWriteArrayList<WebSocketSession> list = rooms.get(consultationId);
            if (list != null) {
                list.remove(session);
                if (list.isEmpty()) {
                    rooms.remove(consultationId);
                }
            }

            if (userId != null) {
                broadcastExcept(
                    consultationId,
                    null,
                    objectMapper.createObjectNode()
                        .put("type", "peer_left")
                        .put("userId", userId.toString())
                );
            }
        } catch (Exception e) {
            log.debug("Video WS close cleanup failed: {}", e.getMessage());
        }
    }

    private void broadcastExcept(UUID consultationId, WebSocketSession except, JsonNode payload) {
        CopyOnWriteArrayList<WebSocketSession> list = rooms.getOrDefault(consultationId, new CopyOnWriteArrayList<>());
        TextMessage msg = new TextMessage(payload.toString());
        for (WebSocketSession s : list) {
            if (except != null && s.getId().equals(except.getId())) continue;
            try {
                if (s.isOpen()) {
                    s.sendMessage(msg);
                }
            } catch (Exception e) {
                log.debug("Video WS broadcast failed: {}", e.getMessage());
            }
        }
    }

    private void sendError(WebSocketSession session, String code, String message) {
        try {
            String resolved = resolve(session, message);
            var payload = objectMapper.createObjectNode();
            payload.put("type", "error");
            payload.put("code", code);
            payload.put("message", resolved);
            session.sendMessage(new TextMessage(payload.toString()));
        } catch (Exception ignored) {
        }
    }

    private String resolve(WebSocketSession session, String key) {
        if (messages == null || key == null || !key.startsWith("error.")) return key;
        Object localeAttr = session.getAttributes().get("locale");
        var locale = LocaleSupport.normalize(localeAttr instanceof String s ? java.util.Locale.forLanguageTag(s) : java.util.Locale.forLanguageTag("ru"));
        return messages.getMessage(key, null, key, locale);
    }

    private void sendToUser(UUID consultationId, String toUserId, JsonNode payload) {
        CopyOnWriteArrayList<WebSocketSession> list = rooms.getOrDefault(consultationId, new CopyOnWriteArrayList<>());
        TextMessage msg = new TextMessage(payload.toString());
        for (WebSocketSession s : list) {
            try {
                UUID userId = (UUID) s.getAttributes().get("userId");
                if (userId == null) continue;
                if (!userId.toString().equals(toUserId)) continue;
                if (s.isOpen()) {
                    s.sendMessage(msg);
                }
            } catch (Exception e) {
                log.debug("Video WS sendToUser failed: {}", e.getMessage());
            }
        }
    }

    private UUID extractConsultationId(WebSocketSession session) {
        String path = session.getUri() == null ? "" : session.getUri().getPath();
        // expected: /ws/video/{uuid}
        String[] parts = path.split("/");
        String id = parts[parts.length - 1];
        return UUID.fromString(id);
    }
}
