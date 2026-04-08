package com.aigympro.backend.workout;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "workout_tips")
@Getter
@Setter
public class WorkoutTipEntity {
    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workout_plan_id", nullable = false)
    private WorkoutPlanEntity workoutPlan;

    @Column(name = "tip_text", nullable = false, columnDefinition = "TEXT")
    private String tipText;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;
}
