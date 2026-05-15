package com.aigympro.backend.session;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExerciseAnalysisRepository extends JpaRepository<ExerciseAnalysisEntity, UUID> {
    @Query("""
        select ea
        from ExerciseAnalysisEntity ea
        where ea.session.id = :sessionId and ea.user.id = :userId
        order by ea.createdAt desc
        """)
    List<ExerciseAnalysisEntity> findBySessionId(@Param("userId") UUID userId, @Param("sessionId") UUID sessionId);

    @Query("""
        select ea
        from ExerciseAnalysisEntity ea
        where ea.session.id = :sessionId and ea.user.id = :userId and ea.exerciseType = :exerciseType
        order by ea.createdAt desc
        """)
    Optional<ExerciseAnalysisEntity> findLatestBySessionAndExercise(
        @Param("userId") UUID userId,
        @Param("sessionId") UUID sessionId,
        @Param("exerciseType") String exerciseType
    );
}

