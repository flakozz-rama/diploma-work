package com.aigympro.backend.consultation;

import com.aigympro.backend.auth.AuthUtils;
import com.aigympro.backend.consultation.dto.ConsultationMessageCreateRequest;
import com.aigympro.backend.consultation.dto.ConsultationMessageResponse;
import com.aigympro.backend.consultation.dto.BookConsultationSlotRequest;
import com.aigympro.backend.consultation.dto.ConsultationActivityResponse;
import com.aigympro.backend.consultation.dto.ConsultationCreateRequest;
import com.aigympro.backend.consultation.dto.ConsultationResponse;
import com.aigympro.backend.consultation.dto.ConsultationSlotCreateRequest;
import com.aigympro.backend.consultation.dto.ConsultationSlotResponse;
import com.aigympro.backend.consultation.dto.ConsultationUpdateRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/consultations")
public class ConsultationController {

    private final ConsultationService consultationService;

    public ConsultationController(ConsultationService consultationService) {
        this.consultationService = consultationService;
    }

    @GetMapping
    public List<ConsultationResponse> getConsultations(Authentication auth) {
        return consultationService.getConsultations(AuthUtils.extractUserId(auth), AuthUtils.extractRoles(auth));
    }

    @PostMapping
    public ConsultationResponse createConsultation(
        Authentication auth,
        @Valid @RequestBody ConsultationCreateRequest request
    ) {
        return consultationService.createConsultation(AuthUtils.extractUserId(auth), request);
    }

    @PatchMapping("/{id}")
    public ConsultationResponse updateConsultation(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody ConsultationUpdateRequest request
    ) {
        return consultationService.updateConsultation(
            AuthUtils.extractUserId(auth),
            AuthUtils.extractRoles(auth),
            id,
            request
        );
    }

    @GetMapping("/{id}/messages")
    public List<ConsultationMessageResponse> getMessages(Authentication auth, @PathVariable UUID id) {
        return consultationService.getMessages(AuthUtils.extractUserId(auth), AuthUtils.extractRoles(auth), id);
    }

    @PostMapping("/{id}/messages")
    public ConsultationMessageResponse createMessage(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody ConsultationMessageCreateRequest request
    ) {
        return consultationService.createMessage(
            AuthUtils.extractUserId(auth),
            AuthUtils.extractRoles(auth),
            id,
            request
        );
    }

    @GetMapping("/{id}/activity")
    public List<ConsultationActivityResponse> getActivity(Authentication auth, @PathVariable UUID id) {
        return consultationService.getActivity(AuthUtils.extractUserId(auth), AuthUtils.extractRoles(auth), id);
    }

    @GetMapping(value = "/{id}/invite.ics", produces = "text/calendar")
    public ResponseEntity<String> getCalendarInvite(Authentication auth, @PathVariable UUID id) {
        String ics = consultationService.buildCalendarInvite(AuthUtils.extractUserId(auth), AuthUtils.extractRoles(auth), id);
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("text/calendar; charset=utf-8"))
            .body(ics);
    }

    @GetMapping("/slots")
    public List<ConsultationSlotResponse> getAvailableSlots(
        @RequestParam(required = false) String coachType,
        @RequestParam(required = false) OffsetDateTime from,
        @RequestParam(required = false) OffsetDateTime to
    ) {
        return consultationService.getAvailableSlots(coachType, from, to);
    }

    @PostMapping("/slots")
    public ConsultationSlotResponse createSlot(
        Authentication auth,
        @Valid @RequestBody ConsultationSlotCreateRequest request
    ) {
        return consultationService.createSlot(AuthUtils.extractUserId(auth), AuthUtils.extractRoles(auth), request);
    }

    @PostMapping("/{id}/book-slot")
    public ConsultationResponse bookSlot(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody BookConsultationSlotRequest request
    ) {
        return consultationService.bookSlot(
            AuthUtils.extractUserId(auth),
            AuthUtils.extractRoles(auth),
            id,
            request
        );
    }

    @PostMapping("/{id}/cancel-booking")
    public ConsultationResponse cancelBooking(Authentication auth, @PathVariable UUID id) {
        return consultationService.cancelBooking(AuthUtils.extractUserId(auth), AuthUtils.extractRoles(auth), id);
    }
}
