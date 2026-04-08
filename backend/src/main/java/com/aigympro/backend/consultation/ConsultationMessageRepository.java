package com.aigympro.backend.consultation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ConsultationMessageRepository extends JpaRepository<ConsultationMessageEntity, UUID> {

    @Query("SELECT m FROM ConsultationMessageEntity m " +
           "JOIN FETCH m.authorUser " +
           "WHERE m.consultation.id = :consultationId " +
           "ORDER BY m.createdAt ASC")
    List<ConsultationMessageEntity> findByConsultationIdOrderByCreatedAtAsc(@Param("consultationId") UUID consultationId);
}
