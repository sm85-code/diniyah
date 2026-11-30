-- OAuth 2.1 / PKCE for owner-only ChatGPT MCP app. No plaintext credentials are stored.
CREATE TABLE IF NOT EXISTS ai_oauth_clients (
 id text PRIMARY KEY,
 redirect_uris jsonb NOT NULL,
 client_name text NOT NULL,
 created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_oauth_codes (
 code_hash text PRIMARY KEY,
 client_id text NOT NULL REFERENCES ai_oauth_clients(id) ON DELETE CASCADE,
 redirect_uri text NOT NULL,
 code_challenge text NOT NULL,
 scope text NOT NULL,
 resource text NOT NULL,
 user_id text NOT NULL REFERENCES users(id),
 expires_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_oauth_codes_exp ON ai_oauth_codes(expires_at);
CREATE TABLE IF NOT EXISTS ai_oauth_tokens (
 refresh_hash text PRIMARY KEY,
 access_hash text UNIQUE NOT NULL,
 client_id text NOT NULL REFERENCES ai_oauth_clients(id) ON DELETE CASCADE,
 user_id text NOT NULL REFERENCES users(id),
 scope text NOT NULL,
 resource text NOT NULL,
 access_expires_at bigint NOT NULL,
 refresh_expires_at bigint NOT NULL,
 created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_oauth_tokens_access ON ai_oauth_tokens(access_hash,access_expires_at);
