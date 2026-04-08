package com.aigympro.backend.nutrition.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AiNutritionUsageRepository extends JpaRepository<AiNutritionUsageEntity, UUID> {
    List<AiNutritionUsageEntity> findBySessionIdOrderByCreatedAtAsc(UUID sessionId);
}
