package com.aigympro.backend.nutrition;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface NutritionDiaryEntryRepository extends JpaRepository<NutritionDiaryEntryEntity, UUID> {
    List<NutritionDiaryEntryEntity> findByUserIdOrderByEntryDateDescCreatedAtDesc(UUID userId);
    List<NutritionDiaryEntryEntity> findByUserIdAndEntryDateBetweenOrderByEntryDateDescCreatedAtDesc(UUID userId, LocalDate from, LocalDate to);
    List<NutritionDiaryEntryEntity> findByUserIdAndEntryDateOrderByCreatedAtAsc(UUID userId, LocalDate entryDate);
}
