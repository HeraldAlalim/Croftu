-- Apply once to existing PostgreSQL installations before deploying the session-aware API.
CREATE TABLE IF NOT EXISTS app_sessions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at BIGINT
);

CREATE INDEX IF NOT EXISTS idx_app_sessions_user_expiry
  ON app_sessions (user_id, expires_at, revoked_at);
CREATE INDEX IF NOT EXISTS idx_app_sessions_recent
  ON app_sessions (last_seen_at, expires_at);

-- Disable the former hard-coded development moderator seed and revoke its old tokens.
UPDATE app_users
   SET role = 'User',
       token_version = token_version + 1,
       account_data = account_data || jsonb_build_object(
         'deletedAt', now()::text,
         'deletionReason', 'Removed insecure default development moderator account'
       ),
       updated_at = now()
 WHERE id::text = 'dev-001'
   AND lower(username) = 'github.dev'
   AND lower(email) = 'github.dev@example.com'
   AND role = 'Dev';
