package com.aigympro.backend.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

public final class AuthUtils {

    private AuthUtils() {
    }

    public static UUID extractUserId(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
        }

        Object principal = auth.getPrincipal();
        if (principal instanceof UUID userId) {
            return userId;
        }
        if (principal instanceof String value) {
            return UUID.fromString(value);
        }

        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
    }

    public static List<String> extractRoles(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            return List.of();
        }

        return auth.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(authority -> authority.startsWith("ROLE_"))
            .map(authority -> authority.substring("ROLE_".length()))
            .toList();
    }

    public static void requireAnyRole(Authentication auth, String... roles) {
        List<String> currentRoles = extractRoles(auth);
        for (String role : roles) {
            if (currentRoles.contains(role)) {
                return;
            }
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "error.forbidden");
    }
}
