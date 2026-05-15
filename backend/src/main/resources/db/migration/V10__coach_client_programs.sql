CREATE TABLE IF NOT EXISTS coach_client_programs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    coach_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workout_plan_id UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    notes TEXT,
    starts_at DATE,
    ends_at DATE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coach_client_programs_client ON coach_client_programs(client_user_id, status, assigned_at DESC);
CREATE INDEX IF NOT EXISTS idx_coach_client_programs_coach ON coach_client_programs(coach_user_id, status, assigned_at DESC);
CREATE INDEX IF NOT EXISTS idx_coach_client_programs_plan ON coach_client_programs(workout_plan_id);
