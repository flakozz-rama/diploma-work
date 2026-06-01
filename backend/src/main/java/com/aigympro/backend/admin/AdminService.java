package com.aigympro.backend.admin;

import com.aigympro.backend.admin.dto.*;
import com.aigympro.backend.auth.*;
import com.aigympro.backend.consultation.ConsultationRepository;
import com.aigympro.backend.consultation.ConsultationMessageRepository;
import com.aigympro.backend.nutrition.NutritionDiaryEntryRepository;
import com.aigympro.backend.nutrition.NutritionPlanRepository;
import com.aigympro.backend.profile.ProfileEntity;
import com.aigympro.backend.profile.ProfileRepository;
import com.aigympro.backend.storage.StorageService;
import com.aigympro.backend.workout.WorkoutPlanEntity;
import com.aigympro.backend.workout.WorkoutPlanRepository;
import com.aigympro.backend.i18n.LocalizedResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final RoleRepository roleRepository;
    private final ProfileRepository profileRepository;
    private final WorkoutPlanRepository workoutPlanRepository;
    private final ConsultationRepository consultationRepository;
    private final ConsultationMessageRepository consultationMessageRepository;
    private final NutritionPlanRepository nutritionPlanRepository;
    private final NutritionDiaryEntryRepository nutritionDiaryEntryRepository;
    private final StorageService storageService;

    public AdminService(
        UserRepository userRepository,
        UserRoleRepository userRoleRepository,
        RoleRepository roleRepository,
        ProfileRepository profileRepository,
        WorkoutPlanRepository workoutPlanRepository,
        ConsultationRepository consultationRepository,
        ConsultationMessageRepository consultationMessageRepository,
        NutritionPlanRepository nutritionPlanRepository,
        NutritionDiaryEntryRepository nutritionDiaryEntryRepository,
        StorageService storageService
    ) {
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.roleRepository = roleRepository;
        this.profileRepository = profileRepository;
        this.workoutPlanRepository = workoutPlanRepository;
        this.consultationRepository = consultationRepository;
        this.consultationMessageRepository = consultationMessageRepository;
        this.nutritionPlanRepository = nutritionPlanRepository;
        this.nutritionDiaryEntryRepository = nutritionDiaryEntryRepository;
        this.storageService = storageService;
    }

    @Transactional(readOnly = true)
    public List<AdminUserResponse> getUsers() {
        return userRepository.findAll().stream()
            .map(user -> {
                ProfileEntity profile = profileRepository.findByUserId(user.getId()).orElse(null);
                List<String> roles = userRoleRepository.findByUserId(user.getId()).stream()
                    .map(link -> roleRepository.findById(link.getRoleId()).map(RoleEntity::getCode).orElse("?"))
                    .toList();

                String firstName = profile != null ? profile.getFirstName() : null;
                String lastName = profile != null ? profile.getLastName() : null;
                String fullName = buildFullName(firstName, lastName, user.getEmail());

                return new AdminUserResponse(
                    user.getId(),
                    user.getEmail(),
                    firstName,
                    lastName,
                    fullName,
                    user.getStatus(),
                    roles,
                    user.getCreatedAt()
                );
            })
            .toList();
    }

    @Transactional
    public AdminUserResponse updateUserStatus(UUID userId, String status) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));
        user.setStatus(status.toUpperCase(Locale.ROOT));
        userRepository.save(user);
        return getUsers().stream()
            .filter(item -> item.id().equals(userId))
            .findFirst()
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));
    }

    @Transactional
    public AdminUserResponse updateUserRoles(UUID userId, List<String> roles) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        List<UserRoleEntity> existingLinks = new ArrayList<>(userRoleRepository.findByUserId(userId));
        userRoleRepository.deleteAll(existingLinks);

        for (String roleCode : roles) {
            RoleEntity role = roleRepository.findByCode(roleCode.toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.role_not_found", null, roleCode));
            UserRoleEntity link = new UserRoleEntity();
            link.setUserId(user.getId());
            link.setRoleId(role.getId());
            userRoleRepository.save(link);
        }

        return getUsers().stream()
            .filter(item -> item.id().equals(userId))
            .findFirst()
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));
    }

    @Transactional(readOnly = true)
    public List<AdminWorkoutResponse> getWorkouts() {
        return workoutPlanRepository.findAllWithCreator().stream()
            .map(this::toWorkoutResponse)
            .toList();
    }

    @Transactional
    public AdminWorkoutResponse updateWorkoutVisibility(UUID workoutId, boolean isPublic) {
        WorkoutPlanEntity workout = workoutPlanRepository.findById(workoutId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.workout_not_found"));
        workout.setPublic(isPublic);
        return toWorkoutResponse(workoutPlanRepository.save(workout));
    }

    @Transactional
    public void deleteWorkout(UUID workoutId) {
        WorkoutPlanEntity workout = workoutPlanRepository.findById(workoutId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.workout_not_found"));
        workoutPlanRepository.delete(workout);
    }

    @Transactional(readOnly = true)
    public List<AdminConsultationResponse> getConsultations() {
        return consultationRepository.findAllWithUsersOrderByCreatedAtDesc().stream()
            .map(item -> {
                ProfileEntity requesterProfile = profileRepository.findByUserId(item.getRequesterUser().getId()).orElse(null);
                ProfileEntity assignedProfile = item.getAssignedUser() == null ? null : profileRepository.findByUserId(item.getAssignedUser().getId()).orElse(null);
                return new AdminConsultationResponse(
                    item.getId(),
                    buildFullName(requesterProfile == null ? null : requesterProfile.getFirstName(), requesterProfile == null ? null : requesterProfile.getLastName(), item.getRequesterUser().getEmail()),
                    item.getRequesterUser().getEmail(),
                    item.getAssignedUser() == null ? null : buildFullName(assignedProfile == null ? null : assignedProfile.getFirstName(), assignedProfile == null ? null : assignedProfile.getLastName(), item.getAssignedUser().getEmail()),
                    item.getAssignedRole(),
                    item.getCoachType(),
                    item.getPreferredFormat(),
                    item.getGoal(),
                    item.getStatus(),
                    item.getScheduledFor(),
                    item.getCreatedAt()
                );
            })
            .toList();
    }

    @Transactional
    public AdminConsultationResponse updateConsultationStatus(UUID consultationId, String status) {
        var consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
        consultation.setStatus(status.toUpperCase(Locale.ROOT));
        consultationRepository.save(consultation);
        return getConsultations().stream()
            .filter(item -> item.id().equals(consultationId))
            .findFirst()
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
    }

    @Transactional(readOnly = true)
    public List<AdminNutritionPlanResponse> getNutritionPlans() {
        return nutritionPlanRepository.findAll().stream()
            .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
            .map(plan -> {
                var user = plan.getUser();
                ProfileEntity profile = profileRepository.findByUserId(user.getId()).orElse(null);
                return new AdminNutritionPlanResponse(
                    plan.getId(),
                    user.getId(),
                    buildFullName(profile == null ? null : profile.getFirstName(), profile == null ? null : profile.getLastName(), user.getEmail()),
                    user.getEmail(),
                    plan.getGoal(),
                    plan.getCalories(),
                    plan.getProtein(),
                    plan.getCarbs(),
                    plan.getFats(),
                    plan.isActive(),
                    plan.getCreatedAt()
                );
            })
            .toList();
    }

    @Transactional
    public void deleteNutritionPlan(UUID nutritionPlanId) {
        var plan = nutritionPlanRepository.findById(nutritionPlanId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.nutrition_plan_not_found"));
        nutritionPlanRepository.delete(plan);
    }

    @Transactional(readOnly = true)
    public List<AdminConsultationMessageResponse> getConsultationMessages(UUID consultationId) {
        var consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));

        return consultationMessageRepository.findByConsultationIdOrderByCreatedAtAsc(consultationId).stream()
            .map(message -> {
                var author = message.getAuthorUser();
                ProfileEntity authorProfile = author == null ? null : profileRepository.findByUserId(author.getId()).orElse(null);
                String authorName = author == null
                    ? "Unknown"
                    : buildFullName(
                        authorProfile == null ? null : authorProfile.getFirstName(),
                        authorProfile == null ? null : authorProfile.getLastName(),
                        author.getEmail()
                    );
                return new AdminConsultationMessageResponse(
                    message.getId(),
                    consultationId,
                    author == null ? null : author.getId(),
                    message.getAuthorRole(),
                    authorName,
                    message.getMessageText(),
                    message.getAttachmentUrl(),
                    message.getAttachmentKey(),
                    message.getCreatedAt()
                );
            })
            .toList();
    }

    @Transactional
    public void deleteConsultationMessage(UUID messageId, boolean deleteAttachment) {
        var message = consultationMessageRepository.findById(messageId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.message_not_found"));

        String attachmentKey = message.getAttachmentKey();
        consultationMessageRepository.delete(message);

        if (deleteAttachment && attachmentKey != null && !attachmentKey.isBlank()) {
            storageService.deleteObject(attachmentKey);
        }
    }

    @Transactional(readOnly = true)
    public List<AdminNutritionDiaryEntryResponse> getNutritionDiaryEntries() {
        return nutritionDiaryEntryRepository.findAll().stream()
            .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
            .map(entry -> {
                var user = entry.getUser();
                ProfileEntity profile = profileRepository.findByUserId(user.getId()).orElse(null);
                String userName = buildFullName(profile == null ? null : profile.getFirstName(), profile == null ? null : profile.getLastName(), user.getEmail());
                return new AdminNutritionDiaryEntryResponse(
                    entry.getId(),
                    user.getId(),
                    userName,
                    user.getEmail(),
                    entry.getEntryDate(),
                    entry.getMealType(),
                    entry.getTitle(),
                    entry.getCalories(),
                    entry.getProtein(),
                    entry.getCarbs(),
                    entry.getFats(),
                    entry.getNotes(),
                    entry.getCreatedAt()
                );
            })
            .toList();
    }

    @Transactional
    public void deleteNutritionDiaryEntry(UUID entryId) {
        var entry = nutritionDiaryEntryRepository.findById(entryId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.nutrition_diary_entry_not_found"));
        nutritionDiaryEntryRepository.delete(entry);
    }

    @Transactional
    public void deleteFile(String key) {
        storageService.deleteObject(key);
    }

    private AdminWorkoutResponse toWorkoutResponse(WorkoutPlanEntity workout) {
        String creatorEmail = workout.getUser() != null ? workout.getUser().getEmail() : "System";
        ProfileEntity creatorProfile = workout.getUser() == null ? null : profileRepository.findByUserId(workout.getUser().getId()).orElse(null);
        String creatorName = creatorProfile == null
            ? creatorEmail
            : buildFullName(creatorProfile.getFirstName(), creatorProfile.getLastName(), creatorEmail);

        return new AdminWorkoutResponse(
            workout.getId(),
            workout.getName(),
            workout.getCategory(),
            workout.getDifficulty(),
            workout.isPublic(),
            creatorName,
            creatorEmail,
            workout.getCreatedAt()
        );
    }

    private String buildFullName(String firstName, String lastName, String fallback) {
        String fullName = ((firstName == null ? "" : firstName) + " " + (lastName == null ? "" : lastName)).trim();
        return fullName.isBlank() ? fallback : fullName;
    }
}
