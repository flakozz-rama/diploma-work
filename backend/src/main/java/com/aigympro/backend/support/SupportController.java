package com.aigympro.backend.support;

import com.aigympro.backend.auth.AuthUtils;
import com.aigympro.backend.support.dto.SupportOverviewResponse;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/support")
public class SupportController {

    private final SupportService supportService;

    public SupportController(SupportService supportService) {
        this.supportService = supportService;
    }

    @GetMapping("/overview")
    public SupportOverviewResponse getOverview(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "SUPPORT", "ADMIN");
        return supportService.getOverview(AuthUtils.extractUserId(auth));
    }
}
