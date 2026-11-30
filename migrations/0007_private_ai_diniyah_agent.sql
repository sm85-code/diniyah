-- Plan #9: owner-only AI Diniyah Agent; metadata only, no duplicates of school records.
CREATE TABLE IF NOT EXISTS ai_agent_approvals (
 id uuid PRIMARY KEY,
 tool text NOT NULL,
 parameter_hash text NOT NULL,
 arguments jsonb NOT NULL,
 state text NOT NULL CHECK(state IN ('pending','approved','rejected','consumed')),
 expires_at bigint NOT NULL,
 created_at bigint NOT NULL,
 decided_at bigint,
 decided_by text REFERENCES users(id),
 used_at bigint
);
CREATE INDEX IF NOT EXISTS ai_agent_approvals_state ON ai_agent_approvals(state,created_at DESC);
CREATE TABLE IF NOT EXISTS ai_agent_executions (
 idempotency_key text PRIMARY KEY,
 parameter_hash text NOT NULL,
 tool text NOT NULL,
 state text NOT NULL CHECK(state IN ('running','done')),
 result jsonb,
 created_at bigint NOT NULL
);
