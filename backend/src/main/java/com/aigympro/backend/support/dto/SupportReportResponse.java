package com.aigympro.backend.support.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record SupportReportResponse(
    LocalDate fromDate,
    LocalDate toDate,
    int windowDays,
    Totals totals,
    List<DailyPoint> daily,
    List<AgentReportItem> agents
) {
    public record Totals(
        int createdTickets,
        int resolvedTickets,
        double avgFirstResponseMinutes,
        double avgResolutionMinutes,
        double firstResponseUnder60mPct,
        double resolutionUnder24hPct
    ) {}

    public record DailyPoint(
        LocalDate date,
        int createdTickets,
        int resolvedTickets,
        double avgFirstResponseMinutes,
        double avgResolutionMinutes
    ) {}

    public record AgentReportItem(
        UUID userId,
        String fullName,
        String email,
        int assignedOpenTickets,
        int resolvedTickets,
        double avgFirstResponseMinutes
    ) {}
}

