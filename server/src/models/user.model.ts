import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { User } from '@inventory/shared';

export interface DbUser extends User {
  passwordHash: string;
}

export interface CreateUserDto {
  username: string;
  email: string;
  passwordHash: string;
  fullName: string;
  roleId: string;
}

export interface UpdateUserDto {
  username?: string;
  email?: string;
  passwordHash?: string;
  fullName?: string;
  roleId?: string;
  isActive?: boolean;
}

const USER_SELECT = `
  u.id,
  u.username,
  u.email,
  u.full_name AS "fullName",
  u.role_id AS "roleId",
  r.name AS "roleName",
  u.is_active AS "isActive",
  u.last_login_at AS "lastLoginAt",
  u.created_at AS "createdAt",
  u.updated_at AS "updatedAt"
`;

const USER_SELECT_WITH_HASH = `
  ${USER_SELECT},
  u.password_hash AS "passwordHash"
`;

export async function findByEmail(email: string): Promise<DbUser | null> {
  const result = await pool.query(
    `SELECT ${USER_SELECT_WITH_HASH}
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE u.email = $1 AND u.deleted_at IS NULL`,
    [email]
  );
  return result.rows[0] ?? null;
}

export async function findById(id: string): Promise<User | null> {
  const result = await pool.query(
    `SELECT ${USER_SELECT}
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE u.id = $1 AND u.deleted_at IS NULL`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function createUser(data: CreateUserDto): Promise<User> {
  const result = await pool.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [data.username, data.email, data.passwordHash, data.fullName, data.roleId]
  );
  const user = await findById(result.rows[0].id);
  if (!user) throw new AppError(500, 'Failed to retrieve created user');
  return user;
}

export async function updateLastLogin(userId: string): Promise<void> {
  await pool.query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [userId]);
}

export interface FindAllUsersFilters {
  page?: number;
  limit?: number;
  roleId?: string;
  isActive?: boolean;
  search?: string;
}

export async function findAllUsers(
  filters: FindAllUsersFilters
): Promise<{ data: User[]; total: number }> {
  const { page = 1, limit = 20, roleId, isActive, search } = filters;
  const offset = (page - 1) * limit;

  const conditions: string[] = ['u.deleted_at IS NULL'];
  const params: unknown[] = [];

  if (roleId) {
    params.push(roleId);
    conditions.push(`u.role_id = $${params.length}`);
  }
  if (isActive !== undefined) {
    params.push(isActive);
    conditions.push(`u.is_active = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(u.username ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.full_name ILIKE $${params.length})`
    );
  }

  const where = conditions.join(' AND ');

  const countResult = await pool.query(
    `SELECT COUNT(*) FROM users u WHERE ${where}`,
    params
  );

  params.push(limit, offset);
  const dataResult = await pool.query(
    `SELECT ${USER_SELECT}
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE ${where}
     ORDER BY u.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return {
    data: dataResult.rows,
    total: parseInt(countResult.rows[0].count),
  };
}

export async function findRoleByName(name: string): Promise<string | null> {
  const result = await pool.query(
    `SELECT id FROM roles WHERE name = $1`,
    [name]
  );
  return result.rows[0]?.id ?? null;
}

export async function update(id: string, data: UpdateUserDto): Promise<User> {
  const fields: string[] = [];
  const params: unknown[] = [];

  const fieldMap: Record<string, string> = {
    username: 'username',
    email: 'email',
    passwordHash: 'password_hash',
    fullName: 'full_name',
    roleId: 'role_id',
    isActive: 'is_active',
  };

  for (const [key, col] of Object.entries(fieldMap)) {
    if ((data as Record<string, unknown>)[key] !== undefined) {
      params.push((data as Record<string, unknown>)[key]);
      fields.push(`${col} = $${params.length}`);
    }
  }

  if (fields.length === 0) throw new AppError(400, 'No fields to update');

  params.push(id);
  const result = await pool.query(
    `UPDATE users SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${params.length} AND deleted_at IS NULL
     RETURNING id`,
    params
  );

  if (result.rows.length === 0) {
    throw new AppError(404, 'User not found');
  }

  const user = await findById(id);
  if (!user) throw new AppError(500, 'Failed to retrieve updated user');
  return user;
}

export async function softDelete(id: string): Promise<void> {
  const result = await pool.query(
    `UPDATE users SET deleted_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND deleted_at IS NULL`,
    [id]
  );
  if (result.rowCount === 0) {
    throw new AppError(404, 'User not found');
  }
}

export async function getPermissions(id: string): Promise<any[]> {
  const result = await pool.query(
    `SELECT p.department_id AS "departmentId", d.name AS "departmentName", p.permission_type AS "permissionType"
     FROM user_department_permissions p
     JOIN departments d ON p.department_id = d.id
     WHERE p.user_id = $1`,
    [id]
  );
  return result.rows;
}

export async function grantPermission(userId: string, departmentId: string, permissionType: string): Promise<void> {
  await pool.query(
    `INSERT INTO user_department_permissions (user_id, department_id, permission_type)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, department_id) DO UPDATE SET permission_type = $3`,
    [userId, departmentId, permissionType]
  );
}

export async function revokePermission(userId: string, departmentId: string): Promise<void> {
  await pool.query(
    `DELETE FROM user_department_permissions WHERE user_id = $1 AND department_id = $2`,
    [userId, departmentId]
  );
}
