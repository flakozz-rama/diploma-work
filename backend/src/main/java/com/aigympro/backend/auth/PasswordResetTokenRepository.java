package com.aigympro.backend.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetTokenEntity, UUID> {

    Optional<PasswordResetTokenEntity> findByTokenHash(String tokenHash);

    @Query("SELECT t FROM PasswordResetTokenEntity t " +
           "WHERE t.user.id = :userId AND t.usedAt IS NULL AND t.expiresAt > :now " +
           "ORDER BY t.createdAt DESC")
    List<PasswordResetTokenEntity> findActiveByUserId(
        @Param("userId") UUID userId,
        @Param("now") OffsetDateTime now
    );
}

