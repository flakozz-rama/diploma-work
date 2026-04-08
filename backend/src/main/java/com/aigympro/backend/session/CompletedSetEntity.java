package com.aigympro.backend.session;

import com.aigympro.backend.workout.WorkoutExerciseEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "completed_sets")
@Getter
@Setter
public class CompletedSetEntity {
    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private WorkoutSessionEntity session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "exercise_id", nullable = false)
    private WorkoutExerciseEntity exercise;

    @Column(name = "set_number", nullable = false)
    private int setNumber;

    @Column(name = "reps_completed", nullable = false)
    private int repsCompleted;

    @Column(name = "quality_score")
    private Integer qualityScore;

    @Column(name = "completed_at", nullable = false)
    private OffsetDateTime completedAt;

    @PrePersist
    void onCreate() {
        if (completedAt == null) {
            completedAt = OffsetDateTime.now();
        }
    }
}
