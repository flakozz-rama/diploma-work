package com.aigympro.backend.coach;

import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.consultation.ConsultationEntity;
import com.aigympro.backend.consultation.ConsultationRepository;
import com.aigympro.backend.consultation.dto.ConsultationResponse;
import com.aigympro.backend.coach.dto.CoachClientDetailResponse;
import com.aigympro.backend.coach.dto.CoachClientNoteResponse;
import com.aigympro.backend.coach.dto.CoachClientProgramCreateRequest;
import com.aigympro.backend.coach.dto.CoachClientProgramResponse;
import com.aigympro.backend.coach.dto.CoachClientSummaryResponse;
import com.aigympro.backend.coach.dto.CoachClientTaskResponse;
import com.aigympro.backend.coach.dto.CoachDashboardResponse;
import com.aigympro.backend.nutrition.NutritionPlanRepository;
import com.aigympro.backend.nutrition.dto.NutritionPlanResponse;
import com.aigympro.backend.profile.ProfileEntity;
import com.aigympro.backend.profile.ProfileRepository;
import com.aigympro.backend.session.CompletedSetEntity;
import com.aigympro.backend.session.WorkoutSessionEntity;
import com.aigympro.backend.session.WorkoutSessionRepository;
import com.aigympro.backend.workout.WorkoutPlanEntity;
import com.aigympro.backend.workout.WorkoutPlanRepository;
import com.aigympro.backend.i18n.LocalizedResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CoachService {

    private final ConsultationRepository consultationRepository;
    private final WorkoutSessionRepository workoutSessionRepository;
    private final ProfileRepository profileRepository;
    private final NutritionPlanRepository nutritionPlanRepository;
    private final UserRepository userRepository;
    private final CoachClientNoteRepository coachClientNoteRepository;
    private final CoachClientTaskRepository coachClientTaskRepository;
    private final CoachClientProgramRepository coachClientProgramRepository;
    private final WorkoutPlanRepository workoutPlanRepository;

    public CoachService(
        ConsultationRepository consultationRepository,
        WorkoutSessionRepository workoutSessionRepository,
        ProfileRepository profileRepository,
        NutritionPlanRepository nutritionPlanRepository,
        UserRepository userRepository,
        CoachClientNoteRepository coachClientNoteRepository,
        CoachClientTaskRepository coachClientTaskRepository,
        CoachClientProgramRepository coachClientProgramRepository,
        WorkoutPlanRepository workoutPlanRepository
    ) {
        this.consultationRepository = consultationRepository;
        this.workoutSessionRepository = workoutSessionRepository;
        this.profileRepository = profileRepository;
        this.nutritionPlanRepository = nutritionPlanRepository;
        this.userRepository = userRepository;
        this.coachClientNoteRepository = coachClientNoteRepository;
        this.coachClientTaskRepository = coachClientTaskRepository;
        this.coachClientProgramRepository = coachClientProgramRepository;
        this.workoutPlanRepository = workoutPlanRepository;
    }

    @Transactional(readOnly = true)
    public CoachDashboardResponse getDashboard() {
        var consultations = consultationRepository.findAllWithUsersOrderByCreatedAtDesc();
        var completedSessions = workoutSessionRepository.findAllCompletedWithUserAndWorkout();

        Set<UUID> activeClientIds = consultations.stream()
            .map(item -> item.getRequesterUser().getId())
            .collect(Collectors.toSet());
        activeClientIds.addAll(completedSessions.stream().map(item -> item.getUser().getId()).collect(Collectors.toSet()));

        List<CoachDashboardResponse.CoachConsultationItem> consultationItems = consultations.stream()
            .map(item -> new CoachDashboardResponse.CoachConsultationItem(
                item.getId(),
                buildDisplayName(item.getRequesterUser().getId(), item.getRequesterUser().getEmail()),
                item.getRequesterUser().getEmail(),
                item.getCoachType(),
                item.getPreferredFormat(),
                item.getGoal(),
                item.getStatus(),
                item.getScheduledFor(),
                item.getCreatedAt()
            ))
            .toList();

        List<CoachDashboardResponse.CoachConsultationItem> scheduledItems = consultationItems.stream()
            .filter(item -> item.scheduledFor() != null || "SCHEDULED".equalsIgnoreCase(item.status()))
            .toList();

        List<CoachDashboardResponse.RecentWorkout> recentWorkouts = completedSessions.stream()
            .limit(8)
            .map(session -> new CoachDashboardResponse.RecentWorkout(
                session.getId(),
                buildDisplayName(session.getUser().getId(), session.getUser().getEmail()),
                session.getUser().getEmail(),
                session.getWorkoutPlan().getName(),
                session.getCompletedSets().stream().mapToInt(CompletedSetEntity::getRepsCompleted).sum(),
                session.getCompletedSets().stream()
                    .filter(set -> set.getQualityScore() != null)
                    .mapToInt(CompletedSetEntity::getQualityScore)
                    .average()
                    .orElse(0),
                session.getCompletedAt()
            ))
            .toList();

        CoachDashboardResponse.Stats stats = new CoachDashboardResponse.Stats(
            activeClientIds.size(),
            (int) consultations.stream().filter(item -> "PENDING".equalsIgnoreCase(item.getStatus())).count(),
            scheduledItems.size(),
            completedSessions.size()
        );

        return new CoachDashboardResponse(stats, recentWorkouts, consultationItems, scheduledItems);
    }

    @Transactional(readOnly = true)
    public List<CoachClientSummaryResponse> getClients() {
        var consultations = consultationRepository.findAllWithUsersOrderByCreatedAtDesc();
        var completedSessions = workoutSessionRepository.findAllCompletedWithUserAndWorkout();

        Map<UUID, List<ConsultationEntity>> consultationsByUser = consultations.stream()
            .collect(Collectors.groupingBy(item -> item.getRequesterUser().getId()));
        Map<UUID, List<WorkoutSessionEntity>> sessionsByUser = completedSessions.stream()
            .collect(Collectors.groupingBy(item -> item.getUser().getId()));

        Set<UUID> clientIds = consultationsByUser.keySet().stream().collect(Collectors.toSet());
        clientIds.addAll(sessionsByUser.keySet());

        return clientIds.stream()
            .map(userId -> toClientSummary(userId, consultationsByUser.getOrDefault(userId, List.of()), sessionsByUser.getOrDefault(userId, List.of())))
            .sorted((a, b) -> {
                java.time.OffsetDateTime left = a.lastWorkoutAt();
                java.time.OffsetDateTime right = b.lastWorkoutAt();
                if (left == null && right == null) return a.clientName().compareToIgnoreCase(b.clientName());
                if (left == null) return 1;
                if (right == null) return -1;
                return right.compareTo(left);
            })
            .toList();
    }

    @Transactional(readOnly = true)
    public CoachClientDetailResponse getClient(UUID userId) {
        userRepository.findById(userId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.client_not_found"));

        List<ConsultationEntity> consultations = consultationRepository.findByRequesterUserIdWithUsersOrderByCreatedAtDesc(userId);
        List<WorkoutSessionEntity> sessions = workoutSessionRepository.findCompletedWithWorkoutAndSetsByUserId(userId);

        CoachClientSummaryResponse client = toClientSummary(userId, consultations, sessions);
        List<ConsultationResponse> consultationResponses = consultations.stream().map(this::toConsultationResponse).toList();
        List<CoachClientDetailResponse.ClientWorkoutItem> recentWorkouts = sessions.stream()
            .limit(12)
            .map(session -> new CoachClientDetailResponse.ClientWorkoutItem(
                session.getId(),
                session.getWorkoutPlan().getName(),
                session.getCompletedSets().stream().mapToInt(CompletedSetEntity::getRepsCompleted).sum(),
                session.getCompletedSets().stream()
                    .filter(set -> set.getQualityScore() != null)
                    .mapToInt(CompletedSetEntity::getQualityScore)
                    .average()
                    .orElse(0),
                session.getCompletedAt()
            ))
            .toList();

        List<NutritionPlanResponse> nutritionHistory = nutritionPlanRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
            .map(plan -> new NutritionPlanResponse(
                plan.getId(),
                plan.getGender(),
                plan.getAge(),
                plan.getHeightCm(),
                plan.getWeightKg(),
                plan.getActivityLevel(),
                plan.getGoal(),
                plan.getCalories(),
                plan.getProtein(),
                plan.getCarbs(),
                plan.getFats(),
                plan.isActive(),
                plan.getCreatedAt()
            ))
            .toList();

        List<CoachClientProgramResponse> programs = coachClientProgramRepository.findByClientUserIdOrderByAssignedAtDesc(userId).stream()
            .map(program -> new CoachClientProgramResponse(
                program.getId(),
                program.getCoachUser().getId(),
                program.getClientUser().getId(),
                program.getWorkoutPlan().getId(),
                program.getWorkoutPlan().getName(),
                program.getStatus(),
                program.getNotes(),
                program.getStartsAt(),
                program.getEndsAt(),
                program.getAssignedAt()
            ))
            .toList();

        List<CoachClientNoteResponse> notes = coachClientNoteRepository.findByClientUserIdOrderByCreatedAtDesc(userId).stream()
            .map(note -> new CoachClientNoteResponse(
                note.getId(),
                note.getCoachUser().getId(),
                note.getClientUser().getId(),
                note.getTitle(),
                note.getBody(),
                note.getCreatedAt(),
                note.getUpdatedAt()
            ))
            .toList();

        List<CoachClientTaskResponse> tasks = coachClientTaskRepository.findByClientUserIdOrderByCreatedAtDesc(userId).stream()
            .map(task -> new CoachClientTaskResponse(
                task.getId(),
                task.getCoachUser().getId(),
                task.getClientUser().getId(),
                task.getTitle(),
                task.getDescription(),
                task.getStatus(),
                task.getDueAt(),
                task.getCreatedAt(),
                task.getUpdatedAt()
            ))
            .toList();

        return new CoachClientDetailResponse(client, consultationResponses, recentWorkouts, nutritionHistory, programs, notes, tasks);
    }

    @Transactional(readOnly = true)
    public List<CoachClientProgramResponse> getClientPrograms(UUID clientUserId) {
        userRepository.findById(clientUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.client_not_found"));

        return coachClientProgramRepository.findByClientUserIdOrderByAssignedAtDesc(clientUserId).stream()
            .map(program -> new CoachClientProgramResponse(
                program.getId(),
                program.getCoachUser().getId(),
                program.getClientUser().getId(),
                program.getWorkoutPlan().getId(),
                program.getWorkoutPlan().getName(),
                program.getStatus(),
                program.getNotes(),
                program.getStartsAt(),
                program.getEndsAt(),
                program.getAssignedAt()
            ))
            .toList();
    }

    @Transactional
    public CoachClientProgramResponse createClientProgram(UUID coachUserId, UUID clientUserId, CoachClientProgramCreateRequest request) {
        var coachUser = userRepository.findById(coachUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.coach_not_found"));
        var clientUser = userRepository.findById(clientUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.client_not_found"));

        WorkoutPlanEntity plan = workoutPlanRepository.findById(request.workoutPlanId())
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.workout_plan_not_found"));

        boolean coachCanAssign = plan.isPublic() || (plan.getUser() != null && plan.getUser().getId().equals(coachUserId));
        if (!coachCanAssign) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.cannot_assign_workout_plan");
        }

        coachClientProgramRepository.archiveActivePrograms(clientUserId);

        CoachClientProgramEntity program = new CoachClientProgramEntity();
        program.setCoachUser(coachUser);
        program.setClientUser(clientUser);
        program.setWorkoutPlan(plan);
        program.setStatus("ACTIVE");
        program.setNotes(request.notes());
        program.setStartsAt(request.startsAt());
        program.setEndsAt(request.endsAt());
        program = coachClientProgramRepository.save(program);

        return new CoachClientProgramResponse(
            program.getId(),
            coachUserId,
            clientUserId,
            plan.getId(),
            plan.getName(),
            program.getStatus(),
            program.getNotes(),
            program.getStartsAt(),
            program.getEndsAt(),
            program.getAssignedAt()
        );
    }

    @Transactional
    public CoachClientNoteResponse createClientNote(UUID coachUserId, UUID clientUserId, com.aigympro.backend.coach.dto.CoachClientNoteCreateRequest request) {
        var coachUser = userRepository.findById(coachUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.coach_not_found"));
        var clientUser = userRepository.findById(clientUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.client_not_found"));

        CoachClientNoteEntity note = new CoachClientNoteEntity();
        note.setCoachUser(coachUser);
        note.setClientUser(clientUser);
        note.setTitle(request.title().trim());
        note.setBody(request.body().trim());
        note = coachClientNoteRepository.save(note);

        return new CoachClientNoteResponse(note.getId(), coachUserId, clientUserId, note.getTitle(), note.getBody(), note.getCreatedAt(), note.getUpdatedAt());
    }

    @Transactional
    public CoachClientTaskResponse createClientTask(UUID coachUserId, UUID clientUserId, com.aigympro.backend.coach.dto.CoachClientTaskCreateRequest request) {
        var coachUser = userRepository.findById(coachUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.coach_not_found"));
        var clientUser = userRepository.findById(clientUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.client_not_found"));

        CoachClientTaskEntity task = new CoachClientTaskEntity();
        task.setCoachUser(coachUser);
        task.setClientUser(clientUser);
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setDueAt(request.dueAt());
        task = coachClientTaskRepository.save(task);

        return new CoachClientTaskResponse(task.getId(), coachUserId, clientUserId, task.getTitle(), task.getDescription(), task.getStatus(), task.getDueAt(), task.getCreatedAt(), task.getUpdatedAt());
    }

    @Transactional
    public CoachClientTaskResponse updateClientTask(UUID coachUserId, UUID taskId, com.aigympro.backend.coach.dto.CoachClientTaskUpdateRequest request) {
        CoachClientTaskEntity task = coachClientTaskRepository.findById(taskId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.task_not_found"));
        if (!task.getCoachUser().getId().equals(coachUserId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.forbidden");
        }
        if (request.title() != null) task.setTitle(request.title().trim());
        if (request.description() != null) task.setDescription(request.description());
        if (request.status() != null) task.setStatus(request.status().trim().toUpperCase());
        if (request.dueAt() != null) task.setDueAt(request.dueAt());
        task = coachClientTaskRepository.save(task);
        return new CoachClientTaskResponse(task.getId(), task.getCoachUser().getId(), task.getClientUser().getId(), task.getTitle(), task.getDescription(), task.getStatus(), task.getDueAt(), task.getCreatedAt(), task.getUpdatedAt());
    }

    private CoachClientSummaryResponse toClientSummary(
        UUID userId,
        List<ConsultationEntity> consultations,
        List<WorkoutSessionEntity> sessions
    ) {
        ProfileEntity profile = profileRepository.findByUserId(userId).orElse(null);
        String email = consultations.stream().findFirst().map(item -> item.getRequesterUser().getEmail())
            .orElseGet(() -> userRepository.findById(userId).map(user -> user.getEmail()).orElse("Unknown"));
        var latestPlan = nutritionPlanRepository.findFirstByUserIdAndActiveTrueOrderByCreatedAtDesc(userId).orElse(null);

        double averageQuality = sessions.stream()
            .flatMap(session -> session.getCompletedSets().stream())
            .filter(set -> set.getQualityScore() != null)
            .mapToInt(CompletedSetEntity::getQualityScore)
            .average()
            .orElse(0);

        return new CoachClientSummaryResponse(
            userId,
            buildDisplayName(userId, email),
            email,
            profile != null ? profile.getFitnessLevel() : null,
            profile != null ? profile.getPrimaryGoal() : null,
            (int) consultations.stream().filter(item -> !"RESOLVED".equalsIgnoreCase(item.getStatus()) && !"CANCELLED".equalsIgnoreCase(item.getStatus())).count(),
            (int) consultations.stream().filter(item -> "PENDING".equalsIgnoreCase(item.getStatus())).count(),
            sessions.size(),
            averageQuality,
            latestPlan != null ? latestPlan.getCalories() : null,
            latestPlan != null ? latestPlan.getGoal() : null,
            sessions.isEmpty() ? null : sessions.get(0).getCompletedAt()
        );
    }

    private ConsultationResponse toConsultationResponse(ConsultationEntity consultation) {
        ProfileEntity requesterProfile = profileRepository.findByUserId(consultation.getRequesterUser().getId()).orElse(null);
        ProfileEntity assignedProfile = consultation.getAssignedUser() == null
            ? null
            : profileRepository.findByUserId(consultation.getAssignedUser().getId()).orElse(null);

        return new ConsultationResponse(
            consultation.getId(),
            consultation.getRequesterUser().getId(),
            consultation.getRequesterUser().getEmail(),
            buildDisplayName(requesterProfile, consultation.getRequesterUser().getEmail()),
            consultation.getAssignedUser() != null ? consultation.getAssignedUser().getId() : null,
            consultation.getAssignedUser() != null ? consultation.getAssignedUser().getEmail() : null,
            buildDisplayName(assignedProfile, consultation.getAssignedUser() != null ? consultation.getAssignedUser().getEmail() : null),
            consultation.getAssignedRole(),
            consultation.getCoachType(),
            consultation.getPreferredFormat(),
            consultation.getGoal(),
            consultation.getNotes(),
            consultation.getStaffNotes(),
            consultation.getLastResponse(),
            consultation.getStatus(),
            consultation.getScheduledFor(),
            consultation.getCreatedAt(),
            consultation.getUpdatedAt()
        );
    }

    private String buildDisplayName(UUID userId, String fallbackEmail) {
        ProfileEntity profile = profileRepository.findByUserId(userId).orElse(null);
        if (profile != null) {
            String fullName = ((profile.getFirstName() == null ? "" : profile.getFirstName()) + " " +
                (profile.getLastName() == null ? "" : profile.getLastName())).trim();
            if (!fullName.isBlank()) {
                return fullName;
            }
        }

        return fallbackEmail;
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
