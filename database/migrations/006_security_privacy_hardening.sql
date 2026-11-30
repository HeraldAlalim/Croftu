-- Migration 006: Add username constraints, TOTP MFA support, uploaded_images privacy fields, and deletion request tables

-- 1. Disallow UUID-like patterns and @ symbols in usernames
ALTER TABLE app_users 
  ADD CONSTRAINT username_not_uuid CHECK (username !~* '^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$'),
  ADD CONSTRAINT username_no_at CHECK (username NOT LIKE '%@%');

-- 2. Add TOTP MFA fields to app_users
ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS totp_secret_enc TEXT;

-- 3. Add privacy fields to uploaded_images
ALTER TABLE uploaded_images
  ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS storage_key TEXT;

CREATE INDEX IF NOT EXISTS idx_uploaded_images_private ON uploaded_images (is_private, user_id);

-- 4. Create data deletion requests table for GDPR / PH DPA erasure compliance
CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  requested_at BIGINT NOT NULL,
  scheduled_for BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deletion_requests_status ON data_deletion_requests (status, scheduled_for);
