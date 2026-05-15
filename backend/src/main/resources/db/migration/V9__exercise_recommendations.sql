CREATE TABLE IF NOT EXISTS exercise_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_type VARCHAR(50) NOT NULL,
    source_analysis_id UUID REFERENCES exercise_analyses(id) ON DELETE SET NULL,
    recommendations_json JSONB,
    adjustments_json JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, exercise_type)
);

CREATE INDEX IF NOT EXISTS idx_exercise_recommendations_user ON exercise_recommendations(user_id);

DROP TRIGGER IF EXISTS trg_exercise_recommendations_updated ON exercise_recommendations;
CREATE TRIGGER trg_exercise_recommendations_updated
    BEFORE UPDATE ON exercise_recommendations
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

