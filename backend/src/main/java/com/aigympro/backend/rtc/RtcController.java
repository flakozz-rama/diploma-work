package com.aigympro.backend.rtc;

import com.aigympro.backend.auth.AuthUtils;
import com.aigympro.backend.consultation.ConsultationService;
import com.aigympro.backend.rtc.dto.IceServerResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/rtc")
@Tag(name = "RTC", description = "WebRTC (TURN/STUN) helpers")
public class RtcController {

    private final TurnCredentialsService turnCredentialsService;
    private final ConsultationService consultationService;

    public RtcController(TurnCredentialsService turnCredentialsService, ConsultationService consultationService) {
        this.turnCredentialsService = turnCredentialsService;
        this.consultationService = consultationService;
    }

    @Operation(
        summary = "Get ICE servers for consultation video call",
        security = @SecurityRequirement(name = "bearerAuth")
    )
    @GetMapping("/ice")
    public IceServerResponse getIceServers(
        Authentication auth,
        @RequestParam UUID consultationId
    ) {
        UUID userId = AuthUtils.extractUserId(auth);
        var roles = AuthUtils.extractRoles(auth);

        // Enforce access: reuse consultation access rules (owner or staff).
        consultationService.getMessages(userId, roles, consultationId);

        return turnCredentialsService.buildIceServers(userId);
    }
}

