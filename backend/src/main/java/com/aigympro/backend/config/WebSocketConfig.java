package com.aigympro.backend.config;

import com.aigympro.backend.consultation.ws.ConsultationChatWebSocketHandler;
import com.aigympro.backend.consultation.ws.ConsultationVideoWebSocketHandler;
import com.aigympro.backend.consultation.ws.JwtHandshakeInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final ConsultationChatWebSocketHandler consultationChatWebSocketHandler;
    private final ConsultationVideoWebSocketHandler consultationVideoWebSocketHandler;
    private final JwtHandshakeInterceptor jwtHandshakeInterceptor;

    public WebSocketConfig(
        ConsultationChatWebSocketHandler consultationChatWebSocketHandler,
        ConsultationVideoWebSocketHandler consultationVideoWebSocketHandler,
        JwtHandshakeInterceptor jwtHandshakeInterceptor
    ) {
        this.consultationChatWebSocketHandler = consultationChatWebSocketHandler;
        this.consultationVideoWebSocketHandler = consultationVideoWebSocketHandler;
        this.jwtHandshakeInterceptor = jwtHandshakeInterceptor;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(consultationChatWebSocketHandler, "/ws/consultations/{consultationId}")
            .addInterceptors(jwtHandshakeInterceptor)
            .setAllowedOriginPatterns("*");

        registry.addHandler(consultationVideoWebSocketHandler, "/ws/video/{consultationId}")
            .addInterceptors(jwtHandshakeInterceptor)
            .setAllowedOriginPatterns("*");
    }
}
