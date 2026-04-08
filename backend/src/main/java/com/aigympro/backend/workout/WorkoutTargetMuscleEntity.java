package com.aigympro.backend.workout;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "workout_target_muscles")
@Getter
@Setter
public class WorkoutTargetMuscleEntity {
    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workout_plan_id", nullable = false)
    private WorkoutPlanEntity workoutPlan;

    @Column(name = "muscle_name", nullable = false, length = 50)
    private String muscleName;
}
