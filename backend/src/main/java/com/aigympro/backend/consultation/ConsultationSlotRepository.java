package com.aigympro.backend.consultation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConsultationSlotRepository extends JpaRepository<ConsultationSlotEntity, UUID> {

    @Query("SELECT s FROM ConsultationSlotEntity s " +
           "LEFT JOIN FETCH s.staffUser " +
           "LEFT JOIN FETCH s.reservedConsultation " +
           "WHERE s.status = 'AVAILABLE' " +
           "AND s.startsAt >= :from " +
           "AND (:coachType IS NULL OR lower(s.coachType) = lower(:coachType)) " +
           "ORDER BY s.startsAt ASC")
    List<ConsultationSlotEntity> findAvailable(
        @Param("from") OffsetDateTime from,
        @Param("coachType") String coachType
    );

    @Query("SELECT s FROM ConsultationSlotEntity s " +
           "LEFT JOIN FETCH s.staffUser " +
           "LEFT JOIN FETCH s.reservedConsultation " +
           "WHERE s.status = 'AVAILABLE' " +
           "AND s.startsAt >= :from " +
           "AND s.startsAt <= :to " +
           "AND (:coachType IS NULL OR lower(s.coachType) = lower(:coachType)) " +
           "ORDER BY s.startsAt ASC")
    List<ConsultationSlotEntity> findAvailableInRange(
        @Param("from") OffsetDateTime from,
        @Param("to") OffsetDateTime to,
        @Param("coachType") String coachType
    );

    @Query("SELECT s FROM ConsultationSlotEntity s " +
           "LEFT JOIN FETCH s.staffUser " +
           "LEFT JOIN FETCH s.reservedConsultation " +
           "WHERE s.status = 'BOOKED' " +
           "AND s.reservedConsultation.id = :consultationId")
    Optional<ConsultationSlotEntity> findBookedByConsultationId(@Param("consultationId") UUID consultationId);

    @Query("SELECT s FROM ConsultationSlotEntity s " +
           "LEFT JOIN FETCH s.staffUser " +
           "LEFT JOIN FETCH s.reservedConsultation " +
           "WHERE s.id = :id")
    Optional<ConsultationSlotEntity> findByIdWithDetails(@Param("id") UUID id);
}
