package com.aigympro.backend.consultation.ws;

import com.aigympro.backend.consultation.ConsultationService;
import com.aigympro.backend.consultation.dto.ConsultationMessageCreateRequest;
import com.aigympro.backend.consultation.dto.ConsultationMessageResponse;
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
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Component
public class ConsultationChatWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(ConsultationChatWebSocketHandler.class);

    private final ObjectMapper objectMapper;
    private final ConsultationService consultationService;
    private final MessageSource messages;

    // consultationId -> sessions
    private final Map<UUID, CopyOnWriteArrayList<WebSocketSession>> rooms = new ConcurrentHashMap<>();

    public ConsultationChatWebSocketHandler(ObjectMapper objectMapper, ConsultationService consultationService, MessageSource messages) {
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

        // Validate access by calling existing service method.
        consultationService.getMessages(userId, roles, consultationId);

        rooms.computeIfAbsent(consultationId, __ -> new CopyOnWriteArrayList<>()).add(session);

        // Send initial history (small + safe for MVP).
        List<ConsultationMessageResponse> history = consultationService.getMessages(userId, roles, consultationId);
        var payload = objectMapper.createObjectNode();
        payload.put("type", "history");
        payload.set("messages", objectMapper.valueToTree(history));
        session.sendMessage(new TextMessage(payload.toString()));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        UUID consultationId = extractConsultationId(session);
        UUID userId = (UUID) session.getAttributes().get("userId");
        @SuppressWarnings("unchecked")
        List<String> roles = (List<String>) session.getAttributes().getOrDefault("roles", List.of());

        JsonNode node = objectMapper.readTree(message.getPayload());
        String type = node.path("type").asText("");
        if (!"message".equals(type)) {
            sendError(session, "UNKNOWN_MESSAGE", "error.ws_unknown_message_type");
            return;
        }

        String text = node.path("messageText").isMissingNode() ? null : node.path("messageText").asText(null);
        String attachmentUrl = node.path("attachmentUrl").isMissingNode() ? null : node.path("attachmentUrl").asText(null);
        String attachmentKey = node.path("attachmentKey").isMissingNode() ? null : node.path("attachmentKey").asText(null);

        ConsultationMessageResponse created = consultationService.createMessage(
            userId,
            roles,
            consultationId,
            new ConsultationMessageCreateRequest(text, attachmentUrl, attachmentKey)
        );

        broadcast(consultationId, objectMapper.createObjectNode()
            .put("type", "message")
            .set("message", objectMapper.valueToTree(created))
        );
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        try {
            UUID consultationId = extractConsultationId(session);
            CopyOnWriteArrayList<WebSocketSession> list = rooms.get(consultationId);
            if (list != null) {
                list.remove(session);
                if (list.isEmpty()) {
                    rooms.remove(consultationId);
                }
            }
        } catch (Exception e) {
            log.debug("WS close cleanup failed: {}", e.getMessage());
        }
    }

    private void broadcast(UUID consultationId, JsonNode payload) {
        CopyOnWriteArrayList<WebSocketSession> list = rooms.getOrDefault(consultationId, new CopyOnWriteArrayList<>());
        TextMessage msg = new TextMessage(payload.toString());
        for (WebSocketSession s : list) {
            try {
                if (s.isOpen()) {
                    s.sendMessage(msg);
                }
            } catch (Exception e) {
                log.debug("WS broadcast failed: {}", e.getMessage());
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

    private UUID extractConsultationId(WebSocketSession session) {
        String path = session.getUri() == null ? "" : session.getUri().getPath();
        // expected: /ws/consultations/{uuid}
        String[] parts = path.split("/");
        String id = parts[parts.length - 1];
        return UUID.fromString(id);
    }
}
