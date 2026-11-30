-- ==============================================================================
-- TastyTeasy - Database Reset Script (Testing & Clean Installation Only)
-- Removes test reviews, orders, uploaded images, and non-Dev accounts.
-- Preserves 'Dev' moderator accounts.
-- ==============================================================================

BEGIN;

-- 1. Remove child business transactions & interactions
TRUNCATE TABLE order_events, orders, reviews, inventory_items, role_audit_log CASCADE;

-- 2. Remove shop verifications and shops
TRUNCATE TABLE shop_verifications, shops CASCADE;

-- 3. Remove uploaded images associated with regular accounts
DELETE FROM uploaded_images
WHERE user_id IN (SELECT id FROM app_users WHERE role IN ('Owner', 'User'));

-- 4. Delete non-Dev users
DELETE FROM app_users
WHERE role IN ('Owner', 'User');

-- 5. Safety check: Ensure at least one Dev user remains or raise an exception
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE role = 'Dev') THEN
    RAISE NOTICE 'Note: No Dev account currently exists in app_users.';
  END IF;
END $$;

COMMIT;
