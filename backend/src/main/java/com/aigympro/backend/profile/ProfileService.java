package com.aigympro.backend.profile;

import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.profile.dto.ProfileResponse;
import com.aigympro.backend.profile.dto.UpdateProfileRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class ProfileService {

    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;

    public ProfileService(ProfileRepository profileRepository, UserRepository userRepository) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getProfile(UUID userId) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        ProfileEntity profile = profileRepository.findByUserId(userId)
            .orElseGet(() -> {
                // Create empty profile if doesn't exist
                ProfileEntity newProfile = new ProfileEntity();
                newProfile.setUser(user);
                return newProfile;
            });

        return toResponse(user, profile);
    }

    @Transactional
    public ProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        ProfileEntity profile = profileRepository.findByUserId(userId)
            .orElseGet(() -> {
                ProfileEntity newProfile = new ProfileEntity();
                newProfile.setUser(user);
                return newProfile;
            });

        if (request.firstName() != null) {
            profile.setFirstName(request.firstName());
        }
        if (request.lastName() != null) {
            profile.setLastName(request.lastName());
        }
        if (request.avatarUrl() != null) {
            profile.setAvatarUrl(request.avatarUrl());
        }
        if (request.gender() != null) {
            profile.setGender(request.gender());
        }
        if (request.birthDate() != null) {
            profile.setBirthDate(request.birthDate());
        }
        if (request.heightCm() != null) {
            profile.setHeightCm(request.heightCm());
        }
        if (request.weightKg() != null) {
            profile.setWeightKg(request.weightKg());
        }
        if (request.fitnessLevel() != null) {
            profile.setFitnessLevel(request.fitnessLevel());
        }
        if (request.primaryGoal() != null) {
            profile.setPrimaryGoal(request.primaryGoal());
        }
        if (request.workoutsPerWeek() != null) {
            profile.setWorkoutsPerWeek(request.workoutsPerWeek());
        }
        if (request.targetWeightKg() != null) {
            profile.setTargetWeightKg(request.targetWeightKg());
        }
        if (request.goalNotes() != null) {
            profile.setGoalNotes(request.goalNotes());
        }
        if (request.activityLevel() != null) {
            profile.setActivityLevel(request.activityLevel());
        }
        if (request.nutritionGoal() != null) {
            profile.setNutritionGoal(request.nutritionGoal());
        }
        if (request.nutritionAge() != null) {
            profile.setNutritionAge(request.nutritionAge());
        }
        if (request.nutritionCalories() != null) {
            profile.setNutritionCalories(request.nutritionCalories());
        }
        if (request.nutritionProtein() != null) {
            profile.setNutritionProtein(request.nutritionProtein());
        }
        if (request.nutritionCarbs() != null) {
            profile.setNutritionCarbs(request.nutritionCarbs());
        }
        if (request.nutritionFats() != null) {
            profile.setNutritionFats(request.nutritionFats());
        }

        profileRepository.save(profile);

        return toResponse(user, profile);
    }

    private ProfileResponse toResponse(UserEntity user, ProfileEntity profile) {
        return new ProfileResponse(
            user.getId(),
            user.getEmail(),
            profile.getFirstName(),
            profile.getLastName(),
            profile.getAvatarUrl(),
            profile.getGender(),
            profile.getBirthDate(),
            profile.getHeightCm(),
            profile.getWeightKg(),
            profile.getFitnessLevel(),
            profile.getPrimaryGoal(),
            profile.getWorkoutsPerWeek(),
            profile.getTargetWeightKg(),
            profile.getGoalNotes(),
            profile.getActivityLevel(),
            profile.getNutritionGoal(),
            profile.getNutritionAge(),
            profile.getNutritionCalories(),
            profile.getNutritionProtein(),
            profile.getNutritionCarbs(),
            profile.getNutritionFats()
        );
    }
}
