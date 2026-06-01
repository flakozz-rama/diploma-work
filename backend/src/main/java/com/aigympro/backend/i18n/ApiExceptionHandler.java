package com.aigympro.backend.i18n;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.MessageSource;
import org.springframework.context.NoSuchMessageException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Locale;

@RestControllerAdvice
public class ApiExceptionHandler {

    private final MessageSource messages;

    public ApiExceptionHandler(MessageSource messages) {
        this.messages = messages;
    }

    @ExceptionHandler(LocalizedResponseStatusException.class)
    public ResponseEntity<ApiError> handleLocalized(LocalizedResponseStatusException ex, HttpServletRequest req, Locale locale) {
        return toApiError(ex, ex.getMessageKey(), ex.getMessageArgs(), req, locale);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiError> handleResponseStatus(ResponseStatusException ex, HttpServletRequest req, Locale locale) {
        String reason = ex.getReason();
        // If reason looks like a message key, try to resolve it; otherwise return as-is.
        if (reason != null && reason.startsWith("error.")) {
            return toApiError(ex, reason, null, req, locale);
        }
        return toApiError(ex, reason, null, req, locale, reason);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(MethodArgumentNotValidException ex, Locale locale) {
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        pd.setTitle(resolve(locale, "error.validation_failed"));
        pd.setDetail(resolve(locale, "error.validation_failed_detail"));
        pd.setProperty("code", "error.validation_failed");
        pd.setProperty("fieldErrors", ex.getBindingResult().getFieldErrors().stream().map(fe -> {
            String msg = fe.getDefaultMessage();
            return new ValidationFieldError(fe.getField(), msg == null ? "" : msg);
        }).toList());
        return ResponseEntity.badRequest().body(pd);
    }

    private record ValidationFieldError(String field, String message) {}

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiError> handleDenied(AccessDeniedException ex, HttpServletRequest req, Locale locale) {
        return toApiError(new ResponseStatusException(HttpStatus.FORBIDDEN, "error.forbidden", ex), "error.forbidden", null, req, locale);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleAny(Exception ex, HttpServletRequest req, Locale locale) {
        // Avoid leaking internal exception messages.
        ResponseStatusException wrapped = new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "error.internal", ex);
        return toApiError(wrapped, "error.internal", null, req, locale);
    }

    private ResponseEntity<ApiError> toApiError(ResponseStatusException ex, String messageKey, Object[] args, HttpServletRequest req, Locale locale) {
        return toApiError(ex, messageKey, args, req, locale, null);
    }

    private ResponseEntity<ApiError> toApiError(ResponseStatusException ex, String messageKey, Object[] args, HttpServletRequest req, Locale locale, String fallbackMessage) {
        Locale normalized = LocaleSupport.normalize(locale);
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode().value());
        HttpStatus safeStatus = status == null ? HttpStatus.INTERNAL_SERVER_ERROR : status;

        String msg;
        if (fallbackMessage != null && !fallbackMessage.isBlank() && !fallbackMessage.startsWith("error.")) {
            msg = fallbackMessage;
        } else {
            msg = resolve(normalized, messageKey, args);
        }

        ApiError body = new ApiError(
            Instant.now(),
            safeStatus.value(),
            safeStatus.getReasonPhrase(),
            msg,
            messageKey,
            req.getRequestURI()
        );
        return ResponseEntity.status(safeStatus).body(body);
    }

    private String resolve(Locale locale, String key, Object[] args) {
        try {
            return messages.getMessage(key, args, locale);
        } catch (NoSuchMessageException e) {
            // If it's not a known key, return raw key to help debugging.
            return key;
        }
    }

    private String resolve(Locale locale, String key) {
        return resolve(locale, key, null);
    }
}

