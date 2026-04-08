package com.aigympro.backend.admin.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record AdminUserResponse(
    UUID id,
    String email,
    String firstName,
    String lastName,
    String fullName,
    String status,
    List<String> roles,
    OffsetDateTime createdAt
) {}
