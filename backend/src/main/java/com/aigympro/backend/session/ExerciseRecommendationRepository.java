package com.aigympro.backend.session;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExerciseRecommendationRepository extends JpaRepository<ExerciseRecommendationEntity, UUID> {
    @Query("""
        select r
        from ExerciseRecommendationEntity r
        where r.user.id = :userId
        order by r.updatedAt desc
        """)
    List<ExerciseRecommendationEntity> findByUserId(@Param("userId") UUID userId);

    @Query("""
        select r
        from ExerciseRecommendationEntity r
        where r.user.id = :userId and r.exerciseType = :exerciseType
        """)
    Optional<ExerciseRecommendationEntity> findByUserIdAndExerciseType(
        @Param("userId") UUID userId,
        @Param("exerciseType") String exerciseType
    );
}

