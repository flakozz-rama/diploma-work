package com.aigympro.backend.nutrition;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NutritionPlanRepository extends JpaRepository<NutritionPlanEntity, UUID> {
    List<NutritionPlanEntity> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<NutritionPlanEntity> findFirstByUserIdAndActiveTrueOrderByCreatedAtDesc(UUID userId);
}
