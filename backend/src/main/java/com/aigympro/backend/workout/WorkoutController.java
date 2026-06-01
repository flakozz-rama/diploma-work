package com.aigympro.backend.workout;

import com.aigympro.backend.workout.dto.CreateWorkoutRequest;
import com.aigympro.backend.workout.dto.WorkoutPlanResponse;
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
@RequestMapping("/api/workouts")
@Tag(name = "Workouts", description = "Workout plan management endpoints")
public class WorkoutController {

    private final WorkoutService workoutService;

    public WorkoutController(WorkoutService workoutService) {
        this.workoutService = workoutService;
    }

    @Operation(summary = "Get all workout plans",
               description = "Retrieve all available workout plans with optional filtering by category and difficulty. Public endpoint but returns personalized data if authenticated.")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Workout plans retrieved successfully",
                content = @Content(schema = @Schema(implementation = WorkoutPlanResponse.class)))
    })
    @GetMapping
    public List<WorkoutPlanResponse> getAll(
        Authentication auth,
        @Parameter(description = "Filter by workout category") @RequestParam(required = false) String category,
        @Parameter(description = "Filter by difficulty level (BEGINNER, INTERMEDIATE, ADVANCED)") @RequestParam(required = false) String difficulty
    ) {
        UUID userId = extractUserId(auth);
        return workoutService.getAll(userId, category, difficulty);
    }

    @Operation(summary = "Get workout plan by ID", description = "Retrieve a specific workout plan by its ID")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Workout plan found",
                content = @Content(schema = @Schema(implementation = WorkoutPlanResponse.class))),
        @ApiResponse(responseCode = "404", description = "Workout plan not found",
                content = @Content)
    })
    @GetMapping("/{id}")
    public WorkoutPlanResponse getById(@Parameter(description = "Workout plan ID") @PathVariable UUID id) {
        return workoutService.getById(id);
    }

    @Operation(summary = "Create workout plan",
               description = "Create a new workout plan. Requires authentication.",
               security = @SecurityRequirement(name = "bearerAuth"))
    @ApiResponses(value = {
        @ApiResponse(responseCode = "201", description = "Workout plan created successfully",
                content = @Content(schema = @Schema(implementation = WorkoutPlanResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data",
                content = @Content),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content)
    })
    @PostMapping
    public ResponseEntity<WorkoutPlanResponse> create(
        Authentication auth,
        @Valid @RequestBody CreateWorkoutRequest request
    ) {
        UUID userId = extractUserIdRequired(auth);
        WorkoutPlanResponse response = workoutService.create(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @Operation(summary = "Update workout plan",
               description = "Update an existing workout plan. Only the creator can update.",
               security = @SecurityRequirement(name = "bearerAuth"))
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Workout plan updated successfully",
                content = @Content(schema = @Schema(implementation = WorkoutPlanResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data",
                content = @Content),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content),
        @ApiResponse(responseCode = "403", description = "Not the creator of this workout",
                content = @Content),
        @ApiResponse(responseCode = "404", description = "Workout plan not found",
                content = @Content)
    })
    @PutMapping("/{id}")
    public WorkoutPlanResponse update(
        Authentication auth,
        @Parameter(description = "Workout plan ID") @PathVariable UUID id,
        @Valid @RequestBody CreateWorkoutRequest request
    ) {
        UUID userId = extractUserIdRequired(auth);
        return workoutService.update(id, userId, request);
    }

    @Operation(summary = "Delete workout plan",
               description = "Delete a workout plan. Only the creator can delete.",
               security = @SecurityRequirement(name = "bearerAuth"))
    @ApiResponses(value = {
        @ApiResponse(responseCode = "204", description = "Workout plan deleted successfully"),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content),
        @ApiResponse(responseCode = "403", description = "Not the creator of this workout",
                content = @Content),
        @ApiResponse(responseCode = "404", description = "Workout plan not found",
                content = @Content)
    })
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication auth, @Parameter(description = "Workout plan ID") @PathVariable UUID id) {
        UUID userId = extractUserIdRequired(auth);
        workoutService.delete(id, userId);
        return ResponseEntity.noContent().build();
    }

    private UUID extractUserId(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }

        Object principal = auth.getPrincipal();

        if (principal instanceof UUID u) {
            return u;
        } else if (principal instanceof String s) {
            try {
                return UUID.fromString(s);
            } catch (IllegalArgumentException e) {
                return null;
            }
        }

        return null;
    }

    private UUID extractUserIdRequired(Authentication auth) {
        UUID userId = extractUserId(auth);
        if (userId == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "error.unauthorized"
            );
        }
        return userId;
    }
}
