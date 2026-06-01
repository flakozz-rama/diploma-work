package com.aigympro.backend.workout;

import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.i18n.LocalizedResponseStatusException;
import com.aigympro.backend.workout.dto.CreateWorkoutRequest;
import com.aigympro.backend.workout.dto.WorkoutExerciseDto;
import com.aigympro.backend.workout.dto.WorkoutPlanResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class WorkoutService {

    private final WorkoutPlanRepository workoutPlanRepository;
    private final UserRepository userRepository;

    public WorkoutService(WorkoutPlanRepository workoutPlanRepository, UserRepository userRepository) {
        this.workoutPlanRepository = workoutPlanRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<WorkoutPlanResponse> getAll(UUID userId, String category, String difficulty) {
        List<WorkoutPlanEntity> plans;

        if (userId != null) {
            if (category != null || difficulty != null) {
                plans = workoutPlanRepository.findFiltered(userId, category, difficulty);
            } else {
                plans = workoutPlanRepository.findAllAccessible(userId);
            }
        } else {
            plans = workoutPlanRepository.findAllPublic();
        }

        return plans.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public WorkoutPlanResponse getById(UUID id) {
        WorkoutPlanEntity plan = workoutPlanRepository.findByIdWithDetails(id)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.workout_plan_not_found"));
        return toResponse(plan);
    }

    @Transactional
    public WorkoutPlanResponse create(UUID userId, CreateWorkoutRequest request) {
        UserEntity user = userRepository.findById(userId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        WorkoutPlanEntity plan = new WorkoutPlanEntity();
        plan.setUser(user);
        plan.setName(request.name());
        plan.setDescription(request.description());
        plan.setDifficulty(request.difficulty());
        plan.setCategory(request.category());
        plan.setDurationMinutes(request.durationMinutes());

        // Add exercises
        if (request.exercises() != null) {
            int order = 0;
            for (CreateWorkoutRequest.ExerciseInput ex : request.exercises()) {
                WorkoutExerciseEntity exercise = new WorkoutExerciseEntity();
                exercise.setWorkoutPlan(plan);
                exercise.setExerciseType(ex.exerciseType());
                exercise.setSets(ex.sets());
                exercise.setReps(ex.reps());
                exercise.setRestSeconds(ex.restSeconds());
                exercise.setNotes(ex.notes());
                exercise.setSortOrder(order++);
                plan.getExercises().add(exercise);
            }
        }

        // Add target muscles
        if (request.targetMuscles() != null) {
            for (String muscle : request.targetMuscles()) {
                WorkoutTargetMuscleEntity tm = new WorkoutTargetMuscleEntity();
                tm.setWorkoutPlan(plan);
                tm.setMuscleName(muscle);
                plan.getTargetMuscles().add(tm);
            }
        }

        // Add tips
        if (request.tips() != null) {
            int order = 0;
            for (String tip : request.tips()) {
                WorkoutTipEntity t = new WorkoutTipEntity();
                t.setWorkoutPlan(plan);
                t.setTipText(tip);
                t.setSortOrder(order++);
                plan.getTips().add(t);
            }
        }

        plan = workoutPlanRepository.save(plan);
        return toResponse(plan);
    }

    @Transactional
    public WorkoutPlanResponse update(UUID id, UUID userId, CreateWorkoutRequest request) {
        WorkoutPlanEntity plan = workoutPlanRepository.findByIdWithDetails(id)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.workout_plan_not_found"));

        // Check ownership
        if (plan.getUser() != null && !plan.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.workout_plan_not_owned");
        }

        plan.setName(request.name());
        plan.setDescription(request.description());
        plan.setDifficulty(request.difficulty());
        plan.setCategory(request.category());
        plan.setDurationMinutes(request.durationMinutes());

        // Clear and re-add exercises
        plan.getExercises().clear();
        if (request.exercises() != null) {
            int order = 0;
            for (CreateWorkoutRequest.ExerciseInput ex : request.exercises()) {
                WorkoutExerciseEntity exercise = new WorkoutExerciseEntity();
                exercise.setWorkoutPlan(plan);
                exercise.setExerciseType(ex.exerciseType());
                exercise.setSets(ex.sets());
                exercise.setReps(ex.reps());
                exercise.setRestSeconds(ex.restSeconds());
                exercise.setNotes(ex.notes());
                exercise.setSortOrder(order++);
                plan.getExercises().add(exercise);
            }
        }

        // Clear and re-add target muscles
        plan.getTargetMuscles().clear();
        if (request.targetMuscles() != null) {
            for (String muscle : request.targetMuscles()) {
                WorkoutTargetMuscleEntity tm = new WorkoutTargetMuscleEntity();
                tm.setWorkoutPlan(plan);
                tm.setMuscleName(muscle);
                plan.getTargetMuscles().add(tm);
            }
        }

        // Clear and re-add tips
        plan.getTips().clear();
        if (request.tips() != null) {
            int order = 0;
            for (String tip : request.tips()) {
                WorkoutTipEntity t = new WorkoutTipEntity();
                t.setWorkoutPlan(plan);
                t.setTipText(tip);
                t.setSortOrder(order++);
                plan.getTips().add(t);
            }
        }

        plan = workoutPlanRepository.save(plan);
        return toResponse(plan);
    }

    @Transactional
    public void delete(UUID id, UUID userId) {
        WorkoutPlanEntity plan = workoutPlanRepository.findById(id)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.workout_plan_not_found"));

        // Check ownership
        if (plan.getUser() != null && !plan.getUser().getId().equals(userId)) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.workout_plan_not_owned");
        }

        workoutPlanRepository.delete(plan);
    }

    private WorkoutPlanResponse toResponse(WorkoutPlanEntity plan) {
        List<WorkoutExerciseDto> exercises = plan.getExercises().stream()
            .map(e -> new WorkoutExerciseDto(
                e.getId(),
                e.getExerciseType(),
                e.getSets(),
                e.getReps(),
                e.getRestSeconds(),
                e.getSortOrder(),
                e.getNotes()
            ))
            .toList();

        List<String> muscles = plan.getTargetMuscles().stream()
            .map(WorkoutTargetMuscleEntity::getMuscleName)
            .toList();

        List<String> tips = plan.getTips().stream()
            .map(WorkoutTipEntity::getTipText)
            .toList();

        return new WorkoutPlanResponse(
            plan.getId(),
            plan.getName(),
            plan.getDescription(),
            plan.getDifficulty(),
            plan.getCategory(),
            plan.getDurationMinutes(),
            exercises,
            muscles,
            tips,
            plan.getCreatedAt(),
            plan.getUpdatedAt()
        );
    }
}
