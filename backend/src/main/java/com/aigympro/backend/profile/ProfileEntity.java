package com.aigympro.backend.profile;

import com.aigympro.backend.auth.UserEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "profiles")
@Getter
@Setter
public class ProfileEntity {
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private UserEntity user;

    @Column(name = "first_name", length = 100)
    private String firstName;

    @Column(name = "last_name", length = 100)
    private String lastName;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "gender", length = 20)
    private String gender;

    @Column(name = "birth_date")
    private LocalDate birthDate;

    @Column(name = "height_cm")
    private Integer heightCm;

    @Column(name = "weight_kg", precision = 6, scale = 2)
    private BigDecimal weightKg;

    @Column(name = "fitness_level", length = 20)
    private String fitnessLevel;

    @Column(name = "primary_goal", length = 50)
    private String primaryGoal;

    @Column(name = "workouts_per_week")
    private Integer workoutsPerWeek;

    @Column(name = "target_weight_kg", precision = 6, scale = 2)
    private BigDecimal targetWeightKg;

    @Column(name = "goal_notes", columnDefinition = "TEXT")
    private String goalNotes;

    @Column(name = "activity_level", length = 30)
    private String activityLevel;

    @Column(name = "nutrition_goal", length = 30)
    private String nutritionGoal;

    @Column(name = "nutrition_age")
    private Integer nutritionAge;

    @Column(name = "nutrition_calories")
    private Integer nutritionCalories;

    @Column(name = "nutrition_protein")
    private Integer nutritionProtein;

    @Column(name = "nutrition_carbs")
    private Integer nutritionCarbs;

    @Column(name = "nutrition_fats")
    private Integer nutritionFats;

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
