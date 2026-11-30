-- ==============================================================================
-- TastyTeasy - Enterprise Database Migrations / Extensions
-- NOTE: All enterprise tables and columns are now natively consolidated
-- inside database/schema.sql for single-command Ubuntu server setup.
--
-- This script remains for reference or applying updates to existing instances.
-- ==============================================================================

-- Ensure core extensions exist
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Tables and schema are unified in database/schema.sql
