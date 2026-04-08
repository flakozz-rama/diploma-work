package com.aigympro.backend.consultation;

import com.aigympro.backend.auth.UserEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "consultation_slots")
@Getter
@Setter
public class ConsultationSlotEntity {
    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_user_id")
    private UserEntity staffUser;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reserved_consultation_id")
    private ConsultationEntity reservedConsultation;

    @Column(name = "staff_role", nullable = false, length = 20)
    private String staffRole;

    @Column(name = "coach_type", nullable = false, length = 50)
    private String coachType;

    @Column(name = "preferred_format", nullable = false, length = 30)
    private String preferredFormat;

    @Column(name = "starts_at", nullable = false)
    private OffsetDateTime startsAt;

    @Column(name = "ends_at", nullable = false)
    private OffsetDateTime endsAt;

    @Column(name = "status", nullable = false, length = 20)
    private String status = "AVAILABLE";

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @PrePersist
    void onCreate() {
        createdAt = OffsetDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }
}
