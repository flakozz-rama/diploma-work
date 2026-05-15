package com.aigympro.backend.workout;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkoutPlanRepository extends JpaRepository<WorkoutPlanEntity, UUID> {

    @Query("SELECT w FROM WorkoutPlanEntity w " +
           "WHERE w.isPublic = true OR w.user.id = :userId " +
           "OR EXISTS (" +
           "  SELECT 1 FROM CoachClientProgramEntity p " +
           "  WHERE p.clientUser.id = :userId AND p.workoutPlan.id = w.id AND p.status = 'ACTIVE'" +
           ") " +
           "ORDER BY w.createdAt DESC")
    List<WorkoutPlanEntity> findAllAccessible(@Param("userId") UUID userId);

    @Query("SELECT w FROM WorkoutPlanEntity w " +
           "WHERE w.isPublic = true " +
           "ORDER BY w.createdAt DESC")
    List<WorkoutPlanEntity> findAllPublic();

    @Query("SELECT w FROM WorkoutPlanEntity w " +
           "WHERE w.id = :id")
    Optional<WorkoutPlanEntity> findByIdWithDetails(@Param("id") UUID id);

    @Query("SELECT w FROM WorkoutPlanEntity w WHERE w.user.id = :userId ORDER BY w.createdAt DESC")
    List<WorkoutPlanEntity> findByUserId(@Param("userId") UUID userId);

    @Query("SELECT w FROM WorkoutPlanEntity w " +
           "LEFT JOIN FETCH w.user " +
           "ORDER BY w.createdAt DESC")
    List<WorkoutPlanEntity> findAllWithCreator();

    @Query("SELECT w FROM WorkoutPlanEntity w " +
           "WHERE (" +
           "  w.isPublic = true OR w.user.id = :userId " +
           "  OR EXISTS (" +
           "    SELECT 1 FROM CoachClientProgramEntity p " +
           "    WHERE p.clientUser.id = :userId AND p.workoutPlan.id = w.id AND p.status = 'ACTIVE'" +
           "  )" +
           ") " +
           "AND (:category IS NULL OR w.category = :category) " +
           "AND (:difficulty IS NULL OR w.difficulty = :difficulty)")
    List<WorkoutPlanEntity> findFiltered(
        @Param("userId") UUID userId,
        @Param("category") String category,
        @Param("difficulty") String difficulty
    );
}
