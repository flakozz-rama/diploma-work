package com.aigympro.backend.nutrition.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AiNutritionSessionRepository extends JpaRepository<AiNutritionSessionEntity, UUID> {
    List<AiNutritionSessionEntity> findByUserIdOrderByUpdatedAtDesc(UUID userId);
}
