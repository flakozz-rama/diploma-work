package com.aigympro.backend.session;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkoutSessionRepository extends JpaRepository<WorkoutSessionEntity, UUID> {

    @Query("SELECT s FROM WorkoutSessionEntity s " +
           "LEFT JOIN FETCH s.completedSets " +
           "LEFT JOIN FETCH s.workoutPlan " +
           "WHERE s.id = :id")
    Optional<WorkoutSessionEntity> findByIdWithDetails(@Param("id") UUID id);

    @Query("SELECT s FROM WorkoutSessionEntity s " +
           "LEFT JOIN FETCH s.workoutPlan " +
           "WHERE s.user.id = :userId " +
           "ORDER BY s.startedAt DESC")
    List<WorkoutSessionEntity> findByUserId(@Param("userId") UUID userId);

    @Query("SELECT s FROM WorkoutSessionEntity s " +
           "LEFT JOIN FETCH s.workoutPlan " +
           "WHERE s.user.id = :userId AND s.status = 'completed' " +
           "ORDER BY s.completedAt DESC")
    List<WorkoutSessionEntity> findCompletedByUserId(@Param("userId") UUID userId);

    @Query("SELECT COUNT(s) FROM WorkoutSessionEntity s " +
           "WHERE s.user.id = :userId AND s.status = 'completed'")
    long countCompletedByUserId(@Param("userId") UUID userId);

    @Query("SELECT s FROM WorkoutSessionEntity s " +
           "WHERE s.user.id = :userId AND s.status = 'completed' " +
           "AND s.completedAt >= :since " +
           "ORDER BY s.completedAt DESC")
    List<WorkoutSessionEntity> findCompletedSince(
        @Param("userId") UUID userId,
        @Param("since") OffsetDateTime since
    );

    @Query("SELECT s FROM WorkoutSessionEntity s " +
           "LEFT JOIN FETCH s.workoutPlan " +
           "LEFT JOIN FETCH s.user " +
           "WHERE s.status = 'completed' " +
           "ORDER BY s.completedAt DESC")
    List<WorkoutSessionEntity> findAllCompletedWithUserAndWorkout();

    @Query("SELECT s FROM WorkoutSessionEntity s " +
           "LEFT JOIN FETCH s.workoutPlan " +
           "LEFT JOIN FETCH s.completedSets " +
           "WHERE s.user.id = :userId AND s.status = 'completed' " +
           "ORDER BY s.completedAt DESC")
    List<WorkoutSessionEntity> findCompletedWithWorkoutAndSetsByUserId(@Param("userId") UUID userId);
}
