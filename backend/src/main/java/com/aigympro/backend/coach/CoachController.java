package com.aigympro.backend.coach;

import com.aigympro.backend.auth.AuthUtils;
import com.aigympro.backend.coach.dto.CoachClientDetailResponse;
import com.aigympro.backend.coach.dto.CoachClientNoteCreateRequest;
import com.aigympro.backend.coach.dto.CoachClientNoteResponse;
import com.aigympro.backend.coach.dto.CoachClientProgramCreateRequest;
import com.aigympro.backend.coach.dto.CoachClientProgramResponse;
import com.aigympro.backend.coach.dto.CoachClientSummaryResponse;
import com.aigympro.backend.coach.dto.CoachClientTaskCreateRequest;
import com.aigympro.backend.coach.dto.CoachClientTaskResponse;
import com.aigympro.backend.coach.dto.CoachClientTaskUpdateRequest;
import com.aigympro.backend.coach.dto.CoachDashboardResponse;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/coach")
public class CoachController {

    private final CoachService coachService;

    public CoachController(CoachService coachService) {
        this.coachService = coachService;
    }

    @GetMapping("/dashboard")
    public CoachDashboardResponse getDashboard(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.getDashboard();
    }

    @GetMapping("/clients")
    public List<CoachClientSummaryResponse> getClients(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.getClients();
    }

    @GetMapping("/clients/{id}")
    public CoachClientDetailResponse getClient(Authentication auth, @PathVariable UUID id) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.getClient(id);
    }

    @GetMapping("/clients/{id}/programs")
    public List<CoachClientProgramResponse> getClientPrograms(Authentication auth, @PathVariable UUID id) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.getClientPrograms(id);
    }

    @PostMapping("/clients/{id}/programs")
    public CoachClientProgramResponse createClientProgram(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody CoachClientProgramCreateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.createClientProgram(AuthUtils.extractUserId(auth), id, request);
    }

    @PostMapping("/clients/{id}/notes")
    public CoachClientNoteResponse createClientNote(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody CoachClientNoteCreateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.createClientNote(AuthUtils.extractUserId(auth), id, request);
    }

    @PostMapping("/clients/{id}/tasks")
    public CoachClientTaskResponse createClientTask(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody CoachClientTaskCreateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.createClientTask(AuthUtils.extractUserId(auth), id, request);
    }

    @PatchMapping("/tasks/{id}")
    public CoachClientTaskResponse updateClientTask(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody CoachClientTaskUpdateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "COACH", "ADMIN");
        return coachService.updateClientTask(AuthUtils.extractUserId(auth), id, request);
    }
}
