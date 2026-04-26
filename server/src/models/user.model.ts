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
