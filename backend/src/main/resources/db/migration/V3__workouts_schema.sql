-- Add fitness_level to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS fitness_level VARCHAR(20);

-- Workout plans
CREATE TABLE IF NOT EXISTS workout_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    difficulty VARCHAR(20) NOT NULL DEFAULT 'medium',
    category VARCHAR(50),
    duration_minutes INTEGER,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_plans_user ON workout_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_workout_plans_public ON workout_plans(is_public) WHERE is_public = TRUE;

-- Workout exercises (exercises within a plan)
CREATE TABLE IF NOT EXISTS workout_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_plan_id UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    exercise_type VARCHAR(50) NOT NULL,
    sets INTEGER NOT NULL DEFAULT 3,
    reps INTEGER NOT NULL DEFAULT 10,
    rest_seconds INTEGER NOT NULL DEFAULT 60,
    sort_order INTEGER NOT NULL DEFAULT 0,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_workout_exercises_plan ON workout_exercises(workout_plan_id);

-- Target muscles for workout plans
CREATE TABLE IF NOT EXISTS workout_target_muscles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_plan_id UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    muscle_name VARCHAR(50) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_workout_muscles_plan ON workout_target_muscles(workout_plan_id);

-- Workout tips
CREATE TABLE IF NOT EXISTS workout_tips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_plan_id UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    tip_text TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_workout_tips_plan ON workout_tips(workout_plan_id);

-- Workout sessions (when user starts a workout)
CREATE TABLE IF NOT EXISTS workout_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workout_plan_id UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'in_progress',
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_workout_sessions_user ON workout_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_workout_sessions_status ON workout_sessions(status);

-- Completed sets within a session
CREATE TABLE IF NOT EXISTS completed_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
    set_number INTEGER NOT NULL,
    reps_completed INTEGER NOT NULL,
    quality_score INTEGER,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_completed_sets_session ON completed_sets(session_id);

-- Exercise analysis results (from AI)
CREATE TABLE IF NOT EXISTS exercise_analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id UUID REFERENCES workout_sessions(id) ON DELETE SET NULL,
    exercise_type VARCHAR(50) NOT NULL,
    total_reps INTEGER NOT NULL DEFAULT 0,
    average_quality INTEGER,
    duration_seconds INTEGER,
    video_url TEXT,
    analysis_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercise_analyses_user ON exercise_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_exercise_analyses_session ON exercise_analyses(session_id);

-- Triggers for updated_at
DROP TRIGGER IF EXISTS trg_workout_plans_updated ON workout_plans;
CREATE TRIGGER trg_workout_plans_updated
    BEFORE UPDATE ON workout_plans
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seed some default workout plans
INSERT INTO workout_plans (id, name, description, difficulty, category, duration_minutes, is_public)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'Full Body Strength', 'Complete full body workout targeting all major muscle groups. Perfect for building overall strength and muscle endurance.', 'medium', 'strength', 45, TRUE),
    ('22222222-2222-2222-2222-222222222222', 'Lower Body Focus', 'Intensive leg workout for strength and endurance. Build powerful legs and glutes with this focused routine.', 'hard', 'strength', 35, TRUE),
    ('33333333-3333-3333-3333-333333333333', 'Quick Core Blast', 'Fast and effective core strengthening routine.', 'easy', 'core', 20, TRUE),
    ('44444444-4444-4444-4444-444444444444', 'Push Day', 'Upper body pushing movements for chest and triceps.', 'medium', 'upper', 30, TRUE),
    ('55555555-5555-5555-5555-555555555555', 'Beginner Basics', 'Perfect for those just starting their fitness journey.', 'easy', 'beginner', 25, TRUE)
ON CONFLICT DO NOTHING;

-- Seed exercises for Full Body Strength
INSERT INTO workout_exercises (workout_plan_id, exercise_type, sets, reps, rest_seconds, sort_order)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'squat', 3, 12, 60, 1),
    ('11111111-1111-1111-1111-111111111111', 'pushup', 3, 15, 60, 2),
    ('11111111-1111-1111-1111-111111111111', 'lunge', 3, 10, 60, 3),
    ('11111111-1111-1111-1111-111111111111', 'plank', 3, 30, 45, 4)
ON CONFLICT DO NOTHING;

-- Seed exercises for Lower Body Focus
INSERT INTO workout_exercises (workout_plan_id, exercise_type, sets, reps, rest_seconds, sort_order)
VALUES
    ('22222222-2222-2222-2222-222222222222', 'squat', 4, 15, 90, 1),
    ('22222222-2222-2222-2222-222222222222', 'lunge', 4, 12, 60, 2),
    ('22222222-2222-2222-2222-222222222222', 'deadlift', 3, 10, 90, 3)
ON CONFLICT DO NOTHING;

-- Seed exercises for Quick Core Blast
INSERT INTO workout_exercises (workout_plan_id, exercise_type, sets, reps, rest_seconds, sort_order)
VALUES
    ('33333333-3333-3333-3333-333333333333', 'plank', 4, 45, 30, 1),
    ('33333333-3333-3333-3333-333333333333', 'pushup', 3, 20, 45, 2)
ON CONFLICT DO NOTHING;

-- Seed exercises for Push Day
INSERT INTO workout_exercises (workout_plan_id, exercise_type, sets, reps, rest_seconds, sort_order)
VALUES
    ('44444444-4444-4444-4444-444444444444', 'pushup', 4, 15, 60, 1),
    ('44444444-4444-4444-4444-444444444444', 'plank', 3, 30, 45, 2)
ON CONFLICT DO NOTHING;

-- Seed exercises for Beginner Basics
INSERT INTO workout_exercises (workout_plan_id, exercise_type, sets, reps, rest_seconds, sort_order)
VALUES
    ('55555555-5555-5555-5555-555555555555', 'squat', 2, 10, 60, 1),
    ('55555555-5555-5555-5555-555555555555', 'pushup', 2, 8, 60, 2),
    ('55555555-5555-5555-5555-555555555555', 'plank', 2, 20, 45, 3)
ON CONFLICT DO NOTHING;

-- Seed target muscles
INSERT INTO workout_target_muscles (workout_plan_id, muscle_name)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'Quadriceps'),
    ('11111111-1111-1111-1111-111111111111', 'Chest'),
    ('11111111-1111-1111-1111-111111111111', 'Glutes'),
    ('11111111-1111-1111-1111-111111111111', 'Core'),
    ('11111111-1111-1111-1111-111111111111', 'Shoulders'),
    ('22222222-2222-2222-2222-222222222222', 'Quadriceps'),
    ('22222222-2222-2222-2222-222222222222', 'Hamstrings'),
    ('22222222-2222-2222-2222-222222222222', 'Glutes'),
    ('22222222-2222-2222-2222-222222222222', 'Calves'),
    ('22222222-2222-2222-2222-222222222222', 'Lower Back')
ON CONFLICT DO NOTHING;

-- Seed tips
INSERT INTO workout_tips (workout_plan_id, tip_text, sort_order)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'Warm up for 5-10 minutes before starting', 1),
    ('11111111-1111-1111-1111-111111111111', 'Focus on proper form over speed', 2),
    ('11111111-1111-1111-1111-111111111111', 'Stay hydrated throughout the workout', 3),
    ('11111111-1111-1111-1111-111111111111', 'Cool down and stretch after finishing', 4),
    ('22222222-2222-2222-2222-222222222222', 'Keep your core tight throughout', 1),
    ('22222222-2222-2222-2222-222222222222', 'Don''t let your knees cave inward', 2),
    ('22222222-2222-2222-2222-222222222222', 'Maintain a neutral spine during deadlifts', 3),
    ('22222222-2222-2222-2222-222222222222', 'Take extra rest if needed for heavy sets', 4)
ON CONFLICT DO NOTHING;
