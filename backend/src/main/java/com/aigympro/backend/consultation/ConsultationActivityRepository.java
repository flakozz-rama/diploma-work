package com.aigympro.backend.consultation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ConsultationActivityRepository extends JpaRepository<ConsultationActivityEntity, UUID> {
    List<ConsultationActivityEntity> findByConsultationIdOrderByCreatedAtAsc(UUID consultationId);
}
