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
  'admin',
  'admin@aust.com',
  '$2b$12$1J3sLE8Vl1Mk9W7kxl.7deC7xe.m7Si3IrBC2dKFjHExF6wLHk2ui',
  'System Administrator',
  id
FROM roles WHERE name = 'super_admin';
