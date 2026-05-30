package com.aigympro.backend.nutrition;

import com.aigympro.backend.nutrition.dto.CalculateNutritionPlanRequest;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class NutritionCalculatorTest {

    @Test
    void calories_male_20_184_65_veryActive_bulk_isReasonable() {
        CalculateNutritionPlanRequest req = new CalculateNutritionPlanRequest(
            "male",
            20,
            184,
            new BigDecimal("65"),
            "very-active",
            "bulk"
        );

        int calories = NutritionCalculator.calculateCalories(req);
        // BMR 1705 * 1.725 = 2941 -> bulk +200 => 3141
        assertEquals(3141, calories);
    }

    @Test
    void macros_areBodyweightAnchored_andCalorieConsistent() {
        int calories = 3141;
        NutritionCalculator.Macros macros = NutritionCalculator.calculateMacros(calories, 65.0, "bulk");

        assertEquals(130, macros.proteinGrams()); // 2.0 g/kg
        assertEquals(59, macros.fatsGrams());     // 0.9 g/kg rounded

        int computedCalories = macros.proteinGrams() * 4 + macros.carbsGrams() * 4 + macros.fatsGrams() * 9;
        assertTrue(Math.abs(computedCalories - calories) <= 8, "calories drift too high: " + computedCalories);
    }
}
