package com.aigympro.backend.i18n;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;

import java.io.IOException;
import java.time.Instant;
import java.util.Locale;

public final class SecurityErrorHandlers {

    private SecurityErrorHandlers() {}

    public static AuthenticationEntryPoint authenticationEntryPoint(ObjectMapper objectMapper, MessageSource messages) {
        return (req, res, ex) -> writeApiError(res, objectMapper, messages, req, HttpStatus.UNAUTHORIZED, "error.unauthorized");
    }

    public static AccessDeniedHandler accessDeniedHandler(ObjectMapper objectMapper, MessageSource messages) {
        return (req, res, ex) -> writeApiError(res, objectMapper, messages, req, HttpStatus.FORBIDDEN, "error.forbidden");
    }

    private static void writeApiError(
        HttpServletResponse res,
        ObjectMapper objectMapper,
        MessageSource messages,
        HttpServletRequest req,
        HttpStatus status,
        String code
    ) throws IOException {
        Locale locale = LocaleSupport.normalize(req.getLocale());
        String message = messages.getMessage(code, null, code, locale);

        ApiError body = new ApiError(
            Instant.now(),
            status.value(),
            status.getReasonPhrase(),
            message,
            code,
            req.getRequestURI()
        );

        res.setStatus(status.value());
        res.setContentType("application/json");
        res.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(res.getOutputStream(), body);
    }
}

