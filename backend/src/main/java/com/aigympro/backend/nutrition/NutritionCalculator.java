package com.aigympro.backend.nutrition;

import com.aigympro.backend.nutrition.dto.CalculateNutritionPlanRequest;

import java.util.Locale;

public final class NutritionCalculator {

    private NutritionCalculator() {}

    public record Macros(int proteinGrams, int carbsGrams, int fatsGrams) {}

    public static int calculateCalories(CalculateNutritionPlanRequest request) {
        double weightKg = request.weightKg().doubleValue();
        double heightCm = request.heightCm();
        double age = request.age();

        double bmr = "male".equalsIgnoreCase(request.gender())
            ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
            : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;

        double multiplier = activityMultiplier(normalizeKey(request.activityLevel()));
        double tdee = bmr * multiplier;
        double target = applyGoalAdjustment(tdee, normalizeKey(request.goal()));
        return (int) Math.round(target);
    }

    public static Macros calculateMacros(int calories, double weightKg, String goalRaw) {
        String goal = normalizeKey(goalRaw);

        // Evidence-based-ish defaults; keep protein/fat anchored to bodyweight so values stay sane.
        double proteinPerKg = switch (goal) {
            case "cut" -> 2.2;
            case "bulk" -> 2.0;
            default -> 1.8; // maintain/unknown
        };

        double fatPerKg = switch (goal) {
            case "cut" -> 0.9;
            case "bulk" -> 0.9;
            default -> 0.8;
        };

        int proteinG = (int) Math.round(weightKg * proteinPerKg);
        int fatG = (int) Math.round(weightKg * fatPerKg);
        int minFatG = (int) Math.round(weightKg * 0.6);
        if (fatG < minFatG) fatG = minFatG;

        int remaining = calories - proteinG * 4 - fatG * 9;
        if (remaining < 0) {
            // If calories are too low for the chosen anchors, reduce fat down to min and recompute.
            fatG = minFatG;
            remaining = calories - proteinG * 4 - fatG * 9;
        }

        int carbsG = Math.max(0, (int) Math.round(remaining / 4.0));
        return new Macros(proteinG, carbsG, fatG);
    }

    static String normalizeKey(String value) {
        if (value == null) return "";
        String v = value.trim().toLowerCase(Locale.ROOT);
        v = v.replace('_', '-').replace(' ', '-');
        while (v.contains("--")) v = v.replace("--", "-");
        return v;
    }

    static double activityMultiplier(String activity) {
        return switch (activity) {
            case "sedentary" -> 1.2;
            case "light" -> 1.375;
            case "moderate" -> 1.55;
            case "active" -> 1.725;
            // UI value is "very-active", but 1.9 is typically "extra active" in common tables.
            case "very-active" -> 1.725;
            case "extra-active" -> 1.9;
            default -> 1.2;
        };
    }

    static double applyGoalAdjustment(double tdee, String goal) {
        return switch (goal) {
            case "cut" -> tdee - 300.0;
            case "bulk" -> tdee + 200.0;
            default -> tdee;
        };
    }
}
