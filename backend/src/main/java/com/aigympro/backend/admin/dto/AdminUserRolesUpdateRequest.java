package com.aigympro.backend.admin.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record AdminUserRolesUpdateRequest(
    @NotEmpty
    List<String> roles
) {}
