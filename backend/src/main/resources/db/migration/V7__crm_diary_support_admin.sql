CREATE TABLE IF NOT EXISTS nutrition_diary_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nutrition_plan_id UUID REFERENCES nutrition_plans(id) ON DELETE SET NULL,
    entry_date DATE NOT NULL,
    meal_type VARCHAR(30) NOT NULL,
    title VARCHAR(150) NOT NULL,
    calories INTEGER NOT NULL,
    protein INTEGER NOT NULL,
    carbs INTEGER NOT NULL,
    fats INTEGER NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nutrition_diary_user_date ON nutrition_diary_entries(user_id, entry_date DESC);

CREATE TABLE IF NOT EXISTS coach_client_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    coach_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coach_client_notes_client ON coach_client_notes(client_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coach_client_notes_coach ON coach_client_notes(coach_user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_coach_client_notes_updated ON coach_client_notes;
CREATE TRIGGER trg_coach_client_notes_updated
    BEFORE UPDATE ON coach_client_notes
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS coach_client_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    coach_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    due_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coach_client_tasks_client ON coach_client_tasks(client_user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coach_client_tasks_coach ON coach_client_tasks(coach_user_id, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_coach_client_tasks_updated ON coach_client_tasks;
CREATE TRIGGER trg_coach_client_tasks_updated
    BEFORE UPDATE ON coach_client_tasks
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
