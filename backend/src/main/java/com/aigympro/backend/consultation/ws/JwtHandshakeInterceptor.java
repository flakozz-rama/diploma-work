package com.aigympro.backend.consultation.ws;

import com.aigympro.backend.auth.JwtService;
import com.aigympro.backend.i18n.LocaleSupport;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class JwtHandshakeInterceptor implements HandshakeInterceptor {

    private final JwtService jwtService;

    public JwtHandshakeInterceptor(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    public boolean beforeHandshake(
        ServerHttpRequest request,
        ServerHttpResponse response,
        WebSocketHandler wsHandler,
        Map<String, Object> attributes
    ) {
        try {
            String token = null;
            if (request instanceof ServletServerHttpRequest servletReq) {
                HttpServletRequest httpReq = servletReq.getServletRequest();
                // Persist locale for WS error message localization.
                // Priority: ?lang=... -> X-Lang -> Accept-Language -> default.
                String lang = httpReq.getParameter("lang");
                if (lang == null || lang.isBlank()) {
                    lang = httpReq.getHeader("X-Lang");
                }
                if (lang == null || lang.isBlank()) {
                    String al = httpReq.getHeader(HttpHeaders.ACCEPT_LANGUAGE);
                    lang = (al == null || al.isBlank()) ? null : al.split(",")[0].trim();
                }
                attributes.put("locale", LocaleSupport.normalize(lang == null ? null : java.util.Locale.forLanguageTag(lang)).toLanguageTag());

                // Authorization header (optional)
                String auth = httpReq.getHeader(HttpHeaders.AUTHORIZATION);
                if (auth != null && auth.startsWith("Bearer ")) {
                    token = auth.substring(7);
                }

                // Query param token (for browsers/mobile where cookies/headers are hard)
                if (token == null || token.isBlank()) {
                    String qp = httpReq.getParameter("token");
                    if (qp != null && !qp.isBlank()) {
                        token = qp;
                    }
                }

                // Cookie accessToken (default)
                if (token == null && httpReq.getCookies() != null) {
                    for (Cookie cookie : httpReq.getCookies()) {
                        if ("accessToken".equals(cookie.getName())) {
                            token = cookie.getValue();
                            break;
                        }
                    }
                }
            }

            if (token == null || token.isBlank()) {
                response.setStatusCode(HttpStatus.UNAUTHORIZED);
                return false;
            }

            UUID userId = jwtService.userId(token);
            List<String> roles = jwtService.roles(token);

            attributes.put("userId", userId);
            attributes.put("roles", roles == null ? List.of() : roles);
            return true;
        } catch (Exception e) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }
    }

    @Override
    public void afterHandshake(
        ServerHttpRequest request,
        ServerHttpResponse response,
        WebSocketHandler wsHandler,
        Exception exception
    ) {
        // no-op
    }
}
