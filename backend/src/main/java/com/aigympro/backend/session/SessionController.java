package com.aigympro.backend.session;

import com.aigympro.backend.session.dto.*;
import com.aigympro.backend.i18n.LocalizedResponseStatusException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/workout-sessions")
@Tag(name = "Workout Sessions", description = "Workout session tracking and management endpoints")
@SecurityRequirement(name = "bearerAuth")
public class SessionController {

    private final SessionService sessionService;

    public SessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @Operation(summary = "Start workout session", description = "Start a new workout session for a specific workout plan")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "201", description = "Session started successfully",
                content = @Content(schema = @Schema(implementation = SessionResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data",
                content = @Content),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content),
        @ApiResponse(responseCode = "404", description = "Workout plan not found",
                content = @Content)
    })
    @PostMapping
    public ResponseEntity<SessionResponse> startSession(
        Authentication auth,
        @Valid @RequestBody StartSessionRequest request
    ) {
        UUID userId = extractUserId(auth);
        SessionResponse response = sessionService.startSession(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @Operation(summary = "Get workout session", description = "Retrieve details of a specific workout session")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Session found",
                content = @Content(schema = @Schema(implementation = SessionResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content),
        @ApiResponse(responseCode = "403", description = "Not authorized to view this session",
                content = @Content),
        @ApiResponse(responseCode = "404", description = "Session not found",
                content = @Content)
    })
    @GetMapping("/{id}")
    public SessionResponse getSession(Authentication auth, @Parameter(description = "Session ID") @PathVariable UUID id) {
        UUID userId = extractUserId(auth);
        return sessionService.getSession(id, userId);
    }

    @Operation(summary = "Complete a set", description = "Mark a set as completed in an active workout session")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Set completed successfully",
                content = @Content(schema = @Schema(implementation = SessionResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data",
                content = @Content),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content),
        @ApiResponse(responseCode = "403", description = "Not authorized to modify this session",
                content = @Content),
        @ApiResponse(responseCode = "404", description = "Session not found",
                content = @Content)
    })
    @PostMapping("/{id}/sets")
    public SessionResponse completeSet(
        Authentication auth,
        @Parameter(description = "Session ID") @PathVariable UUID id,
        @Valid @RequestBody CompleteSetRequest request
    ) {
        UUID userId = extractUserId(auth);
        return sessionService.completeSet(id, userId, request);
    }

    @Operation(summary = "Complete workout session", description = "Mark a workout session as completed and get summary")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Session completed successfully",
                content = @Content(schema = @Schema(implementation = SessionSummaryResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content),
        @ApiResponse(responseCode = "403", description = "Not authorized to modify this session",
                content = @Content),
        @ApiResponse(responseCode = "404", description = "Session not found",
                content = @Content)
    })
    @PostMapping("/{id}/complete")
    public SessionSummaryResponse completeSession(Authentication auth, @Parameter(description = "Session ID") @PathVariable UUID id) {
        UUID userId = extractUserId(auth);
        return sessionService.completeSession(id, userId);
    }

    @Operation(summary = "Cancel workout session", description = "Cancel an active workout session")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "204", description = "Session cancelled successfully"),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content),
        @ApiResponse(responseCode = "403", description = "Not authorized to modify this session",
                content = @Content),
        @ApiResponse(responseCode = "404", description = "Session not found",
                content = @Content)
    })
    @PostMapping("/{id}/cancel")
    public ResponseEntity<Void> cancelSession(Authentication auth, @Parameter(description = "Session ID") @PathVariable UUID id) {
        UUID userId = extractUserId(auth);
        sessionService.cancelSession(id, userId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get workout history", description = "Retrieve user's workout session history with pagination")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "History retrieved successfully",
                content = @Content(schema = @Schema(implementation = SessionSummaryResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content)
    })
    @GetMapping("/history")
    public List<SessionSummaryResponse> getHistory(
        Authentication auth,
        @Parameter(description = "Maximum number of sessions to return") @RequestParam(defaultValue = "20") int limit,
        @Parameter(description = "Number of sessions to skip") @RequestParam(defaultValue = "0") int offset
    ) {
        UUID userId = extractUserId(auth);
        return sessionService.getHistory(userId, limit, offset);
    }

    @Operation(summary = "Submit AI exercise analysis", description = "Attach AI analysis summary (from Python AI service) to a workout session")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "201", description = "Analysis saved",
            content = @Content(schema = @Schema(implementation = ExerciseAnalysisResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data", content = @Content),
        @ApiResponse(responseCode = "401", description = "Unauthorized", content = @Content),
        @ApiResponse(responseCode = "403", description = "Not authorized", content = @Content),
        @ApiResponse(responseCode = "404", description = "Session not found", content = @Content)
    })
    @PostMapping("/{id}/exercise-analyses")
    public ResponseEntity<ExerciseAnalysisResponse> submitExerciseAnalysis(
        Authentication auth,
        @Parameter(description = "Session ID") @PathVariable UUID id,
        @Valid @RequestBody ExerciseAnalysisRequest request
    ) {
        UUID userId = extractUserId(auth);
        ExerciseAnalysisResponse response = sessionService.submitExerciseAnalysis(id, userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @Operation(summary = "List AI exercise analyses", description = "List AI analyses attached to a workout session")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Analyses returned",
            content = @Content(schema = @Schema(implementation = ExerciseAnalysisResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized", content = @Content),
        @ApiResponse(responseCode = "403", description = "Not authorized", content = @Content),
        @ApiResponse(responseCode = "404", description = "Session not found", content = @Content)
    })
    @GetMapping("/{id}/exercise-analyses")
    public List<ExerciseAnalysisResponse> listExerciseAnalyses(
        Authentication auth,
        @Parameter(description = "Session ID") @PathVariable UUID id
    ) {
        UUID userId = extractUserId(auth);
        return sessionService.getExerciseAnalyses(id, userId);
    }

    @Operation(summary = "Apply AI recommendation", description = "Mark an AI analysis as the latest recommendation for the given exercise type")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Recommendation applied",
            content = @Content(schema = @Schema(implementation = ExerciseRecommendationResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data", content = @Content),
        @ApiResponse(responseCode = "401", description = "Unauthorized", content = @Content),
        @ApiResponse(responseCode = "403", description = "Not authorized", content = @Content),
        @ApiResponse(responseCode = "404", description = "Session/analysis not found", content = @Content)
    })
    @PostMapping("/{id}/exercise-analyses/{analysisId}/apply")
    public ExerciseRecommendationResponse applyExerciseRecommendation(
        Authentication auth,
        @Parameter(description = "Session ID") @PathVariable UUID id,
        @Parameter(description = "Exercise analysis ID") @PathVariable UUID analysisId
    ) {
        UUID userId = extractUserId(auth);
        return sessionService.applyLatestExerciseRecommendation(id, analysisId, userId);
    }

    @Operation(summary = "List current recommendations", description = "List the latest applied recommendations per exercise type")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Recommendations returned",
            content = @Content(schema = @Schema(implementation = ExerciseRecommendationResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized", content = @Content)
    })
    @GetMapping("/recommendations")
    public List<ExerciseRecommendationResponse> listRecommendations(Authentication auth) {
        UUID userId = extractUserId(auth);
        return sessionService.listExerciseRecommendations(userId);
    }

    private UUID extractUserId(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            throw new LocalizedResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
        }

        Object principal = auth.getPrincipal();

        if (principal instanceof UUID u) {
            return u;
        } else if (principal instanceof String s) {
            return UUID.fromString(s);
        }

        throw new LocalizedResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
    }
}
