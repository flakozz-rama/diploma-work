package com.aigympro.backend.coach;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CoachClientNoteRepository extends JpaRepository<CoachClientNoteEntity, UUID> {
    List<CoachClientNoteEntity> findByClientUserIdOrderByCreatedAtDesc(UUID clientUserId);
}
