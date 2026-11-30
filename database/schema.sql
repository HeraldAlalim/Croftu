-- ==============================================================================
-- TastyTeasy - Unified PostgreSQL Production Schema
-- Designed for self-hosted Ubuntu Server deployment (No Firebase required)
-- ==============================================================================

-- 1. Custom Types
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('User', 'Owner', 'Dev');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_approval_status') THEN
        CREATE TYPE account_approval_status AS ENUM ('pending', 'approved', 'declined');
    END IF;
END $$;

-- 2. Core Users Table (Self-hosted authentication via Argon2id password hashes & JWT sessions)
CREATE TABLE IF NOT EXISTS app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'User',
  account_status TEXT NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'suspended', 'banned', 'deleted')),
  approval_status account_approval_status NOT NULL DEFAULT 'pending',
  account_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  profile_photo_url TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  totp_enabled BOOLEAN NOT NULL DEFAULT false,
  totp_secret_enc TEXT,
  token_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT account_approval_required CHECK (
    (role = 'Dev' AND approval_status = 'approved')
    OR (role IN ('User', 'Owner') AND approval_status IN ('pending', 'approved', 'declined'))
  ),
  CONSTRAINT password_hash_min_length CHECK (length(password_hash) >= 20),
  CONSTRAINT username_min_length CHECK (length(username) >= 3),
  CONSTRAINT username_not_uuid CHECK (username !~* '^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$'),
  CONSTRAINT username_no_at CHECK (username NOT LIKE '%@%'),
  CONSTRAINT email_format_check CHECK (email LIKE '%@%')
);

-- 2a. Server-side session registry (shared across API replicas)
CREATE TABLE IF NOT EXISTS app_sessions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at BIGINT
);

-- 2b. Data Deletion Requests Table (GDPR / PH DPA Compliance)
CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  requested_at BIGINT NOT NULL,
  scheduled_for BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Shops Table
CREATE TABLE IF NOT EXISTS shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL UNIQUE REFERENCES app_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cover_photo_url TEXT,
  share_slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Shop Verifications Table
CREATE TABLE IF NOT EXISTS shop_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL UNIQUE REFERENCES shops(id) ON DELETE CASCADE,
  offering_types TEXT[] NOT NULL DEFAULT '{}',
  social_media_link TEXT NOT NULL DEFAULT '',
  verification_images TEXT[] NOT NULL DEFAULT '{}',
  business_intro TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Approved', 'Rejected')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

-- 5. Role Audit Log Table
CREATE TABLE IF NOT EXISTS role_audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID NOT NULL REFERENCES app_users(id),
  subject_id UUID NOT NULL REFERENCES app_users(id),
  action TEXT NOT NULL CHECK (
    action IN ('owner_requested', 'owner_approved', 'owner_rejected', 'user_approved', 'user_declined')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Uploaded Media / Images Table
CREATE TABLE IF NOT EXISTS uploaded_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES app_users(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT 'general', -- 'post', 'avatar', 'shop_cover', 'verification', 'food', 'product', 'service'
  is_private BOOLEAN NOT NULL DEFAULT false,
  storage_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Reviews Table
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES app_users(id),
  order_id TEXT,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  proof_object_key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION' CHECK (status IN ('PENDING_VERIFICATION', 'APPROVED', 'REJECTED', 'ESCALATED')),
  verified_purchase BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ
);

-- 8. General Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES app_users(id),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Inventory Items Table
CREATE TABLE IF NOT EXISTS inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  stock_number INTEGER NOT NULL DEFAULT 0 CHECK (stock_number >= 0),
  note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Orders Table
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES app_users(id),
  status TEXT NOT NULL,
  total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  served_at TIMESTAMPTZ
);

-- 11. Order Lifecycle Events Table
CREATE TABLE IF NOT EXISTS order_events (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==============================================================================
-- Performance & Lookup Indexes
-- ==============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_username_lower ON app_users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_email_lower ON app_users (lower(email));
CREATE INDEX IF NOT EXISTS idx_app_users_role_status ON app_users (role, approval_status);
CREATE INDEX IF NOT EXISTS idx_app_sessions_user_expiry ON app_sessions (user_id, expires_at, revoked_at);
CREATE INDEX IF NOT EXISTS idx_app_sessions_recent ON app_sessions (last_seen_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_shops_owner ON shops (owner_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_images_user_cat ON uploaded_images (user_id, category);
CREATE INDEX IF NOT EXISTS idx_uploaded_images_created ON uploaded_images (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_shop_status ON reviews (shop_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_shop_status ON orders (shop_id, status);
CREATE INDEX IF NOT EXISTS idx_order_events_order_created ON order_events (order_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_created ON audit_logs (entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS idx_inventory_items_shop ON inventory_items (shop_id);
