package com.aigympro.backend.workout;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "workout_exercises")
@Getter
@Setter
public class WorkoutExerciseEntity {
    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workout_plan_id", nullable = false)
    private WorkoutPlanEntity workoutPlan;

    @Column(name = "exercise_type", nullable = false, length = 50)
    private String exerciseType;

    @Column(name = "sets", nullable = false)
    private int sets = 3;

    @Column(name = "reps", nullable = false)
    private int reps = 10;

    @Column(name = "rest_seconds", nullable = false)
    private int restSeconds = 60;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;
}
