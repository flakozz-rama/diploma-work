package com.aigympro.backend.coach;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CoachClientTaskRepository extends JpaRepository<CoachClientTaskEntity, UUID> {
    List<CoachClientTaskEntity> findByClientUserIdOrderByCreatedAtDesc(UUID clientUserId);
}
