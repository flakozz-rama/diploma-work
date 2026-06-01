package com.aigympro.backend.i18n;

import org.springframework.http.HttpStatusCode;
import org.springframework.web.server.ResponseStatusException;

/**
 * ResponseStatusException that carries an i18n message key + args.
 * The {@link ApiExceptionHandler} resolves the final localized message from MessageSource.
 */
public class LocalizedResponseStatusException extends ResponseStatusException {

    private final String messageKey;
    private final Object[] messageArgs;

    public LocalizedResponseStatusException(HttpStatusCode status, String messageKey) {
        this(status, messageKey, null, (Object[]) null);
    }

    public LocalizedResponseStatusException(HttpStatusCode status, String messageKey, Throwable cause, Object... messageArgs) {
        super(status, messageKey, cause);
        this.messageKey = messageKey;
        this.messageArgs = messageArgs == null ? new Object[0] : messageArgs;
    }

    public String getMessageKey() {
        return messageKey;
    }

    public Object[] getMessageArgs() {
        return messageArgs;
    }
}

