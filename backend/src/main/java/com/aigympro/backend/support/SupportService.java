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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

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
