package com.aigympro.backend.auth.dto;

/**
 * In production you would send the reset token by email and return 204/200 without revealing anything.
 * For demo/dev we can optionally return the token so the UI can complete the flow without email setup.
 */
public record ForgotPasswordResponse(
    String resetToken
) {}

