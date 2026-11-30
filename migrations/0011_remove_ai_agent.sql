-- Remove cancelled Plan 9 integration only; preserve school data and migration history.
DROP TABLE IF EXISTS ai_oauth_tokens, ai_oauth_codes, ai_oauth_clients, ai_agent_connection, ai_agent_approvals, ai_agent_executions;
UPDATE users SET active=false WHERE id='ai-agent-service' AND username='ai-diniyah-agent';
