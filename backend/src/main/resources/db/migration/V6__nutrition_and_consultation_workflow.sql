CREATE TABLE IF NOT EXISTS nutrition_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    gender VARCHAR(20) NOT NULL,
    age INTEGER NOT NULL,
    height_cm INTEGER NOT NULL,
    weight_kg NUMERIC(6,2) NOT NULL,
    activity_level VARCHAR(30) NOT NULL,
    goal VARCHAR(30) NOT NULL,
    calories INTEGER NOT NULL,
    protein INTEGER NOT NULL,
    carbs INTEGER NOT NULL,
    fats INTEGER NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nutrition_plans_user_created ON nutrition_plans(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nutrition_plans_user_active ON nutrition_plans(user_id, is_active);

DROP TRIGGER IF EXISTS trg_nutrition_plans_updated ON nutrition_plans;
CREATE TRIGGER trg_nutrition_plans_updated
    BEFORE UPDATE ON nutrition_plans
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS consultation_activity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(20) NOT NULL,
    activity_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultation_activity_consultation ON consultation_activity(consultation_id, created_at);

CREATE TABLE IF NOT EXISTS consultation_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    staff_role VARCHAR(20) NOT NULL,
    coach_type VARCHAR(50) NOT NULL,
    preferred_format VARCHAR(30) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    reserved_consultation_id UUID UNIQUE REFERENCES consultations(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultation_slots_status_start ON consultation_slots(status, starts_at);
CREATE INDEX IF NOT EXISTS idx_consultation_slots_coach_type ON consultation_slots(coach_type);
CREATE INDEX IF NOT EXISTS idx_consultation_slots_staff_user ON consultation_slots(staff_user_id);

DROP TRIGGER IF EXISTS trg_consultation_slots_updated ON consultation_slots;
CREATE TRIGGER trg_consultation_slots_updated
    BEFORE UPDATE ON consultation_slots
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
