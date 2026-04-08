package com.aigympro.backend.nutrition.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AiNutritionMessageRepository extends JpaRepository<AiNutritionMessageEntity, UUID> {
    List<AiNutritionMessageEntity> findBySessionIdOrderByCreatedAtAsc(UUID sessionId);
}
