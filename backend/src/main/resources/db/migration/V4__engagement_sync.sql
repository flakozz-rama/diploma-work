ALTER TABLE profiles ADD COLUMN IF NOT EXISTS primary_goal VARCHAR(50);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS workouts_per_week INTEGER;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS target_weight_kg NUMERIC(6,2);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS goal_notes TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS activity_level VARCHAR(30);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nutrition_goal VARCHAR(30);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nutrition_age INTEGER;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nutrition_calories INTEGER;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nutrition_protein INTEGER;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nutrition_carbs INTEGER;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nutrition_fats INTEGER;

INSERT INTO roles (id, code, name)
VALUES (gen_random_uuid(), 'SUPPORT', 'Support')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS consultations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_role VARCHAR(20) NOT NULL DEFAULT 'COACH',
    coach_type VARCHAR(50) NOT NULL,
    preferred_format VARCHAR(30) NOT NULL,
    goal VARCHAR(255) NOT NULL,
    notes TEXT,
    staff_notes TEXT,
    last_response TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    scheduled_for TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultations_requester ON consultations(requester_user_id);
CREATE INDEX IF NOT EXISTS idx_consultations_status ON consultations(status);
CREATE INDEX IF NOT EXISTS idx_consultations_assigned_role ON consultations(assigned_role);
CREATE INDEX IF NOT EXISTS idx_consultations_assigned_user ON consultations(assigned_user_id);

DROP TRIGGER IF EXISTS trg_consultations_updated ON consultations;
CREATE TRIGGER trg_consultations_updated
    BEFORE UPDATE ON consultations
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
