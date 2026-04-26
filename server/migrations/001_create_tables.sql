-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ROLES TABLE
-- Stores the fixed role types. Populated by seed, not by users.
-- ============================================================
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- USERS TABLE
-- ============================================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role_id UUID NOT NULL REFERENCES roles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

-- ============================================================
-- REFRESH TOKENS TABLE
-- Stores hashed refresh tokens for session management.
-- ============================================================
CREATE TABLE refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ DEFAULT NULL
);

-- ============================================================
-- DEPARTMENTS TABLE
-- University departments (CS, Physics, Library, Sports, etc.)
-- ============================================================
CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL UNIQUE,
  code VARCHAR(20) NOT NULL UNIQUE,  -- e.g., 'CS', 'PHY', 'LIB'
  description TEXT,
  head_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

-- ============================================================
-- USER_DEPARTMENT_PERMISSIONS TABLE
-- Granular permissions: one row per user per department.
-- permission_type: 'read' | 'write' | 'manage'
-- 'manage' = write + can approve requests in that department
-- A user can have multiple rows (one per department).
-- ============================================================
CREATE TABLE user_department_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  permission_type VARCHAR(20) NOT NULL CHECK (permission_type IN ('read', 'write', 'manage')),
  granted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, department_id)  -- one permission record per user per department
);

-- ============================================================
-- BUILDINGS TABLE
-- Physical buildings on campus.
-- ============================================================
CREATE TABLE buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL UNIQUE,
  code VARCHAR(20) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- LOCATIONS TABLE
-- Rooms inside buildings. Items are assigned a location.
-- ============================================================
CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  room_number VARCHAR(50) NOT NULL,
  room_name VARCHAR(255),            -- e.g., 'Main Lab', 'Staff Room'
  floor INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(building_id, room_number)
);

-- ============================================================
-- CATEGORIES TABLE
-- Item categories scoped per department.
-- e.g., CS dept has 'Computers', 'Networking Gear'
-- Physics dept has 'Lab Instruments', 'Chemicals'
-- ============================================================
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  UNIQUE(department_id, name)
);

-- ============================================================
-- ITEMS TABLE
-- Core table. Every physical item in the university.
-- ============================================================
CREATE TABLE items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  item_code VARCHAR(100) UNIQUE,           -- optional barcode/asset tag
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  min_quantity INTEGER NOT NULL DEFAULT 5,  -- threshold for low-stock alert
  unit VARCHAR(50) NOT NULL DEFAULT 'piece', -- 'piece', 'set', 'litre', 'kg', etc.
  condition VARCHAR(50) NOT NULL DEFAULT 'good'
    CHECK (condition IN ('new', 'good', 'fair', 'poor', 'damaged', 'disposed')),
  purchase_date DATE,
  purchase_price NUMERIC(10, 2),
  supplier_name VARCHAR(255),              -- just a text field, no supplier table
  warranty_expires_at DATE,
  notes TEXT,
  image_url VARCHAR(500),
  is_consumable BOOLEAN NOT NULL DEFAULT FALSE,  -- consumables deplete (paper, chemicals)
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

-- ============================================================
-- ITEM_TRANSACTIONS TABLE
-- Every change to item quantity is recorded here.
-- This is the ledger / audit trail for stock movement.
-- transaction_type: 'add' | 'remove' | 'transfer' | 'adjust' | 'dispose'
-- ============================================================
CREATE TABLE item_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  transaction_type VARCHAR(20) NOT NULL
    CHECK (transaction_type IN ('add', 'remove', 'transfer', 'adjust', 'dispose')),
  quantity_change INTEGER NOT NULL,  -- positive = added, negative = removed
  quantity_before INTEGER NOT NULL,
  quantity_after INTEGER NOT NULL,
  from_location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  to_location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT,                        -- human-readable reason for the change
  reference_id UUID,                  -- links to a request_id if applicable
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ITEM_REQUESTS TABLE
-- Staff can request items (reorder) or request transfers.
-- Managers approve/reject.
-- request_type: 'reorder' | 'transfer' | 'dispose'
-- status: 'pending' | 'approved' | 'rejected' | 'fulfilled'
-- ============================================================
CREATE TABLE item_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  request_type VARCHAR(20) NOT NULL
    CHECK (request_type IN ('reorder', 'transfer', 'dispose')),
  requested_quantity INTEGER NOT NULL CHECK (requested_quantity > 0),
  from_department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  to_department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'fulfilled')),
  priority VARCHAR(20) NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  notes TEXT,
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS TABLE
-- In-app notifications for users.
-- type: 'low_stock' | 'request_update' | 'system' | 'ai_suggestion'
-- ============================================================
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  related_item_id UUID REFERENCES items(id) ON DELETE SET NULL,
  related_request_id UUID REFERENCES item_requests(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- AUDIT_LOGS TABLE
-- Immutable log of all create/update/delete operations.
-- entity_type: 'item' | 'user' | 'department' | 'request' | etc.
-- ============================================================
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(100) NOT NULL,
  entity_id UUID NOT NULL,
  action VARCHAR(20) NOT NULL CHECK (action IN ('create', 'update', 'delete', 'restore')),
  old_values JSONB,
  new_values JSONB,
  performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- AI_SUGGESTIONS TABLE
-- Stores AI-generated reorder suggestions for review.
-- ============================================================
CREATE TABLE ai_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  suggestion_type VARCHAR(50) NOT NULL,  -- 'reorder' | 'dispose' | 'transfer'
  suggested_quantity INTEGER,
  reasoning TEXT NOT NULL,               -- Gemini's explanation
  is_actioned BOOLEAN NOT NULL DEFAULT FALSE,
  actioned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  actioned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
