package com.aigympro.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record AppleOAuthRequest(
    @NotBlank
    String identityToken
) {}

