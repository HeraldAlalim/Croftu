BEGIN;

ALTER TABLE app_users
    ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM pg_constraint
         WHERE conname = 'app_users_account_status_check'
           AND conrelid = 'app_users'::regclass
    ) THEN
        ALTER TABLE app_users
            ADD CONSTRAINT app_users_account_status_check
            CHECK (account_status IN ('active', 'suspended', 'banned', 'deleted'));
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS community_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    content_type TEXT NOT NULL CHECK (content_type IN ('post', 'food', 'product', 'service')),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
    body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 10000),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'removed')),
    moderation_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
    moderated_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
    moderated_at TIMESTAMPTZ,
    moderation_reason TEXT NOT NULL DEFAULT '',
    deleted_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
    deleted_at TIMESTAMPTZ,
    removal_reason TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS moderation_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    target_type TEXT NOT NULL CHECK (target_type IN ('account', 'community_post')),
    target_id UUID NOT NULL,
    action TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Deliberately has no user/account foreign key: request diagnostics are not
-- joined to account identities. IP addresses and user agents remain sensitive.
CREATE TABLE IF NOT EXISTS request_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    client_ip INET NOT NULL,
    http_method TEXT NOT NULL CHECK (http_method IN ('GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD')),
    route_template TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '' CHECK (length(user_agent) <= 512),
    http_status SMALLINT CHECK (http_status BETWEEN 100 AND 599),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_posts_public
    ON community_posts (status, created_at DESC)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_community_posts_author
    ON community_posts (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moderation_audit_target
    ON moderation_audit_logs (target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_request_audit_occurred
    ON request_audit_logs (occurred_at);

CREATE OR REPLACE FUNCTION purge_expired_request_audit_logs()
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
    deleted_count BIGINT;
BEGIN
    DELETE FROM request_audit_logs
     WHERE occurred_at < now() - INTERVAL '30 days';
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$;

COMMIT;
