package com.aigympro.backend.consultation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConsultationRepository extends JpaRepository<ConsultationEntity, UUID> {

    @Query("SELECT c FROM ConsultationEntity c " +
           "JOIN FETCH c.requesterUser " +
           "LEFT JOIN FETCH c.assignedUser " +
           "WHERE c.requesterUser.id = :userId " +
           "ORDER BY c.createdAt DESC")
    List<ConsultationEntity> findByRequesterUserIdOrderByCreatedAtDesc(@Param("userId") UUID userId);

    @Query("SELECT c FROM ConsultationEntity c " +
           "JOIN FETCH c.requesterUser " +
           "LEFT JOIN FETCH c.assignedUser " +
           "WHERE c.requesterUser.id = :userId " +
           "ORDER BY c.createdAt DESC")
    List<ConsultationEntity> findByRequesterUserIdWithUsersOrderByCreatedAtDesc(@Param("userId") UUID userId);

    @Query("SELECT c FROM ConsultationEntity c " +
           "JOIN FETCH c.requesterUser " +
           "LEFT JOIN FETCH c.assignedUser " +
           "ORDER BY c.createdAt DESC")
    List<ConsultationEntity> findAllWithUsersOrderByCreatedAtDesc();

    @Query("SELECT c FROM ConsultationEntity c " +
           "JOIN FETCH c.requesterUser " +
           "LEFT JOIN FETCH c.assignedUser " +
           "WHERE c.id = :id")
    Optional<ConsultationEntity> findByIdWithUsers(@Param("id") UUID id);
}
