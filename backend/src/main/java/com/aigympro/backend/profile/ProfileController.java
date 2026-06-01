package com.aigympro.backend.profile;

import com.aigympro.backend.profile.dto.ProfileResponse;
import com.aigympro.backend.profile.dto.UpdateProfileRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/users")
@Tag(name = "Profile", description = "User profile management endpoints")
@SecurityRequirement(name = "bearerAuth")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @Operation(summary = "Get my profile", description = "Retrieve authenticated user's profile information")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Profile retrieved successfully",
                content = @Content(schema = @Schema(implementation = ProfileResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content)
    })
    @GetMapping("/me")
    public ProfileResponse getMyProfile(Authentication auth) {
        UUID userId = extractUserId(auth);
        return profileService.getProfile(userId);
    }

    @Operation(summary = "Update my profile", description = "Update authenticated user's profile information")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Profile updated successfully",
                content = @Content(schema = @Schema(implementation = ProfileResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data",
                content = @Content),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content)
    })
    @PutMapping("/me")
    public ProfileResponse updateMyProfile(
        Authentication auth,
        @Valid @RequestBody UpdateProfileRequest request
    ) {
        UUID userId = extractUserId(auth);
        return profileService.updateProfile(userId, request);
    }

    private UUID extractUserId(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
        }

        Object principal = auth.getPrincipal();

        if (principal instanceof UUID u) {
            return u;
        } else if (principal instanceof String s) {
            return UUID.fromString(s);
        }

        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
    }
}
