package com.aigympro.backend.consultation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ConsultationActivityRepository extends JpaRepository<ConsultationActivityEntity, UUID> {
    List<ConsultationActivityEntity> findByConsultationIdOrderByCreatedAtAsc(UUID consultationId);

    @Query("SELECT a FROM ConsultationActivityEntity a " +
           "WHERE a.consultation.id IN :consultationIds " +
           "ORDER BY a.createdAt ASC")
    List<ConsultationActivityEntity> findByConsultationIdsOrderByCreatedAtAsc(@Param("consultationIds") List<UUID> consultationIds);
}
