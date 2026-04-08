package com.aigympro.backend.consultation;

import com.aigympro.backend.auth.UserEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "consultations")
@Getter
@Setter
public class ConsultationEntity {
    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "requester_user_id", nullable = false)
    private UserEntity requesterUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_user_id")
    private UserEntity assignedUser;

    @Column(name = "assigned_role", nullable = false, length = 20)
    private String assignedRole = "COACH";

    @Column(name = "coach_type", nullable = false, length = 50)
    private String coachType;

    @Column(name = "preferred_format", nullable = false, length = 30)
    private String preferredFormat;

    @Column(name = "goal", nullable = false, length = 255)
    private String goal;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "staff_notes", columnDefinition = "TEXT")
    private String staffNotes;

    @Column(name = "last_response", columnDefinition = "TEXT")
    private String lastResponse;

    @Column(name = "status", nullable = false, length = 20)
    private String status = "PENDING";

    @Column(name = "scheduled_for")
    private OffsetDateTime scheduledFor;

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
