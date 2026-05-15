package com.aigympro.backend.support;

import com.aigympro.backend.auth.RoleRepository;
import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.auth.UserRoleRepository;
import com.aigympro.backend.consultation.ConsultationActivityRepository;
import com.aigympro.backend.consultation.ConsultationRepository;
import com.aigympro.backend.profile.ProfileEntity;
import com.aigympro.backend.profile.ProfileRepository;
import com.aigympro.backend.support.dto.SupportOverviewResponse;
import com.aigympro.backend.support.dto.SupportReportResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class SupportService {

    private final ConsultationRepository consultationRepository;
    private final ConsultationActivityRepository consultationActivityRepository;
    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final RoleRepository roleRepository;
    private final ProfileRepository profileRepository;

    public SupportService(
        ConsultationRepository consultationRepository,
        ConsultationActivityRepository consultationActivityRepository,
        UserRepository userRepository,
        UserRoleRepository userRoleRepository,
        RoleRepository roleRepository,
        ProfileRepository profileRepository
    ) {
        this.consultationRepository = consultationRepository;
        this.consultationActivityRepository = consultationActivityRepository;
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.roleRepository = roleRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional(readOnly = true)
    public SupportOverviewResponse getOverview(UUID currentUserId) {
        var consultations = consultationRepository.findAllWithUsersOrderByCreatedAtDesc();
        long open = consultations.stream().filter(item -> "PENDING".equalsIgnoreCase(item.getStatus())).count();
        long inProgress = consultations.stream().filter(item -> "IN_PROGRESS".equalsIgnoreCase(item.getStatus())).count();
        long resolved = consultations.stream().filter(item -> "RESOLVED".equalsIgnoreCase(item.getStatus())).count();
        long assignedToMe = consultations.stream().filter(item -> item.getAssignedUser() != null && currentUserId.equals(item.getAssignedUser().getId())).count();
        long unassigned = consultations.stream().filter(item -> item.getAssignedUser() == null).count();

        double avgFirstResponseMinutes = consultations.stream()
            .mapToLong(item -> {
                var activities = consultationActivityRepository.findByConsultationIdOrderByCreatedAtAsc(item.getId());
                var requestCreated = activities.stream().filter(a -> "REQUEST_CREATED".equals(a.getActivityType())).findFirst().orElse(null);
                var firstStaffMessage = activities.stream().filter(a -> "MESSAGE_SENT".equals(a.getActivityType()) && !"USER".equalsIgnoreCase(a.getActorRole())).findFirst().orElse(null);
                if (requestCreated == null || firstStaffMessage == null) return -1;
                return Duration.between(requestCreated.getCreatedAt(), firstStaffMessage.getCreatedAt()).toMinutes();
            })
            .filter(value -> value >= 0)
            .average()
            .orElse(0);

        double avgResolutionMinutes = consultations.stream()
            .filter(item -> "RESOLVED".equalsIgnoreCase(item.getStatus()))
            .mapToLong(item -> {
                var activities = consultationActivityRepository.findByConsultationIdOrderByCreatedAtAsc(item.getId());
                var requestCreated = activities.stream().filter(a -> "REQUEST_CREATED".equals(a.getActivityType())).findFirst().orElse(null);
                var resolvedActivity = activities.stream().filter(a -> "STATUS_CHANGED".equals(a.getActivityType()) && a.getDescription().contains("RESOLVED")).reduce((first, second) -> second).orElse(null);
                if (requestCreated == null || resolvedActivity == null) return -1;
                return Duration.between(requestCreated.getCreatedAt(), resolvedActivity.getCreatedAt()).toMinutes();
            })
            .filter(value -> value >= 0)
            .average()
            .orElse(0);

        List<SupportOverviewResponse.AgentLoadItem> agents = userRepository.findAll().stream()
            .filter(user -> hasSupportRole(user.getId()))
            .map(user -> {
                ProfileEntity profile = profileRepository.findByUserId(user.getId()).orElse(null);
                String name = buildDisplayName(profile, user.getEmail());
                long assignedOpen = consultations.stream()
                    .filter(item -> item.getAssignedUser() != null && user.getId().equals(item.getAssignedUser().getId()))
                    .filter(item -> !"RESOLVED".equalsIgnoreCase(item.getStatus()) && !"CANCELLED".equalsIgnoreCase(item.getStatus()))
                    .count();
                return new SupportOverviewResponse.AgentLoadItem(user.getId(), name, user.getEmail(), (int) assignedOpen);
            })
            .sorted(Comparator.comparingInt(SupportOverviewResponse.AgentLoadItem::openTickets).reversed())
            .toList();

        return new SupportOverviewResponse(
            new SupportOverviewResponse.Stats(
                (int) open,
                (int) inProgress,
                (int) resolved,
                (int) assignedToMe,
                (int) unassigned,
                avgFirstResponseMinutes,
                avgResolutionMinutes
            ),
            agents
        );
    }

    @Transactional(readOnly = true)
    public SupportReportResponse getReport(UUID currentUserId, int days) {
        int windowDays = Math.min(Math.max(days, 1), 180);
        LocalDate toDate = LocalDate.now();
        LocalDate fromDate = toDate.minusDays(windowDays - 1L);
        OffsetDateTime fromTs = fromDate.atStartOfDay().atOffset(OffsetDateTime.now().getOffset());

        var consultations = consultationRepository.findAllWithUsersOrderByCreatedAtDesc().stream()
            .filter(item -> item.getCreatedAt() != null && !item.getCreatedAt().isBefore(fromTs))
            .toList();

        List<UUID> consultationIds = consultations.stream().map(item -> item.getId()).toList();
        var activities = consultationIds.isEmpty()
            ? List.<com.aigympro.backend.consultation.ConsultationActivityEntity>of()
            : consultationActivityRepository.findByConsultationIdsOrderByCreatedAtAsc(consultationIds);

        Map<UUID, List<com.aigympro.backend.consultation.ConsultationActivityEntity>> activitiesByConsultation = activities.stream()
            .collect(Collectors.groupingBy(a -> a.getConsultation().getId()));

        // Per-consultation metrics
        record TicketMetrics(
            UUID consultationId,
            LocalDate createdDate,
            LocalDate resolvedDate,
            Long firstResponseMinutes,
            Long resolutionMinutes
        ) {}

        List<TicketMetrics> metrics = consultations.stream()
            .map(ticket -> {
                List<com.aigympro.backend.consultation.ConsultationActivityEntity> ticketActivities = activitiesByConsultation.getOrDefault(ticket.getId(), List.of());
                var requestCreated = ticketActivities.stream()
                    .filter(a -> "REQUEST_CREATED".equalsIgnoreCase(a.getActivityType()))
                    .findFirst()
                    .orElse(null);
                OffsetDateTime createdAt = requestCreated != null ? requestCreated.getCreatedAt() : ticket.getCreatedAt();

                var firstStaffMessage = ticketActivities.stream()
                    .filter(a -> "MESSAGE_SENT".equalsIgnoreCase(a.getActivityType()) && !"USER".equalsIgnoreCase(a.getActorRole()))
                    .findFirst()
                    .orElse(null);

                var resolvedActivity = ticketActivities.stream()
                    .filter(a -> "STATUS_CHANGED".equalsIgnoreCase(a.getActivityType()) && a.getDescription() != null && a.getDescription().toUpperCase().contains("RESOLVED"))
                    .reduce((first, second) -> second)
                    .orElse(null);

                LocalDate createdDate = createdAt == null ? null : createdAt.toLocalDate();
                LocalDate resolvedDate = resolvedActivity == null ? null : resolvedActivity.getCreatedAt().toLocalDate();

                Long firstResponseMinutes = null;
                if (createdAt != null && firstStaffMessage != null) {
                    firstResponseMinutes = Duration.between(createdAt, firstStaffMessage.getCreatedAt()).toMinutes();
                }

                Long resolutionMinutes = null;
                if (createdAt != null && resolvedActivity != null) {
                    resolutionMinutes = Duration.between(createdAt, resolvedActivity.getCreatedAt()).toMinutes();
                }

                return new TicketMetrics(ticket.getId(), createdDate, resolvedDate, firstResponseMinutes, resolutionMinutes);
            })
            .toList();

        // Daily series skeleton
        Map<LocalDate, SupportReportResponse.DailyPoint> dailyMap = java.util.stream.Stream.iterate(fromDate, date -> date.plusDays(1))
            .limit(windowDays)
            .collect(Collectors.toMap(
                Function.identity(),
                date -> new SupportReportResponse.DailyPoint(date, 0, 0, 0, 0),
                (a, b) -> a,
                java.util.LinkedHashMap::new
            ));

        // Aggregate daily created/resolved + averages
        Map<LocalDate, List<TicketMetrics>> createdByDate = metrics.stream()
            .filter(m -> m.createdDate != null)
            .collect(Collectors.groupingBy(TicketMetrics::createdDate));

        Map<LocalDate, List<TicketMetrics>> resolvedByDate = metrics.stream()
            .filter(m -> m.resolvedDate != null)
            .collect(Collectors.groupingBy(TicketMetrics::resolvedDate));

        dailyMap.replaceAll((date, ignored) -> {
            List<TicketMetrics> createdList = createdByDate.getOrDefault(date, List.of());
            List<TicketMetrics> resolvedList = resolvedByDate.getOrDefault(date, List.of());
            double avgFirst = createdList.stream().map(TicketMetrics::firstResponseMinutes).filter(v -> v != null && v >= 0).mapToLong(Long::longValue).average().orElse(0);
            double avgRes = resolvedList.stream().map(TicketMetrics::resolutionMinutes).filter(v -> v != null && v >= 0).mapToLong(Long::longValue).average().orElse(0);
            return new SupportReportResponse.DailyPoint(date, createdList.size(), resolvedList.size(), avgFirst, avgRes);
        });

        int createdTickets = metrics.size();
        int resolvedTickets = (int) metrics.stream().filter(m -> m.resolvedDate != null).count();
        double avgFirstResponseMinutes = metrics.stream().map(TicketMetrics::firstResponseMinutes).filter(v -> v != null && v >= 0).mapToLong(Long::longValue).average().orElse(0);
        double avgResolutionMinutes = metrics.stream().map(TicketMetrics::resolutionMinutes).filter(v -> v != null && v >= 0).mapToLong(Long::longValue).average().orElse(0);

        long firstResponseCount = metrics.stream().filter(m -> m.firstResponseMinutes != null && m.firstResponseMinutes >= 0).count();
        long firstResponseUnder60 = metrics.stream().filter(m -> m.firstResponseMinutes != null && m.firstResponseMinutes >= 0 && m.firstResponseMinutes <= 60).count();
        double firstResponseUnder60Pct = firstResponseCount == 0 ? 0 : (firstResponseUnder60 * 100.0 / firstResponseCount);

        long resolutionCount = metrics.stream().filter(m -> m.resolutionMinutes != null && m.resolutionMinutes >= 0).count();
        long resolutionUnder24h = metrics.stream().filter(m -> m.resolutionMinutes != null && m.resolutionMinutes >= 0 && m.resolutionMinutes <= 24 * 60).count();
        double resolutionUnder24hPct = resolutionCount == 0 ? 0 : (resolutionUnder24h * 100.0 / resolutionCount);

        // Agent report
        List<UserEntity> agentsUsers = userRepository.findAll().stream()
            .filter(user -> hasSupportRole(user.getId()))
            .toList();

        Map<UUID, ProfileEntity> profilesByUser = profileRepository.findAll().stream()
            .filter(p -> p.getUserId() != null)
            .collect(Collectors.toMap(ProfileEntity::getUserId, Function.identity(), (a, b) -> a));

        List<SupportReportResponse.AgentReportItem> agents = agentsUsers.stream()
            .map(user -> {
                ProfileEntity profile = profilesByUser.get(user.getId());
                String name = buildDisplayName(profile, user.getEmail());

                int assignedOpen = (int) consultations.stream()
                    .filter(ticket -> ticket.getAssignedUser() != null && user.getId().equals(ticket.getAssignedUser().getId()))
                    .filter(ticket -> !"RESOLVED".equalsIgnoreCase(ticket.getStatus()) && !"CANCELLED".equalsIgnoreCase(ticket.getStatus()))
                    .count();

                int resolvedByAgent = (int) activitiesByConsultation.values().stream()
                    .flatMap(List::stream)
                    .filter(a -> "STATUS_CHANGED".equalsIgnoreCase(a.getActivityType()) && a.getDescription() != null && a.getDescription().toUpperCase().contains("RESOLVED"))
                    .filter(a -> a.getActorUser() != null && user.getId().equals(a.getActorUser().getId()))
                    .count();

                double avgFirstForAgent = activitiesByConsultation.entrySet().stream()
                    .map(entry -> {
                        List<com.aigympro.backend.consultation.ConsultationActivityEntity> acts = entry.getValue();
                        var created = acts.stream().filter(a -> "REQUEST_CREATED".equalsIgnoreCase(a.getActivityType())).findFirst().orElse(null);
                        if (created == null) return null;
                        var firstAgentMessage = acts.stream()
                            .filter(a -> "MESSAGE_SENT".equalsIgnoreCase(a.getActivityType()))
                            .filter(a -> a.getActorUser() != null && user.getId().equals(a.getActorUser().getId()))
                            .findFirst()
                            .orElse(null);
                        if (firstAgentMessage == null) return null;
                        return Duration.between(created.getCreatedAt(), firstAgentMessage.getCreatedAt()).toMinutes();
                    })
                    .filter(v -> v != null && v >= 0)
                    .mapToLong(Long::longValue)
                    .average()
                    .orElse(0);

                return new SupportReportResponse.AgentReportItem(user.getId(), name, user.getEmail(), assignedOpen, resolvedByAgent, avgFirstForAgent);
            })
            .sorted(Comparator.comparingInt(SupportReportResponse.AgentReportItem::assignedOpenTickets).reversed())
            .toList();

        return new SupportReportResponse(
            fromDate,
            toDate,
            windowDays,
            new SupportReportResponse.Totals(
                createdTickets,
                resolvedTickets,
                avgFirstResponseMinutes,
                avgResolutionMinutes,
                firstResponseUnder60Pct,
                resolutionUnder24hPct
            ),
            List.copyOf(dailyMap.values()),
            agents
        );
    }

    private boolean hasSupportRole(UUID userId) {
        return userRoleRepository.findByUserId(userId).stream()
            .map(link -> roleRepository.findById(link.getRoleId()).orElse(null))
            .filter(java.util.Objects::nonNull)
            .anyMatch(role -> "SUPPORT".equalsIgnoreCase(role.getCode()) || "ADMIN".equalsIgnoreCase(role.getCode()));
    }

    private String buildDisplayName(ProfileEntity profile, String fallbackEmail) {
        if (profile != null) {
            String fullName = ((profile.getFirstName() == null ? "" : profile.getFirstName()) + " " +
                (profile.getLastName() == null ? "" : profile.getLastName())).trim();
            if (!fullName.isBlank()) {
                return fullName;
            }
        }
        return fallbackEmail;
    }
}
