package com.aigympro.backend.i18n;

import java.time.Instant;

public record ApiError(
    Instant timestamp,
    int status,
    String error,
    String message,
    String code,
    String path
) {
}

