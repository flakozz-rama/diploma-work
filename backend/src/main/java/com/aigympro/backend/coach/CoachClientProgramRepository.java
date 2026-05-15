package com.aigympro.backend.coach;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface CoachClientProgramRepository extends JpaRepository<CoachClientProgramEntity, UUID> {

    @Query("SELECT p FROM CoachClientProgramEntity p " +
           "LEFT JOIN FETCH p.workoutPlan " +
           "WHERE p.clientUser.id = :clientUserId " +
           "ORDER BY p.assignedAt DESC")
    List<CoachClientProgramEntity> findByClientUserIdOrderByAssignedAtDesc(@Param("clientUserId") UUID clientUserId);

    @Modifying
    @Query("UPDATE CoachClientProgramEntity p SET p.status = 'ARCHIVED' " +
           "WHERE p.clientUser.id = :clientUserId AND p.status = 'ACTIVE'")
    int archiveActivePrograms(@Param("clientUserId") UUID clientUserId);
}

