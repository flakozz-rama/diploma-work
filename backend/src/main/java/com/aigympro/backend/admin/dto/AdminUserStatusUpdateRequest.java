package com.aigympro.backend.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminUserStatusUpdateRequest(
    @NotBlank @Size(max = 20)
    String status
) {}
