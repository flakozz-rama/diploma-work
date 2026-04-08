CREATE TABLE IF NOT EXISTS ai_nutrition_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_nutrition_sessions_user ON ai_nutrition_sessions(user_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_ai_nutrition_sessions_updated ON ai_nutrition_sessions;
CREATE TRIGGER trg_ai_nutrition_sessions_updated
    BEFORE UPDATE ON ai_nutrition_sessions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS ai_nutrition_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES ai_nutrition_sessions(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,
    message_type VARCHAR(30) NOT NULL,
    content TEXT NOT NULL,
    model VARCHAR(100),
    metadata_json TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_nutrition_messages_session ON ai_nutrition_messages(session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS ai_nutrition_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES ai_nutrition_sessions(id) ON DELETE CASCADE,
    message_id UUID NOT NULL REFERENCES ai_nutrition_messages(id) ON DELETE CASCADE,
    model VARCHAR(100) NOT NULL,
    prompt_tokens INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd NUMERIC(12,6),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_nutrition_usage_session ON ai_nutrition_usage(session_id, created_at DESC);
