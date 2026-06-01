package com.aigympro.backend.progress;

import com.aigympro.backend.progress.dto.ProgressResponse;
import com.aigympro.backend.progress.dto.ProgressResponse.StatsDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/progress")
@Tag(name = "Progress", description = "User progress tracking and statistics endpoints")
@SecurityRequirement(name = "bearerAuth")
public class ProgressController {

    private final ProgressService progressService;

    public ProgressController(ProgressService progressService) {
        this.progressService = progressService;
    }

    @Operation(summary = "Get progress data", description = "Retrieve user's workout progress over a specified time range")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Progress data retrieved successfully",
                content = @Content(schema = @Schema(implementation = ProgressResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content)
    })
    @GetMapping
    public ProgressResponse getProgress(
        Authentication auth,
        @Parameter(description = "Time range for progress data (week, month, year)") @RequestParam(defaultValue = "week") String timeRange
    ) {
        UUID userId = extractUserId(auth);
        return progressService.getProgress(userId, timeRange);
    }

    @Operation(summary = "Get user statistics", description = "Retrieve overall user workout statistics and achievements")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Statistics retrieved successfully",
                content = @Content(schema = @Schema(implementation = StatsDto.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content)
    })
    @GetMapping("/stats")
    public StatsDto getStats(Authentication auth) {
        UUID userId = extractUserId(auth);
        return progressService.getStats(userId);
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
