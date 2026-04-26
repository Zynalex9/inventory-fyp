# Smart University Inventory System — FYP Implementation Blueprint

> **Purpose:** This document is a self-contained implementation guide for an AI agent (or developer). Each phase, sub-task, and decision is described with enough context that no prior knowledge of the codebase is needed. An agent can pick up any phase and implement it correctly without reading any existing code — all conventions, schemas, file paths, and rationale are stated explicitly here.

---

## Project Context (Read Before Any Phase)

### What This System Does
A web-based inventory management system for a **university**. Every physical item across all university departments — chairs, computers, lab equipment, projectors, furniture, lab chemicals, library books, sports equipment, etc. — is tracked here. Staff can add, update, locate, and request items. Managers can approve, transfer, and report on inventory. Admins control everything. An AI layer (Google Gemini free tier) provides smart alerts, search assistance, and auto-reorder suggestions.

### Who Uses It
| Role | Access Level |
|------|-------------|
| `super_admin` | Full access to everything, can create admins |
| `admin` | Full CRUD on all departments, users, items, reports |
| `manager` | CRUD on their own department(s), view others, approve requests |
| `staff_readwrite` | Read + write on assigned departments/categories |
| `staff_readonly` | Read-only on assigned departments/categories |

Permissions are **granular**: a user can have `read` on Department A and `write` on Department B. Roles are hierarchical but permissions are stored per-user per-resource.

### Tech Stack (Non-negotiable)
- **Frontend:** React 18 + TypeScript + Vite + React Router v6 + React Query (TanStack) + Tailwind CSS + shadcn/ui
- **Backend:** Node.js + Express 5 + TypeScript
- **Database:** PostgreSQL 16 (via `pg` node-postgres, raw SQL — no ORM)
- **Auth:** JWT (access token 15min, refresh token 7d stored in httpOnly cookie)
- **AI:** Google Gemini 1.5 Flash (free tier) via `@google/generative-ai` SDK
- **Email:** Nodemailer + Gmail App Password (free)
- **Reports:** `pdfkit` for PDF, `exceljs` for Excel
- **Testing:** Vitest (unit), Supertest (API integration), React Testing Library (component)
- **Linting:** ESLint flat config + Prettier + Husky + lint-staged
- **Docker:** docker-compose with `postgres`, `server`, `client` services
- **Monorepo:** npm workspaces

### Repository Structure (Final State)
```
university-inventory/
├── package.json                  ← root workspace config
├── .env.example
├── .gitignore
├── docker-compose.yml
├── client/
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── eslint.config.js
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── api/                  ← all axios calls
│   │   ├── components/           ← reusable UI components
│   │   ├── pages/                ← route-level components
│   │   ├── hooks/                ← custom React hooks
│   │   ├── store/                ← auth context / zustand
│   │   ├── types/                ← re-exports from shared
│   │   └── utils/
│   └── tests/
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── eslint.config.js
│   ├── src/
│   │   ├── index.ts              ← app entry
│   │   ├── app.ts                ← express app factory
│   │   ├── config/
│   │   │   ├── db.ts             ← pg Pool setup
│   │   │   └── env.ts            ← validated env vars
│   │   ├── middleware/
│   │   │   ├── auth.ts           ← JWT verify middleware
│   │   │   ├── rbac.ts           ← permission check middleware
│   │   │   ├── validate.ts       ← express-validator wrapper
│   │   │   └── errorHandler.ts
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/               ← raw SQL query functions
│   │   └── utils/
│   ├── migrations/               ← numbered SQL migration files
│   └── tests/
└── shared/
    └── types/
        └── index.ts              ← shared TS interfaces
```

### Environment Variables (`.env`)
```
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=university_inventory
DB_USER=postgres
DB_PASSWORD=yourpassword

# Auth
JWT_SECRET=a_long_random_secret_string
JWT_REFRESH_SECRET=another_long_random_secret
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d

# Gemini AI
GEMINI_API_KEY=your_gemini_free_tier_key

# Email
EMAIL_USER=yourgmail@gmail.com
EMAIL_PASS=your_gmail_app_password

# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

### Code Conventions
- All backend functions are `async/await`, errors thrown with a custom `AppError` class
- All API responses follow: `{ success: boolean, data?: any, message?: string, errors?: any[] }`
- All SQL queries live in `/server/src/models/` — no raw SQL in controllers
- Controllers are thin: validate input → call service → send response
- Services contain business logic: call model functions, apply rules, return data
- Every route file has a corresponding test file in `/server/tests/`
- TypeScript strict mode is ON everywhere
- No `any` types — use `unknown` and narrow, or define proper interfaces in `/shared/types/`
- All dates stored as UTC in PostgreSQL, returned as ISO strings
- Soft deletes: items and users have `deleted_at TIMESTAMPTZ` — nothing is hard-deleted

---

## PHASE 1 — Project Setup & Tooling
**Duration: Days 1–2**
**Goal:** A running monorepo with linting, formatting, git hooks, and a connected database. Nothing more.

---

### 1.1 — Repository & Monorepo Initialization

**1.1.0 — Create root workspace**
Create directory `university-inventory/`. Initialize git (`git init`). Create root `package.json`:
```json
{
  "name": "university-inventory",
  "private": true,
  "workspaces": ["client", "server", "shared"],
  "scripts": {
    "dev:server": "npm run dev --workspace=server",
    "dev:client": "npm run dev --workspace=client",
    "lint": "npm run lint --workspaces",
    "test": "npm run test --workspaces"
  }
}
```

**1.1.1 — Create shared types package**
Create `shared/package.json`:
```json
{
  "name": "@inventory/shared",
  "version": "1.0.0",
  "main": "types/index.ts",
  "types": "types/index.ts"
}
```
Create `shared/types/index.ts` with all shared TypeScript interfaces (see Phase 2 for full schema — define interfaces after schema is finalized). For now, add placeholder:
```ts
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}
```

**1.1.2 — Initialize server**
Inside `server/`, run `npm init -y`. Install production deps:
```
npm install express pg dotenv cors helmet express-rate-limit express-validator morgan jsonwebtoken bcryptjs nodemailer @google/generative-ai pdfkit exceljs uuid
```
Install dev deps:
```
npm install -D typescript @types/node @types/express @types/pg @types/jsonwebtoken @types/bcryptjs @types/nodemailer @types/morgan @types/uuid ts-node-dev vitest supertest @types/supertest
```
Create `server/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "paths": {
      "@inventory/shared": ["../shared/types/index.ts"]
    }
  },
  "include": ["src/**/*", "tests/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**1.1.3 — Initialize client**
Inside `client/`, run `npm create vite@latest . -- --template react-ts`. Then install additional deps:
```
npm install react-router-dom @tanstack/react-query axios zustand react-hook-form zod @hookform/resolvers lucide-react
npm install -D tailwindcss postcss autoprefixer @testing-library/react @testing-library/jest-dom @testing-library/user-event vitest jsdom
```
Initialize Tailwind: `npx tailwindcss init -p`. Configure `tailwind.config.js` to scan `./src/**/*.{ts,tsx}`.

Install shadcn/ui: `npx shadcn-ui@latest init` — choose defaults, use CSS variables, Tailwind, TypeScript.

---

### 1.2 — Linting & Formatting

**1.2.0 — ESLint setup (server)**
Create `server/eslint.config.js`:
```js
import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

export default [
  js.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    languageOptions: { parser: tsParser, parserOptions: { project: './tsconfig.json' } },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': 'warn',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'error',
    },
  },
];
```

**1.2.1 — ESLint setup (client)**
Same structure for `client/eslint.config.js` but add React plugin rules:
```js
// additionally include:
import reactPlugin from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
// rules: react/prop-types: off, react-hooks/rules-of-hooks: error, react-hooks/exhaustive-deps: warn
```

**1.2.2 — Prettier**
Create root `.prettierrc`:
```json
{
  "semi": true,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5",
  "printWidth": 100,
  "endOfLine": "lf"
}
```
Create root `.prettierignore`: `dist/, node_modules/, *.sql`

**1.2.3 — Husky + lint-staged**
In root: `npx husky init`. Install lint-staged: `npm install -D lint-staged -w root`.
Add to root `package.json`:
```json
"lint-staged": {
  "**/*.{ts,tsx}": ["eslint --fix", "prettier --write"],
  "**/*.{json,md,css}": ["prettier --write"]
}
```
Set `.husky/pre-commit` to run `npx lint-staged`.
Set `.husky/pre-push` to run `npm test`.

---

### 1.3 — Database & Docker Setup

**1.3.0 — docker-compose.yml**
Create root `docker-compose.yml`:
```yaml
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: university_inventory
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: yourpassword
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./server/migrations:/docker-entrypoint-initdb.d

  server:
    build: ./server
    env_file: .env
    ports:
      - "5000:5000"
    depends_on:
      - postgres

  client:
    build: ./client
    ports:
      - "5173:5173"
    depends_on:
      - server

volumes:
  pgdata:
```

**1.3.1 — Database connection pool**
Create `server/src/config/db.ts`:
```ts
import { Pool } from 'pg';
import { env } from './env';

export const pool = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error', err);
  process.exit(-1);
});
```

**1.3.2 — Env validation**
Create `server/src/config/env.ts` using a validation pattern (no extra library needed):
```ts
function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export const env = {
  DB_HOST: requireEnv('DB_HOST'),
  DB_PORT: parseInt(requireEnv('DB_PORT')),
  DB_NAME: requireEnv('DB_NAME'),
  DB_USER: requireEnv('DB_USER'),
  DB_PASSWORD: requireEnv('DB_PASSWORD'),
  JWT_SECRET: requireEnv('JWT_SECRET'),
  JWT_REFRESH_SECRET: requireEnv('JWT_REFRESH_SECRET'),
  GEMINI_API_KEY: requireEnv('GEMINI_API_KEY'),
  EMAIL_USER: requireEnv('EMAIL_USER'),
  EMAIL_PASS: requireEnv('EMAIL_PASS'),
  PORT: parseInt(process.env.PORT || '5000'),
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLIENT_URL: requireEnv('CLIENT_URL'),
};
```

**1.3.3 — Migration runner script**
Create `server/src/utils/migrate.ts`. This script reads all `.sql` files in `/server/migrations/` in numeric order and runs them against the pool. Run with `npx ts-node src/utils/migrate.ts`. Migration files are named `001_initial_schema.sql`, `002_seed_roles.sql`, etc.

---

### 1.4 — Phase 1 Unit Tests

**1.4.0 — Test: env validation throws on missing vars**
In `server/tests/config/env.test.ts`: unset a required env var, import env, assert it throws. Restore afterward.

**1.4.1 — Test: database pool connects**
In `server/tests/config/db.test.ts`: import pool, run `pool.query('SELECT 1')`, assert no error. This requires a running PostgreSQL (use the Docker container).

**1.4.2 — Lint check passes**
Run `npm run lint` from root. Zero errors = phase complete.

---

## PHASE 2 — Database Schema
**Duration: Days 3–5**
**Goal:** All PostgreSQL tables, indexes, constraints, and seed data defined. This is the most critical phase — get it right before writing a single API.

---

### 2.1 — Schema Design Decisions

**Key decisions made (do not change without updating this doc):**
- All primary keys are `UUID` generated by PostgreSQL (`gen_random_uuid()`)
- All timestamps are `TIMESTAMPTZ` (timezone-aware), default `NOW()`
- Soft deletes: `deleted_at TIMESTAMPTZ DEFAULT NULL` — a non-null value means deleted
- Permissions are stored in a `user_department_permissions` junction table
- Items belong to a `department`, a `category`, and optionally a `location` (room/building)
- `quantity` is always an integer (no decimals for physical items)
- Low stock threshold is stored per-item as `min_quantity`
- All `name` fields have a `UNIQUE` constraint within their scope (e.g., category name unique per department)
- Audit log table records every create/update/delete action

---

### 2.2 — Migration File: `001_create_tables.sql`

Create `server/migrations/001_create_tables.sql` with exactly this content:

```sql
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
```

---

### 2.3 — Migration File: `002_create_indexes.sql`

```sql
-- Users
CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_role_id ON users(role_id);

-- Items
CREATE INDEX idx_items_department_id ON items(department_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_category_id ON items(category_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_location_id ON items(location_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_item_code ON items(item_code) WHERE item_code IS NOT NULL;
CREATE INDEX idx_items_low_stock ON items(department_id) WHERE quantity <= min_quantity AND deleted_at IS NULL;
CREATE INDEX idx_items_name_search ON items USING gin(to_tsvector('english', name || ' ' || COALESCE(description, '')));

-- Transactions
CREATE INDEX idx_transactions_item_id ON item_transactions(item_id);
CREATE INDEX idx_transactions_created_at ON item_transactions(created_at DESC);
CREATE INDEX idx_transactions_performed_by ON item_transactions(performed_by);

-- Requests
CREATE INDEX idx_requests_item_id ON item_requests(item_id);
CREATE INDEX idx_requests_status ON item_requests(status);
CREATE INDEX idx_requests_requested_by ON item_requests(requested_by);

-- Notifications
CREATE INDEX idx_notifications_user_id ON notifications(user_id) WHERE is_read = FALSE;

-- Audit logs
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_performed_by ON audit_logs(performed_by);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at DESC);

-- Permissions
CREATE INDEX idx_permissions_user_id ON user_department_permissions(user_id);

-- AI suggestions
CREATE INDEX idx_ai_suggestions_item_id ON ai_suggestions(item_id) WHERE is_actioned = FALSE;
```

---

### 2.4 — Migration File: `003_seed_data.sql`

```sql
-- Seed roles (fixed, never changed by users)
INSERT INTO roles (name, description) VALUES
  ('super_admin', 'Full system access including admin management'),
  ('admin', 'Full access to all departments and items'),
  ('manager', 'Manage assigned departments, approve requests'),
  ('staff_readwrite', 'Read and write in assigned departments'),
  ('staff_readonly', 'Read-only access to assigned departments');

-- Seed buildings
INSERT INTO buildings (name, code) VALUES
  ('Main Academic Block', 'MAB'),
  ('Science Block', 'SCI'),
  ('Library Building', 'LIB'),
  ('Sports Complex', 'SPT'),
  ('Administration Block', 'ADM'),
  ('Computer Science Block', 'CSB');

-- Seed default super_admin user (password: Admin@123)
-- Password hash for 'Admin@123' using bcrypt rounds=12
INSERT INTO users (username, email, password_hash, full_name, role_id)
SELECT
  'superadmin',
  'admin@university.edu',
  '$2b$12$placeholderHashReplaceAtRuntime',
  'System Administrator',
  id
FROM roles WHERE name = 'super_admin';
```

> **Note for agent:** The password hash in seed is a placeholder. The actual hash for `Admin@123` must be generated at migration time using `bcrypt.hash('Admin@123', 12)` in a Node.js script. Create `server/src/utils/seedAdmin.ts` that generates the hash and runs the INSERT if no super_admin exists. Run this after migrations.

---

### 2.5 — Shared TypeScript Interfaces

Update `shared/types/index.ts` to match the schema exactly:

```ts
export type RoleName = 'super_admin' | 'admin' | 'manager' | 'staff_readwrite' | 'staff_readonly';
export type PermissionType = 'read' | 'write' | 'manage';
export type ItemCondition = 'new' | 'good' | 'fair' | 'poor' | 'damaged' | 'disposed';
export type TransactionType = 'add' | 'remove' | 'transfer' | 'adjust' | 'dispose';
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'fulfilled';
export type RequestType = 'reorder' | 'transfer' | 'dispose';
export type RequestPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: RoleName;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  headUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  departmentId: string;
  departmentName: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface Location {
  id: string;
  buildingId: string;
  buildingName: string;
  roomNumber: string;
  roomName: string | null;
  floor: number | null;
}

export interface Item {
  id: string;
  name: string;
  description: string | null;
  itemCode: string | null;
  categoryId: string;
  categoryName: string;
  departmentId: string;
  departmentName: string;
  locationId: string | null;
  locationLabel: string | null;  // "Building - Room" concatenated
  quantity: number;
  minQuantity: number;
  unit: string;
  condition: ItemCondition;
  purchaseDate: string | null;
  purchasePrice: number | null;
  supplierName: string | null;
  warrantyExpiresAt: string | null;
  notes: string | null;
  imageUrl: string | null;
  isConsumable: boolean;
  isLowStock: boolean;  // computed: quantity <= minQuantity
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ItemTransaction {
  id: string;
  itemId: string;
  itemName: string;
  transactionType: TransactionType;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  performedBy: string | null;
  performedByName: string | null;
  reason: string | null;
  createdAt: string;
}

export interface ItemRequest {
  id: string;
  itemId: string;
  itemName: string;
  requestType: RequestType;
  requestedQuantity: number;
  fromDepartmentId: string | null;
  toDepartmentId: string | null;
  status: RequestStatus;
  priority: RequestPriority;
  notes: string | null;
  requestedBy: string | null;
  requestedByName: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  relatedItemId: string | null;
  relatedRequestId: string | null;
  createdAt: string;
}

export interface AiSuggestion {
  id: string;
  itemId: string;
  itemName: string;
  suggestionType: string;
  suggestedQuantity: number | null;
  reasoning: string;
  isActioned: boolean;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}
```

---

### 2.6 — Phase 2 Unit Tests

**2.6.0 — Test: all tables exist**
After running migrations, query `information_schema.tables` and assert all 12 tables are present: `roles`, `users`, `refresh_tokens`, `departments`, `user_department_permissions`, `buildings`, `locations`, `categories`, `items`, `item_transactions`, `item_requests`, `notifications`, `audit_logs`, `ai_suggestions`.

**2.6.1 — Test: foreign key constraints work**
Attempt to insert an item with a non-existent `category_id`. Assert PostgreSQL throws a foreign key violation error.

**2.6.2 — Test: check constraints work**
Attempt to insert an item with `quantity = -1`. Assert it throws a check constraint violation.
Attempt to insert a user_department_permissions row with `permission_type = 'superpower'`. Assert violation.

**2.6.3 — Test: soft delete pattern**
Insert an item, set `deleted_at = NOW()`, query with `WHERE deleted_at IS NULL`. Assert the item is not returned.

**2.6.4 — Test: full-text search index works**
Insert an item with name `'Dell Latitude Laptop'`. Run `to_tsvector` search for `'laptop'`. Assert it returns the item.

---

## PHASE 3 — Authentication & RBAC
**Duration: Days 6–8**
**Goal:** Login, logout, token refresh, and permission middleware working. No feature routes yet.

---

### 3.1 — Express App Setup

**3.1.0 — Create `server/src/app.ts`**
The Express app factory (not the server). This file exports the configured Express app so it can be imported in tests without starting the HTTP server.

```ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';
// (other routes imported here as phases progress)

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api', limiter);

app.use('/api/auth', authRoutes);
// (add more routes here)

app.use(errorHandler);

export default app;
```

**3.1.1 — Create `server/src/index.ts`**
```ts
import app from './app';
import { env } from './config/env';
import { pool } from './config/db';

const server = app.listen(env.PORT, async () => {
  try {
    await pool.query('SELECT 1');
    console.warn(`Server running on port ${env.PORT}`);
  } catch (err) {
    console.error('Database connection failed:', err);
    process.exit(1);
  }
});

export default server;
```

**3.1.2 — Custom AppError class**
Create `server/src/utils/AppError.ts`:
```ts
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public errors?: { field: string; message: string }[]
  ) {
    super(message);
    this.name = 'AppError';
  }
}
```

**3.1.3 — Error handler middleware**
Create `server/src/middleware/errorHandler.ts`. It catches `AppError` and sends the standard `ApiResponse` format. For unexpected errors in development, it includes the stack trace. In production, it sends a generic message.

---

### 3.2 — Auth Model & Service

**3.2.0 — User model (`server/src/models/user.model.ts`)**
Functions (all return properly typed results or throw `AppError`):
- `findByEmail(email: string)` — returns user with role name joined, or null
- `findById(id: string)` — same
- `createUser(data: CreateUserDto)` — inserts, returns new user
- `updateLastLogin(userId: string)` — sets `last_login_at = NOW()`
- `findAllUsers(filters)` — paginated list with role name, excludes soft-deleted

**3.2.1 — Refresh token model (`server/src/models/refreshToken.model.ts`)**
Functions:
- `createRefreshToken(userId, tokenHash, expiresAt)` — inserts
- `findValidToken(tokenHash)` — finds non-revoked, non-expired token
- `revokeToken(tokenHash)` — sets `revoked_at = NOW()`
- `revokeAllUserTokens(userId)` — revokes all tokens for a user (logout everywhere)

**3.2.2 — Auth service (`server/src/services/auth.service.ts`)**
Functions:
- `login(email, password)` — find user, compare bcrypt hash, generate access + refresh tokens, store hashed refresh token, return tokens + user data
- `refreshAccessToken(refreshToken)` — hash the incoming token, look it up, verify not expired/revoked, generate new access token
- `logout(refreshToken)` — revoke the token
- `hashToken(token)` — SHA-256 hash for storing (do NOT store raw JWT)

Token generation: Access token payload = `{ userId, roleId, roleName }`, signed with `JWT_SECRET`, expires in `ACCESS_TOKEN_EXPIRY`. Refresh token = random UUID (`crypto.randomUUID()`), stored hashed.

---

### 3.3 — Auth Routes & Controller

**3.3.0 — Auth routes (`server/src/routes/auth.routes.ts`)**
```
POST /api/auth/login
POST /api/auth/refresh
POST /api/auth/logout
GET  /api/auth/me        (protected)
```

**3.3.1 — Auth controller (`server/src/controllers/auth.controller.ts`)**
- `POST /login`: validate body (email required, password required), call `authService.login`, set refresh token as httpOnly cookie (`sameSite: 'strict'`, `secure: false` in dev), return access token + user in response body.
- `POST /refresh`: read refresh token from cookie, call `authService.refreshAccessToken`, return new access token.
- `POST /logout`: read cookie, call `authService.logout`, clear cookie.
- `GET /me`: protected by auth middleware, return `req.user`.

**3.3.2 — Validate middleware (`server/src/middleware/validate.ts`)**
Wraps `express-validator`'s `validationResult`. If errors exist, throw `AppError(400, 'Validation failed', errors)`. Usage pattern:
```ts
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  validate,
], authController.login);
```

---

### 3.4 — Auth Middleware

**3.4.0 — JWT middleware (`server/src/middleware/auth.ts`)**
```ts
export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) throw new AppError(401, 'No token provided');
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    req.user = { userId: decoded.userId, roleId: decoded.roleId, roleName: decoded.roleName };
    next();
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }
};
```
Attach this to all protected routes. Type-augment Express's `Request` interface in `server/src/types/express.d.ts` to include `req.user`.

**3.4.1 — RBAC middleware (`server/src/middleware/rbac.ts`)**
Two middleware factories:

`requireRole(...roles: RoleName[])` — checks `req.user.roleName` is in the allowed list.

`requireDepartmentPermission(permissionType: PermissionType)` — looks up `user_department_permissions` for the `departmentId` from `req.params.departmentId` or `req.body.departmentId`. Admins and super_admins bypass this check. Managers with `manage` permission pass all checks for their departments.

```ts
// Usage example:
router.get('/departments/:departmentId/items',
  authenticate,
  requireDepartmentPermission('read'),
  itemController.getItems
);
```

---

### 3.5 — Phase 3 Unit Tests

**3.5.0 — Test: login with valid credentials**
Seed a test user, POST to `/api/auth/login`, assert 200, access token in body, cookie set.

**3.5.1 — Test: login with wrong password**
Assert 401 response.

**3.5.2 — Test: access protected route without token**
Assert 401.

**3.5.3 — Test: access protected route with valid token**
Assert 200 and correct user returned.

**3.5.4 — Test: refresh token flow**
Login → get cookie → POST `/refresh` with cookie → assert new access token returned.

**3.5.5 — Test: logout invalidates refresh token**
Login → logout → attempt refresh → assert 401.

**3.5.6 — Test: RBAC blocks wrong role**
Login as `staff_readonly`, attempt route that requires `admin` role → assert 403.

**3.5.7 — Test: department permission check**
Give user `read` permission on dept A, `write` on dept B. Attempt write operation on dept A → assert 403. Attempt on dept B → assert 200.

---

## PHASE 4 — Core Inventory API
**Duration: Days 9–13**
**Goal:** All CRUD endpoints for Departments, Categories, Locations, Items, and Transactions. This is the largest backend phase.

---

### 4.1 — Departments API

**Endpoints:**
```
GET    /api/departments              (admin, manager, staff)
GET    /api/departments/:id          (admin, manager, staff)
POST   /api/departments              (admin only)
PUT    /api/departments/:id          (admin only)
DELETE /api/departments/:id          (admin only — soft delete)
GET    /api/departments/:id/stats    (items count, low stock count)
```

**Model (`department.model.ts`):**
- `findAll(includeDeleted?: boolean)` — joins `head_user` name
- `findById(id)` — same join
- `create(data)` — insert, return new record
- `update(id, data)` — update, return updated record
- `softDelete(id)` — set `deleted_at = NOW()`
- `getDepartmentStats(id)` — count items, count low-stock items for a department

**Validation rules:**
- `name`: required, min 2 chars, max 255
- `code`: required, uppercase, 2–20 chars, alphanumeric only
- `description`: optional
- `headUserId`: optional, must be valid UUID if provided

---

### 4.2 — Categories API

**Endpoints:**
```
GET    /api/departments/:departmentId/categories
POST   /api/departments/:departmentId/categories   (write/manage/admin)
PUT    /api/categories/:id                          (write/manage/admin)
DELETE /api/categories/:id                          (admin only)
```

**Model (`category.model.ts`):**
- `findByDepartment(departmentId)` — returns categories with item count for that dept
- `findById(id)` — returns with department name
- `create(departmentId, data)` — insert
- `update(id, data)` — update
- `softDelete(id)` — only allowed if no active items in category (check first, throw if any exist)

---

### 4.3 — Locations API

**Endpoints:**
```
GET    /api/buildings                             (all roles)
GET    /api/buildings/:buildingId/locations       (all roles)
POST   /api/buildings                             (admin only)
POST   /api/buildings/:buildingId/locations       (admin only)
PUT    /api/locations/:id                         (admin only)
```

**Model (`location.model.ts`):**
- `findAllBuildings()` — returns buildings with room count
- `findLocationsByBuilding(buildingId)` — returns locations with item count
- `findById(id)` — returns with building name
- `create(buildingId, data)` — insert location

---

### 4.4 — Items API

This is the most complex model. Every data-changing operation must also write to `item_transactions` and `audit_logs` within the same database transaction.

**Endpoints:**
```
GET    /api/items                                 (filtered, paginated)
GET    /api/items/:id                             (permission check)
POST   /api/items                                 (write/manage/admin)
PUT    /api/items/:id                             (write/manage/admin)
DELETE /api/items/:id                             (admin only — soft delete)
PATCH  /api/items/:id/quantity                    (write/manage/admin)
GET    /api/items/:id/transactions                (read/write/manage/admin)
GET    /api/items/low-stock                       (admin/manager)
GET    /api/items/search?q=...                    (all roles with read)
```

**Query filters for `GET /api/items`:**
- `departmentId` — filter by department
- `categoryId` — filter by category
- `locationId` — filter by location
- `condition` — filter by condition
- `isLowStock` — boolean, show only low-stock items
- `isConsumable` — boolean
- `q` — text search (uses PostgreSQL full-text index)
- `page`, `limit` — pagination (default: page=1, limit=20, max limit=100)
- `sortBy` — `name | quantity | createdAt | updatedAt`
- `sortOrder` — `asc | desc`

**Model (`item.model.ts`) — key functions:**

`findAll(filters, userPermissions)` — builds dynamic SQL based on filters. Applies department permission filtering if user is not admin. Joins category, department, location. Returns paginated result.

`findById(id)` — full item with all joins.

`create(data, performedById)` — wraps in a PostgreSQL transaction (`BEGIN/COMMIT`):
1. Insert into `items`
2. Insert into `item_transactions` (type: `add`, quantity_change = initial quantity, quantity_before = 0)
3. Insert into `audit_logs`
4. Return new item

`updateQuantity(itemId, newQuantity, performedById, reason, transactionType)` — wraps in PostgreSQL transaction:
1. SELECT current quantity (with `FOR UPDATE` lock)
2. Update `items.quantity`
3. Insert `item_transactions` with before/after values
4. If new quantity <= `min_quantity`, trigger low-stock alert (call notification service)
5. Insert `audit_logs`
6. Return updated item

`update(id, data, performedById)` — updates item fields (not quantity — that uses `updateQuantity`). Audit logs the change with old/new JSONB values.

`softDelete(id, performedById)` — sets `deleted_at`, audit logs.

`findLowStock(departmentId?)` — returns items where `quantity <= min_quantity AND deleted_at IS NULL`.

`searchFullText(query, filters)` — uses PostgreSQL `to_tsquery` with the GIN index.

**Validation rules for item creation/update:**
- `name`: required, 2–255 chars
- `categoryId`: required, valid UUID, must exist
- `departmentId`: required, valid UUID, must exist
- `quantity`: required integer, >= 0
- `minQuantity`: required integer, >= 0
- `unit`: required, max 50 chars
- `condition`: must be one of the enum values
- `itemCode`: optional, unique if provided
- `purchasePrice`: optional, positive number
- `purchaseDate`: optional, valid date string
- `warrantyExpiresAt`: optional, valid date string

---

### 4.5 — Requests API

**Endpoints:**
```
GET    /api/requests                      (own requests for staff; all for admin/manager)
GET    /api/requests/:id
POST   /api/requests                      (staff_readwrite, manager, admin)
PATCH  /api/requests/:id/review           (manager/admin — approve or reject)
PATCH  /api/requests/:id/fulfill          (manager/admin — mark as fulfilled)
```

**Review action:** When a request is approved:
- Update `item_requests.status = 'approved'`, set `reviewed_by`, `reviewed_at`
- Notify the requester (in-app notification)
- Do NOT change item quantity yet — quantity changes on `fulfill`

**Fulfill action:** When a request is fulfilled:
- Call `itemModel.updateQuantity` with the requested quantity change
- Update request status to `fulfilled`
- For `transfer` type, also update item's `department_id` and `location_id`

---

### 4.6 — Users Management API (admin only)

**Endpoints:**
```
GET    /api/users                         (admin/super_admin)
GET    /api/users/:id
POST   /api/users                         (admin/super_admin)
PUT    /api/users/:id
DELETE /api/users/:id                     (soft delete)
GET    /api/users/:id/permissions
POST   /api/users/:id/permissions         (grant dept permission)
DELETE /api/users/:id/permissions/:deptId (revoke dept permission)
```

**Password policy:** Minimum 8 chars, at least 1 uppercase, 1 lowercase, 1 number, 1 special character. Validated on create and on explicit password update.

**Permission management:** Admins can grant/revoke any department permission. Managers can only grant up to `write` (not `manage`) in their own departments.

---

### 4.7 — Audit Log Utility

Create `server/src/utils/auditLogger.ts`:
```ts
export async function logAudit(params: {
  client: PoolClient;  // must use same transaction client
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'restore';
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  performedBy?: string;
  ipAddress?: string;
}): Promise<void>
```
This function is always called inside an existing database transaction so it shares the same `COMMIT/ROLLBACK`.

---

### 4.8 — Phase 4 Unit Tests

**4.8.0 — Item CRUD tests (server/tests/items.test.ts)**
- Create item → assert 201, correct fields returned
- Create item with duplicate `itemCode` → assert 409
- Get item by id → assert 200 with all joined fields
- Update item quantity → assert transaction record created, audit log created
- Soft delete item → assert GET returns 404, item still in DB with `deleted_at` set

**4.8.1 — Permission filtering tests**
- User with read-only on dept A requests items from dept B → assert 403
- Admin requests items from any dept → assert 200

**4.8.2 — Low stock detection test**
- Create item with `quantity=5, min_quantity=5` → assert `isLowStock = true`
- Reduce quantity to 4 → assert notification created in DB for relevant managers

**4.8.3 — Full-text search test**
- Create item named `'HP LaserJet Printer Model 1020'`
- Search with `q=laserjet` → assert item is returned

**4.8.4 — Pagination test**
- Seed 25 items. Request page=2, limit=10 → assert 10 items returned, total=25, totalPages=3

**4.8.5 — Request workflow test**
- Create reorder request → assert status=pending
- Manager approves → assert status=approved, requester notified
- Manager fulfills → assert item quantity increased, status=fulfilled, transaction recorded

**4.8.6 — PostgreSQL transaction integrity test**
- Simulate failure mid-transaction (e.g., invalid audit log insert). Assert item quantity was NOT changed (full rollback).

---

## PHASE 5 — Frontend (React)
**Duration: Days 14–20**
**Goal:** Complete UI for all inventory operations. Auth flow, dashboard, item management, requests.

---

### 5.1 — Project Structure & Routing

**5.1.0 — File structure**
```
client/src/
├── api/
│   ├── client.ts        ← axios instance with interceptors
│   ├── auth.api.ts
│   ├── items.api.ts
│   ├── departments.api.ts
│   ├── categories.api.ts
│   ├── requests.api.ts
│   ├── users.api.ts
│   └── notifications.api.ts
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   ├── TopBar.tsx
│   │   ├── Layout.tsx    ← wraps authenticated pages
│   │   └── ProtectedRoute.tsx
│   ├── ui/               ← shadcn/ui components (auto-generated)
│   ├── items/
│   │   ├── ItemCard.tsx
│   │   ├── ItemTable.tsx
│   │   ├── ItemForm.tsx
│   │   ├── ItemFilters.tsx
│   │   └── LowStockBadge.tsx
│   ├── requests/
│   │   ├── RequestTable.tsx
│   │   └── RequestForm.tsx
│   └── shared/
│       ├── ConfirmDialog.tsx
│       ├── Pagination.tsx
│       ├── SearchBar.tsx
│       └── StatCard.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── useItems.ts
│   ├── useDepartments.ts
│   └── useNotifications.ts
├── pages/
│   ├── LoginPage.tsx
│   ├── DashboardPage.tsx
│   ├── ItemsPage.tsx
│   ├── ItemDetailPage.tsx
│   ├── RequestsPage.tsx
│   ├── DepartmentsPage.tsx
│   ├── UsersPage.tsx
│   ├── ReportsPage.tsx
│   └── NotFoundPage.tsx
├── store/
│   └── authStore.ts      ← Zustand store for auth state
└── utils/
    ├── permissions.ts    ← client-side permission helpers
    └── formatters.ts     ← date, number formatters
```

**5.1.1 — Axios client setup (`client/src/api/client.ts`)**
Create an Axios instance with `baseURL = import.meta.env.VITE_API_URL` (default `http://localhost:5000/api`). Add request interceptor to attach `Authorization: Bearer <token>` from Zustand store. Add response interceptor: on 401, attempt token refresh, retry original request. On refresh failure, clear auth state and redirect to login.

**5.1.2 — React Router setup (`client/src/App.tsx`)**
```
/ → redirect to /dashboard
/login → LoginPage (public only — redirect to dashboard if already authed)
/dashboard → DashboardPage (protected)
/items → ItemsPage (protected, read permission)
/items/:id → ItemDetailPage (protected)
/requests → RequestsPage (protected)
/departments → DepartmentsPage (admin/manager only)
/users → UsersPage (admin only)
/reports → ReportsPage (admin/manager only)
* → NotFoundPage
```
`ProtectedRoute` component wraps protected routes. It checks `authStore.isAuthenticated`. If false, redirects to `/login`.

**5.1.3 — Zustand auth store (`client/src/store/authStore.ts`)**
State: `{ user: User | null, accessToken: string | null, isAuthenticated: boolean }`.
Actions: `setAuth(user, token)`, `clearAuth()`, `refreshToken()`.
Persist to `sessionStorage` (not `localStorage` — expires when browser closes, better for university kiosk/shared PC scenario).

---

### 5.2 — Pages Implementation

**5.2.0 — Login Page**
Form with email + password fields using `react-hook-form` + `zod` validation. On submit, calls `authApi.login`. On success, `setAuth` in Zustand, redirect to `/dashboard`. Show error toast on failure.

**5.2.1 — Dashboard Page**
Uses React Query to fetch in parallel:
- Total items count (grouped by department)
- Low stock items count
- Pending requests count
- Recent transactions (last 10)

Displays: 4 stat cards at top, a low-stock items alert table, recent activity feed. All numbers are department-filtered based on user's permissions.

**5.2.2 — Items Page**
- Filter bar: department dropdown, category dropdown, condition filter, low-stock toggle, search input
- Items table with columns: Name, Code, Category, Department, Location, Quantity (with color indicator), Condition, Actions
- Quantity column: red if low stock, amber if <= 2x min_quantity, green otherwise
- Pagination controls
- "Add Item" button (shown only if user has write permission)
- Click row → navigate to ItemDetailPage

**5.2.3 — Item Detail Page**
Shows full item info. Two tabs: "Details" and "Transaction History".
- Details tab: all item fields, edit button (permission-gated), delete button (admin only)
- Edit opens inline form (same ItemForm component as create)
- "Adjust Quantity" button opens modal with: new quantity input, reason field, transaction type select
- Transaction History tab: table of all transactions for this item

**5.2.4 — Requests Page**
Two views based on role:
- Staff: shows own requests with status badges, "New Request" button
- Admin/Manager: shows all pending requests first, approve/reject/fulfill actions

**5.2.5 — Departments Page (admin/manager)**
Table of departments with item counts. Click to expand and see categories. Admin can add/edit/delete.

**5.2.6 — Users Page (admin only)**
Table of all users. Create user form. Click user to see/edit permissions (grant/revoke per department).

**5.2.7 — Permission-gated UI helper**
Create `client/src/utils/permissions.ts`:
```ts
export function canWrite(user: User, departmentId: string): boolean
export function canManage(user: User, departmentId: string): boolean
export function isAdmin(user: User): boolean
export function isAdminOrManager(user: User): boolean
```
Use these helpers to conditionally render buttons, form fields, and action menus. Never rely solely on backend for UI gating — hide UI proactively, but always enforce on backend too.

---

### 5.3 — Notifications UI

**5.3.0 — Notification bell in TopBar**
Shows unread count badge. Clicking opens a dropdown with last 10 notifications. Each notification shows title, message, and timestamp. Click marks as read and navigates to related item/request if applicable.

**5.3.1 — Polling for new notifications**
Use React Query's `refetchInterval: 30000` (every 30 seconds) to poll `GET /api/notifications/unread-count`. When count increases, show a toast. This is polling-based (no WebSockets needed for FYP).

---

### 5.4 — Phase 5 Unit Tests (Frontend)

**5.4.0 — Component tests (React Testing Library)**
- `ItemTable`: renders items correctly, shows low stock badge when `isLowStock=true`
- `LoginPage`: form validation errors shown on submit with empty fields, form submits correctly with valid data
- `ProtectedRoute`: redirects unauthenticated users to /login
- `LowStockBadge`: renders with correct color class

**5.4.1 — Hook tests**
- `useAuth`: returns correct permission values for different role scenarios
- API mock with MSW (Mock Service Worker) for isolated hook testing

---

## PHASE 6 — Smart Features & AI (Gemini)
**Duration: Days 21–24**
**Goal:** Low-stock alerts, AI-powered search assistance, and auto-reorder suggestions using Gemini Flash free tier.

---

### 6.1 — Low-Stock Alert System (Rule-Based)

**6.1.0 — Alert trigger on quantity update**
In `item.model.ts`, inside `updateQuantity`, after the update: if `new_quantity <= min_quantity`, call `notificationService.createLowStockAlert(item, affectedManagers)`. This is synchronous within the request — no background job needed.

**6.1.1 — Find affected managers**
Query: find all users who have `manage` or `write` permission on the item's department, plus all admins. These users get both in-app notifications and email alerts.

**6.1.2 — Notification service (`server/src/services/notification.service.ts`)**
- `createNotification(userId, type, title, message, relatedItemId?)` — inserts into `notifications` table
- `createLowStockAlert(item, managers)` — creates notifications + sends emails
- `markAsRead(notificationId, userId)` — updates `is_read = true`
- `getUnreadCount(userId)` — returns integer

---

### 6.2 — Email Service

**6.2.0 — Email service (`server/src/services/email.service.ts`)**
Initialize Nodemailer transporter with Gmail SMTP:
```ts
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: env.EMAIL_USER, pass: env.EMAIL_PASS }
});
```
Functions:
- `sendLowStockAlert(to, itemName, currentQty, minQty, department)` — sends HTML email with item details
- `sendRequestUpdate(to, requestId, status, itemName)` — notifies requester of approval/rejection

Email templates are inline HTML strings (no templating library needed for FYP). Keep them simple and readable.

---

### 6.3 — Gemini AI Integration

**6.3.0 — Gemini client setup (`server/src/config/gemini.ts`)**
```ts
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from './env';

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
export const geminiModel = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
```
Use `gemini-1.5-flash` — it is free tier, fast, and sufficient for this use case.

**6.3.1 — AI service (`server/src/services/ai.service.ts`)**

**Function 1: `getReorderSuggestions(departmentId?)`**
- Fetch all low-stock items (optionally filtered by department) with their transaction history (last 30 days)
- Build a prompt with the inventory data as structured JSON
- Ask Gemini: *"Given this inventory data, suggest which items need reordering and in what quantities. Consider usage rate from transaction history. Return JSON array with fields: itemId, itemName, currentQty, suggestedOrderQty, reasoning."*
- Parse the JSON response
- Save each suggestion to `ai_suggestions` table
- Return suggestions

**Function 2: `searchAssist(query, availableItems)`**
- Takes a natural language query like "I need something to write on a whiteboard"
- Sends query + a summarized item list to Gemini
- Ask Gemini: *"From this inventory list, which items best match the user's request? Return JSON array of itemIds with relevance score 1-10 and brief reason."*
- Return matched item IDs for frontend to highlight

**Function 3: `analyzeConsumptionTrends(itemId)`**
- Fetch the last 90 days of transactions for the item
- Ask Gemini to summarize the consumption pattern and predict when stockout will occur
- Return a human-readable summary string

**Prompt Engineering Rules:**
- Always instruct Gemini to respond in JSON only: *"Respond ONLY with valid JSON. No markdown, no explanation outside the JSON."*
- Always wrap Gemini calls in try/catch — if AI fails, the feature degrades gracefully (return empty suggestions, log warning)
- Never block a user action waiting for Gemini — always respond to the client first, trigger AI analysis asynchronously where possible

---

### 6.4 — AI Endpoints

```
GET  /api/ai/suggestions              (manager/admin — get current suggestions)
POST /api/ai/suggestions/generate     (manager/admin — trigger new analysis)
PATCH /api/ai/suggestions/:id/action  (manager/admin — mark as actioned)
POST /api/ai/search-assist            (all authenticated — natural language search)
GET  /api/ai/item-trend/:itemId       (manager/admin — consumption analysis)
```

**Rate limiting for AI endpoints:** Apply a stricter rate limit (10 requests per minute per user) on AI endpoints to avoid burning free tier quota. Store this separately from the main rate limiter.

---

### 6.5 — AI Suggestions Frontend

**6.5.0 — AI Suggestions Panel (Dashboard)**
A collapsible section on the dashboard titled "AI Recommendations". Shows up to 5 pending suggestions with: item name, current qty, suggested order qty, reasoning. Each has "Create Request" button (creates an `item_request` with type `reorder`) and "Dismiss" button.

**6.5.1 — Smart Search Bar**
On the Items page, the search bar has a toggle: "Standard Search" vs "AI-Assisted Search". In AI mode, the search query is sent to `/api/ai/search-assist` instead of the regular search endpoint. Results are ranked by Gemini's relevance score.

---

### 6.6 — Phase 6 Tests

**6.6.0 — Test: low-stock notification created on quantity drop below threshold**
Mock the email transporter (so no real emails sent in tests). Update item quantity below `min_quantity`. Assert notification row exists in DB for the relevant manager.

**6.6.1 — Test: Gemini response parsing**
Mock `geminiModel.generateContent` to return a fixed JSON string. Call `aiService.getReorderSuggestions`. Assert suggestions are parsed correctly and saved to `ai_suggestions`.

**6.6.2 — Test: AI failure degrades gracefully**
Mock Gemini to throw an error. Call `aiService.getReorderSuggestions`. Assert it catches the error, logs a warning, and returns an empty array (does not crash the server).

---

## PHASE 7 — Reports & Notifications
**Duration: Days 25–27**
**Goal:** PDF and Excel reports for all inventory data. Polished in-app notification system.

---

### 7.1 — Report Service

**7.1.0 — Report service (`server/src/services/report.service.ts`)**

All report functions accept a `filters` object and `format: 'pdf' | 'excel'` parameter. They return a `Buffer` to stream to the client.

**Report types:**
1. `generateStockReport(filters)` — all items with quantities, grouped by department. Highlights low-stock items in red.
2. `generateTransactionReport(filters)` — all transactions in date range, with item and user names.
3. `generateLowStockReport(departmentId?)` — only low-stock items with suggested order quantities.
4. `generateRequestsReport(filters)` — all requests with status and review info.
5. `generateDepartmentSummaryReport(departmentId)` — single-dept overview: total items, categories, low stock count, recent activity.

**7.1.1 — PDF generation (pdfkit)**
Create `server/src/utils/pdfBuilder.ts`. Helper functions:
- `addHeader(doc, title, subtitle?)` — adds university name, report title, generated date
- `addTable(doc, headers, rows, options?)` — draws a table with alternating row colors
- `addSummaryStats(doc, stats)` — adds a row of stat boxes at the top
- `addPageNumbers(doc)` — adds page N of M at the bottom

**7.1.2 — Excel generation (exceljs)**
Create `server/src/utils/excelBuilder.ts`. Helper functions:
- `createWorkbook(title)` — creates workbook with metadata
- `addDataSheet(workbook, sheetName, headers, rows)` — adds a styled sheet with frozen header row, column auto-width, filter enabled
- `styleHeaderRow(row)` — bold, background color, border
- `highlightCell(cell, color)` — for low-stock highlighting

---

### 7.2 — Report Endpoints

```
GET /api/reports/stock?format=pdf|excel&departmentId=...&categoryId=...
GET /api/reports/transactions?format=pdf|excel&from=...&to=...&departmentId=...
GET /api/reports/low-stock?format=pdf|excel&departmentId=...
GET /api/reports/requests?format=pdf|excel&status=...&from=...&to=...
GET /api/reports/department-summary/:departmentId?format=pdf|excel
```

All endpoints set correct Content-Type and Content-Disposition headers:
- PDF: `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="report.pdf"`
- Excel: `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, filename `.xlsx`

Access control: Admin sees all departments. Manager sees only their departments.

---

### 7.3 — Reports Frontend Page

**7.3.0 — Reports Page**
A page with 5 report cards, each with:
- Report name and description
- Filter inputs (date range, department, format toggle PDF/Excel)
- "Download Report" button

On click, the frontend makes a GET request with `responseType: 'blob'`, creates a temporary URL, and triggers browser download.

---

### 7.4 — Notifications Endpoints

```
GET    /api/notifications                  (own notifications, paginated)
GET    /api/notifications/unread-count     (returns { count: number })
PATCH  /api/notifications/:id/read         (mark one as read)
PATCH  /api/notifications/read-all         (mark all as read)
DELETE /api/notifications/:id              (delete one)
```

---

### 7.5 — Phase 7 Tests

**7.5.0 — Test: PDF report generates without error**
Call `reportService.generateStockReport({ format: 'pdf' })`. Assert returned Buffer is non-empty and starts with `%PDF` magic bytes.

**7.5.1 — Test: Excel report generates without error**
Call with `format: 'excel'`. Assert Buffer is non-empty. Load with exceljs and assert sheet count >= 1 and row count > 0.

**7.5.2 — Test: report filters work**
Seed items in two departments. Generate stock report filtered to dept A. Assert only dept A items appear in the report data.

**7.5.3 — Test: notifications mark-as-read**
Create notification. PATCH read. Assert `is_read = true`. Assert unread count decrements.

---

## PHASE 8 — Docker, Polish & Demo Preparation
**Duration: Days 28–30 (final week buffer)**
**Goal:** Fully Dockerized system, realistic seed data, end-to-end tests, demo script.

---

### 8.1 — Dockerfiles

**8.1.0 — Server Dockerfile (`server/Dockerfile`)**
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY tsconfig.json ./
RUN npm ci
COPY src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package.json ./
COPY migrations ./migrations
EXPOSE 5000
CMD ["node", "dist/index.js"]
```

**8.1.1 — Client Dockerfile (`client/Dockerfile`)**
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```
Create `client/nginx.conf` that serves the React SPA and proxies `/api` to the server container.

**8.1.2 — Final docker-compose.yml**
Update to include health checks, restart policies, and proper environment variable passing. Add a `migrations` service that runs once and exits (uses `depends_on` with condition `service_completed_successfully`).

---

### 8.2 — Comprehensive Seed Data

**8.2.0 — Seed script (`server/src/utils/seedDemo.ts`)**
Creates realistic demo data for FYP presentation:

Departments: Computer Science, Physics, Chemistry, Library, Sports, Administration, Electronics Engineering, Mathematics (8 departments)

Items per department (examples):
- CS: 45 laptops (Dell, HP, Lenovo), 20 desktop PCs, 10 projectors, 15 network switches, 50 ethernet cables, 5 servers, 30 keyboards, 30 mice
- Physics: lab oscilloscopes, voltmeters, function generators, optics kits
- Chemistry: (non-dangerous general lab items) pipettes, beakers, measuring cylinders, safety goggles, lab coats
- Library: 500+ books (just records, not actual books), 10 reading tablets, 20 chairs
- Sports: footballs, cricket bats, badminton sets, gym equipment

Users (pre-seeded with known passwords for demo):
- `admin@uni.edu` / `Admin@123` → super_admin
- `cs.manager@uni.edu` / `Manager@123` → manager (CS dept)
- `cs.staff@uni.edu` / `Staff@123` → staff_readwrite (CS dept)
- `viewer@uni.edu` / `Viewer@123` → staff_readonly (all depts)

Make sure ~10 items are low-stock in the seed to demonstrate alerts and AI suggestions.
Make sure ~5 pending requests exist.
Make sure recent transactions exist (last 14 days) so reports show meaningful data.

---

### 8.3 — End-to-End Tests

**8.3.0 — E2E test file (`server/tests/e2e/fullFlow.test.ts`)**
Uses Supertest against the running app. Tests the complete user journey:
1. Login as admin → get token
2. Create department
3. Create category in department
4. Create item in category
5. Adjust item quantity down below threshold
6. Assert low-stock notification created
7. Create reorder request
8. Login as manager → approve request → fulfill request
9. Assert item quantity increased
10. Generate stock report → assert 200 and PDF content-type
11. AI search → assert response (mock Gemini in test env)

---

### 8.4 — Final Linting & Type Checks

**8.4.0 — Run full lint pass**
`npm run lint` from root — zero errors required.

**8.4.1 — TypeScript strict check**
`npm run build` for server (tsc) — zero type errors.
`npm run build` for client (vite build) — zero type errors.

**8.4.2 — Test coverage report**
Run `vitest --coverage`. Server-side target: > 70% line coverage on models and services. Document actual coverage in `COVERAGE.md`.

---

### 8.5 — Demo Script

Create `DEMO_SCRIPT.md` in root. This is a step-by-step walkthrough for the FYP presentation panel:

1. **System overview** (show dashboard as admin)
2. **Role demo** (login as different users, show permission differences)
3. **Add a new item** (show form validation, item appears in list)
4. **Low stock alert** (reduce quantity below threshold, show email + in-app notification)
5. **AI suggestions** (show reorder suggestions, click "Create Request")
6. **Request workflow** (staff creates request → manager approves → fulfills)
7. **Smart search** (show AI-assisted search vs standard search)
8. **Reports** (generate PDF stock report, download it)
9. **Audit trail** (show audit log for the item edited)

---

## Quick Reference: API Endpoints Summary

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/auth/login | Public | Login | POST | /api/auth/refresh | Cookie | Refresh token | POST | /api/auth/logout | 
| Cookie | Logout | GET | /api/auth/me | Bearer | Current user | GET | /api/departments | Bearer | List departments | POST | 
| /api/departments | Admin | Create dept | GET | /api/departments/:id/stats | Bearer | Dept stats | GET | 
| /api/departments/:id/categories | Bearer | List categories | POST | /api/departments/:id/categories | Write+ | Create 
| category | GET | /api/buildings | Bearer | List buildings | GET | /api/buildings/:id/locations | Bearer | List locations | 
| POST | /api/buildings | Admin | Create building | GET | /api/items | Bearer | List items (filtered) | GET | /api/items/:id 
| | Bearer | Get item | POST | /api/items | Write+ | Create item | PUT | /api/items/:id | Write+ | Update item | DELETE | 
| /api/items/:id | Admin | Delete item | PATCH | /api/items/:id/quantity | Write+ | Adjust quantity | GET | 
| /api/items/:id/transactions | Read+ | Item history | GET | /api/items/low-stock | Manager+ | Low stock items | GET | 
| /api/items/search | Read+ | Search items | GET | /api/requests | Bearer | List requests | POST | /api/requests | Write+ | 
| Create request | PATCH | /api/requests/:id/review | Manager+ | Approve/reject | PATCH | /api/requests/:id/fulfill | 
| Manager+ | Fulfill request | GET | /api/users | Admin | List users | POST | /api/users | Admin | Create user | GET | 
| /api/users/:id/permissions | Admin | View permissions | POST | /api/users/:id/permissions | Admin | Grant permission | 
| DELETE | /api/users/:id/permissions/:deptId | Admin | Revoke permission | GET | /api/notifications | Bearer | Own 
| notifications | GET | /api/notifications/unread-count | Bearer | Unread count | PATCH | /api/notifications/:id/read | 
| Bearer | Mark read | GET | /api/ai/suggestions | Manager+ | AI suggestions | POST | /api/ai/suggestions/generate | Manager+ 
| | Trigger analysis | POST | /api/ai/search-assist | Bearer | Natural lang search | GET | /api/ai/item-trend/:id | Manager+ 
| | Consumption trend | GET | /api/reports/stock | Manager+ | Stock report | GET | /api/reports/transactions | Manager+ | 
| Transaction report | GET | /api/reports/low-stock | Manager+ | Low stock report | GET | /api/reports/requests | Manager+ | 
| Requests report | GET | /api/reports/department-summary/:id | Manager+ | Dept summary |

---

## Quick Reference: Database Tables Summary

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `roles` | Fixed role types | name |
| `users` | All user accounts | email, role_id, deleted_at |
| `refresh_tokens` | JWT refresh sessions | token_hash, expires_at, revoked_at |
| `departments` | University departments | name, code, head_user_id |
| `user_department_permissions` | Granular dept access | user_id, department_id, permission_type |
| `buildings` | Campus buildings | name, code |
| `locations` | Rooms in buildings | building_id, room_number |
| `categories` | Item categories per dept | department_id, name |
| `items` | All physical items | category_id, department_id, quantity, min_quantity |
| `item_transactions` | Quantity change ledger | item_id, quantity_change, quantity_before, quantity_after |
| `item_requests` | Reorder/transfer requests | item_id, status, requested_by, reviewed_by |
| `notifications` | In-app notifications | user_id, type, is_read |
| `audit_logs` | Immutable action log | entity_type, entity_id, action, old_values, new_values |
| `ai_suggestions` | Gemini suggestions | item_id, reasoning, is_actioned |

---

## Technology Decisions Log (For Agent Context)

| Decision | Choice | Why |
|----------|--------|-----|
| ORM vs raw SQL | Raw SQL (`pg`) | Full control, better for learning, easier to debug for FYP |
| Sessions vs JWT | JWT + httpOnly cookie for refresh | Industry standard, stateless server, secure |
| Background jobs | None | Polling is sufficient for FYP, avoids Redis/BullMQ complexity |
| WebSockets | Not used | 30-second polling for notifications is fine for demo |
| Image storage | URL string only | No file upload needed; items can have a URL from internet |
| ORM Migrations | Custom SQL runner | No Knex/Flyway dependency, easier to understand |
| State management | Zustand (client) | Simpler than Redux, sufficient for this app's complexity |
| Data fetching | TanStack Query | Caching, loading states, refetch intervals all built-in |
| AI model | Gemini 1.5 Flash | Free tier, fast, adequate for structured JSON tasks |
| Email | Nodemailer + Gmail | Free, no signup needed beyond Gmail app password |
| Reports | pdfkit + exceljs | Both free, no server-side browser needed |
| Testing | Vitest + Supertest | Fast, native ESM, works with TypeScript without config |

---

*Document version: 1.0 — Generated for FYP implementation. Update this doc whenever a schema change or architectural decision is made.*

