package com.aigympro.backend.nutrition;

import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.nutrition.dto.CalculateNutritionPlanRequest;
import com.aigympro.backend.nutrition.dto.NutritionDiaryEntryCreateRequest;
import com.aigympro.backend.nutrition.dto.NutritionDiaryEntryResponse;
import com.aigympro.backend.nutrition.dto.NutritionDiarySummaryResponse;
import com.aigympro.backend.nutrition.dto.NutritionMealPlanGenerateRequest;
import com.aigympro.backend.nutrition.dto.NutritionMealPlanGenerateResponse;
import com.aigympro.backend.nutrition.dto.NutritionOverviewResponse;
import com.aigympro.backend.nutrition.dto.NutritionPlanResponse;
import com.aigympro.backend.profile.ProfileEntity;
import com.aigympro.backend.profile.ProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class NutritionService {

    private final NutritionPlanRepository nutritionPlanRepository;
    private final NutritionDiaryEntryRepository nutritionDiaryEntryRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;

    public NutritionService(
        NutritionPlanRepository nutritionPlanRepository,
        NutritionDiaryEntryRepository nutritionDiaryEntryRepository,
        UserRepository userRepository,
        ProfileRepository profileRepository
    ) {
        this.nutritionPlanRepository = nutritionPlanRepository;
        this.nutritionDiaryEntryRepository = nutritionDiaryEntryRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional(readOnly = true)
    public NutritionOverviewResponse getOverview(UUID userId) {
        List<NutritionPlanResponse> history = nutritionPlanRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
            .map(this::toResponse)
            .toList();

        NutritionPlanResponse currentPlan = history.stream().filter(NutritionPlanResponse::active).findFirst().orElse(null);
        List<NutritionDiarySummaryResponse> diary = nutritionDiaryEntryRepository
            .findByUserIdAndEntryDateBetweenOrderByEntryDateDescCreatedAtDesc(
                userId,
                java.time.LocalDate.now().minusDays(6),
                java.time.LocalDate.now()
            )
            .stream()
            .collect(java.util.stream.Collectors.groupingBy(
                NutritionDiaryEntryEntity::getEntryDate,
                java.util.LinkedHashMap::new,
                java.util.stream.Collectors.toList()
            ))
            .entrySet()
            .stream()
            .map(entry -> new NutritionDiarySummaryResponse(
                entry.getKey(),
                entry.getValue().stream().mapToInt(NutritionDiaryEntryEntity::getCalories).sum(),
                entry.getValue().stream().mapToInt(NutritionDiaryEntryEntity::getProtein).sum(),
                entry.getValue().stream().mapToInt(NutritionDiaryEntryEntity::getCarbs).sum(),
                entry.getValue().stream().mapToInt(NutritionDiaryEntryEntity::getFats).sum(),
                entry.getValue().stream().map(this::toDiaryEntryResponse).toList()
            ))
            .toList();
        return new NutritionOverviewResponse(currentPlan, history, diary);
    }

    @Transactional
    public NutritionPlanResponse calculateAndSave(UUID userId, CalculateNutritionPlanRequest request) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        nutritionPlanRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
            .filter(NutritionPlanEntity::isActive)
            .forEach(plan -> {
                plan.setActive(false);
                nutritionPlanRepository.save(plan);
            });

        NutritionPlanEntity plan = new NutritionPlanEntity();
        plan.setUser(user);
        plan.setGender(request.gender().trim().toLowerCase());
        plan.setAge(request.age());
        plan.setHeightCm(request.heightCm());
        plan.setWeightKg(request.weightKg().setScale(2, RoundingMode.HALF_UP));
        plan.setActivityLevel(request.activityLevel().trim().toLowerCase());
        plan.setGoal(request.goal().trim().toLowerCase());

        int calories = calculateCalories(request);
        int protein = Math.round((calories * 0.30f) / 4f);
        int fats = Math.round((calories * 0.25f) / 9f);
        int carbs = Math.round((calories * 0.45f) / 4f);

        plan.setCalories(calories);
        plan.setProtein(protein);
        plan.setCarbs(carbs);
        plan.setFats(fats);
        plan.setActive(true);

        NutritionPlanEntity saved = nutritionPlanRepository.save(plan);
        syncProfile(userId, request, calories, protein, carbs, fats);
        return toResponse(saved);
    }

    @Transactional
    public NutritionDiaryEntryResponse addDiaryEntry(UUID userId, NutritionDiaryEntryCreateRequest request) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        NutritionDiaryEntryEntity entry = new NutritionDiaryEntryEntity();
        entry.setUser(user);
        entry.setNutritionPlan(nutritionPlanRepository.findFirstByUserIdAndActiveTrueOrderByCreatedAtDesc(userId).orElse(null));
        entry.setEntryDate(request.entryDate());
        entry.setMealType(request.mealType().trim().toLowerCase());
        entry.setTitle(request.title().trim());
        entry.setCalories(request.calories());
        entry.setProtein(request.protein());
        entry.setCarbs(request.carbs());
        entry.setFats(request.fats());
        entry.setNotes(request.notes());

        return toDiaryEntryResponse(nutritionDiaryEntryRepository.save(entry));
    }

    @Transactional
    public NutritionMealPlanGenerateResponse generateMealPlan(UUID userId, NutritionMealPlanGenerateRequest request) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        NutritionPlanEntity currentPlan = nutritionPlanRepository.findFirstByUserIdAndActiveTrueOrderByCreatedAtDesc(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "No active nutrition plan"));

        LocalDate date = request.entryDate();
        boolean overwrite = request.overwrite() != null && request.overwrite();

        List<NutritionDiaryEntryEntity> existing = nutritionDiaryEntryRepository.findByUserIdAndEntryDateOrderByCreatedAtAsc(userId, date);
        if (!existing.isEmpty() && !overwrite) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Diary entries already exist for this date");
        }
        if (!existing.isEmpty()) {
            nutritionDiaryEntryRepository.deleteAll(existing);
        }

        int calories = currentPlan.getCalories();
        int protein = currentPlan.getProtein();
        int carbs = currentPlan.getCarbs();
        int fats = currentPlan.getFats();

        List<String> mealTypes = List.of("breakfast", "lunch", "dinner", "snack");
        double[] ratios = new double[] {0.25, 0.35, 0.30, 0.10};

        int[] calSplit = splitInt(calories, ratios);
        int[] proteinSplit = splitInt(protein, ratios);
        int[] carbsSplit = splitInt(carbs, ratios);
        int[] fatsSplit = splitInt(fats, ratios);

        List<NutritionDiaryEntryResponse> created = java.util.stream.IntStream.range(0, mealTypes.size())
            .mapToObj(index -> {
                String mealType = mealTypes.get(index);
                NutritionDiaryEntryEntity entry = new NutritionDiaryEntryEntity();
                entry.setUser(user);
                entry.setNutritionPlan(currentPlan);
                entry.setEntryDate(date);
                entry.setMealType(mealType);
                entry.setTitle("Meal plan: " + mealType.substring(0, 1).toUpperCase() + mealType.substring(1));
                entry.setCalories(calSplit[index]);
                entry.setProtein(proteinSplit[index]);
                entry.setCarbs(carbsSplit[index]);
                entry.setFats(fatsSplit[index]);
                entry.setNotes("Auto-generated daily meal structure.");
                return toDiaryEntryResponse(nutritionDiaryEntryRepository.save(entry));
            })
            .toList();

        return new NutritionMealPlanGenerateResponse(date, calories, protein, carbs, fats, created);
    }

    private void syncProfile(
        UUID userId,
        CalculateNutritionPlanRequest request,
        int calories,
        int protein,
        int carbs,
        int fats
    ) {
        ProfileEntity profile = profileRepository.findByUserId(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));

        profile.setGender(request.gender().trim().toLowerCase());
        profile.setHeightCm(request.heightCm());
        profile.setWeightKg(request.weightKg().setScale(2, RoundingMode.HALF_UP));
        profile.setActivityLevel(request.activityLevel().trim().toLowerCase());
        profile.setNutritionGoal(request.goal().trim().toLowerCase());
        profile.setNutritionAge(request.age());
        profile.setNutritionCalories(calories);
        profile.setNutritionProtein(protein);
        profile.setNutritionCarbs(carbs);
        profile.setNutritionFats(fats);
        profileRepository.save(profile);
    }

    private int calculateCalories(CalculateNutritionPlanRequest request) {
        double weight = request.weightKg().doubleValue();
        double height = request.heightCm();
        double age = request.age();

        double bmr = "male".equalsIgnoreCase(request.gender())
            ? 10 * weight + 6.25 * height - 5 * age + 5
            : 10 * weight + 6.25 * height - 5 * age - 161;

        double multiplier = switch (request.activityLevel().trim().toLowerCase()) {
            case "sedentary" -> 1.2;
            case "light" -> 1.375;
            case "moderate" -> 1.55;
            case "active" -> 1.725;
            case "very-active" -> 1.9;
            default -> 1.2;
        };

        double tdee = bmr * multiplier;
        switch (request.goal().trim().toLowerCase()) {
            case "cut" -> tdee *= 0.85;
            case "bulk" -> tdee *= 1.10;
            default -> {
            }
        }

        return (int) Math.round(tdee);
    }

    private NutritionPlanResponse toResponse(NutritionPlanEntity plan) {
        return new NutritionPlanResponse(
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
        );
    }

    private NutritionDiaryEntryResponse toDiaryEntryResponse(NutritionDiaryEntryEntity entry) {
        return new NutritionDiaryEntryResponse(
            entry.getId(),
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
    }

    private int[] splitInt(int total, double[] ratios) {
        int[] result = new int[ratios.length];
        int sum = 0;
        for (int i = 0; i < ratios.length; i++) {
            result[i] = (int) Math.floor(total * ratios[i]);
            sum += result[i];
        }
        int remainder = total - sum;
        int i = 0;
        while (remainder > 0) {
            result[i % result.length] += 1;
            remainder--;
            i++;
        }
        return result;
    }
}
