-- Private MCP owner token, stored only as SHA-256; one active token at a time.
CREATE TABLE IF NOT EXISTS ai_agent_connection (
  id text PRIMARY KEY CHECK (id = 'owner'),
  token_sha256 text NOT NULL CHECK (token_sha256 ~ '^[a-f0-9]{64}$'),
  rotated_at bigint NOT NULL,
  rotated_by text NOT NULL REFERENCES users(id)
);
