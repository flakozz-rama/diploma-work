package com.aigympro.backend.admin;

import com.aigympro.backend.admin.dto.*;
import com.aigympro.backend.auth.AuthUtils;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/users")
    public List<AdminUserResponse> getUsers(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.getUsers();
    }

    @PatchMapping("/users/{id}/status")
    public AdminUserResponse updateUserStatus(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody AdminUserStatusUpdateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.updateUserStatus(id, request.status());
    }

    @PatchMapping("/users/{id}/roles")
    public AdminUserResponse updateUserRoles(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody AdminUserRolesUpdateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.updateUserRoles(id, request.roles());
    }

    @GetMapping("/workouts")
    public List<AdminWorkoutResponse> getWorkouts(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.getWorkouts();
    }

    @PatchMapping("/workouts/{id}/visibility")
    public AdminWorkoutResponse updateWorkoutVisibility(
        Authentication auth,
        @PathVariable UUID id,
        @RequestBody AdminWorkoutVisibilityUpdateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.updateWorkoutVisibility(id, request.isPublic());
    }

    @DeleteMapping("/workouts/{id}")
    public ResponseEntity<Void> deleteWorkout(Authentication auth, @PathVariable UUID id) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        adminService.deleteWorkout(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/consultations")
    public List<AdminConsultationResponse> getConsultations(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.getConsultations();
    }

    @PatchMapping("/consultations/{id}/status")
    public AdminConsultationResponse updateConsultationStatus(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody AdminConsultationStatusUpdateRequest request
    ) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.updateConsultationStatus(id, request.status());
    }

    @GetMapping("/nutrition-plans")
    public List<AdminNutritionPlanResponse> getNutritionPlans(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.getNutritionPlans();
    }

    @DeleteMapping("/nutrition-plans/{id}")
    public ResponseEntity<Void> deleteNutritionPlan(Authentication auth, @PathVariable UUID id) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        adminService.deleteNutritionPlan(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/consultations/{id}/messages")
    public List<AdminConsultationMessageResponse> getConsultationMessages(Authentication auth, @PathVariable UUID id) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.getConsultationMessages(id);
    }

    @DeleteMapping("/messages/{id}")
    public ResponseEntity<Void> deleteConsultationMessage(
        Authentication auth,
        @PathVariable UUID id,
        @RequestParam(value = "deleteAttachment", defaultValue = "false") boolean deleteAttachment
    ) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        adminService.deleteConsultationMessage(id, deleteAttachment);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/nutrition-diary")
    public List<AdminNutritionDiaryEntryResponse> getNutritionDiary(Authentication auth) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        return adminService.getNutritionDiaryEntries();
    }

    @DeleteMapping("/nutrition-diary/{id}")
    public ResponseEntity<Void> deleteNutritionDiary(Authentication auth, @PathVariable UUID id) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        adminService.deleteNutritionDiaryEntry(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/files")
    public ResponseEntity<Void> deleteFile(Authentication auth, @RequestParam("key") String key) {
        AuthUtils.requireAnyRole(auth, "ADMIN");
        adminService.deleteFile(key);
        return ResponseEntity.noContent().build();
    }
}
