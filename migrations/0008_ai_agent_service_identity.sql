-- Plan #9: dedicated internal MCP actor, deliberately no valid login password or session.
-- The password hash is malformed by design so interactive login is permanently rejected.
INSERT INTO users (id,username,password_hash,display_name,role,created_at,active)
VALUES ('ai-agent-service','ai-diniyah-agent','LOGIN_DISABLED_NO_HASH','AI Diniyah Agent (MCP)','admin',extract(epoch from now())::bigint,true)
ON CONFLICT (id) DO NOTHING;
