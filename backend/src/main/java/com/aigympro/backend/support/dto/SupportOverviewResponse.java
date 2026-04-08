package com.aigympro.backend.support.dto;

import java.util.List;
import java.util.UUID;

public record SupportOverviewResponse(
    Stats stats,
    List<AgentLoadItem> agents
) {
    public record Stats(
        int openTickets,
        int inProgressTickets,
        int resolvedTickets,
        int assignedToMe,
        int unassignedTickets,
        double avgFirstResponseMinutes,
        double avgResolutionMinutes
    ) {}

    public record AgentLoadItem(
        UUID userId,
        String fullName,
        String email,
        int openTickets
    ) {}
}
