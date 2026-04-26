import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { Department } from '@inventory/shared';

export interface DepartmentStats {
  totalItems: number;
  lowStockItems: number;
}

export interface CreateDepartmentDto {
  name: string;
  code: string;
  description?: string;
  headUserId?: string;
}

export interface UpdateDepartmentDto {
  name?: string;
  code?: string;
  description?: string;
  headUserId?: string | null;
}

const DEPT_SELECT = `
  d.id,
  d.name,
  d.code,
  d.description,
  d.head_user_id AS "headUserId",
  u.full_name AS "headUserName",
  d.created_at AS "createdAt",
  d.updated_at AS "updatedAt"
`;

export async function findAll(includeDeleted = false): Promise<Department[]> {
  const where = includeDeleted ? '' : 'WHERE d.deleted_at IS NULL';
  const result = await pool.query(
    `SELECT ${DEPT_SELECT}
     FROM departments d
     LEFT JOIN users u ON d.head_user_id = u.id
     ${where}
     ORDER BY d.name ASC`
  );
  return result.rows;
}

export async function findById(id: string): Promise<Department | null> {
  const result = await pool.query(
    `SELECT ${DEPT_SELECT}
     FROM departments d
     LEFT JOIN users u ON d.head_user_id = u.id
     WHERE d.id = $1 AND d.deleted_at IS NULL`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function create(data: CreateDepartmentDto): Promise<Department> {
  const result = await pool.query(
    `INSERT INTO departments (name, code, description, head_user_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [data.name, data.code.toUpperCase(), data.description ?? null, data.headUserId ?? null]
  );
  const dept = await findById(result.rows[0].id);
  if (!dept) throw new AppError(500, 'Failed to retrieve created department');
  return dept;
}

export async function update(id: string, data: UpdateDepartmentDto): Promise<Department> {
  const fields: string[] = [];
  const params: unknown[] = [];

  if (data.name !== undefined) { params.push(data.name); fields.push(`name = $${params.length}`); }
  if (data.code !== undefined) { params.push(data.code.toUpperCase()); fields.push(`code = $${params.length}`); }
  if (data.description !== undefined) { params.push(data.description); fields.push(`description = $${params.length}`); }
  if (data.headUserId !== undefined) { params.push(data.headUserId); fields.push(`head_user_id = $${params.length}`); }

  if (fields.length === 0) throw new AppError(400, 'No fields to update');

  params.push(id);
  await pool.query(
    `UPDATE departments SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${params.length} AND deleted_at IS NULL`,
    params
  );
  const dept = await findById(id);
  if (!dept) throw new AppError(404, 'Department not found');
  return dept;
}

export async function softDelete(id: string): Promise<void> {
  await pool.query(
    `UPDATE departments SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`,
    [id]
  );
}

export async function getDepartmentStats(id: string): Promise<DepartmentStats> {
  const result = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE deleted_at IS NULL) AS "totalItems",
       COUNT(*) FILTER (WHERE quantity <= min_quantity AND deleted_at IS NULL) AS "lowStockItems"
     FROM items
     WHERE department_id = $1`,
    [id]
  );
  return {
    totalItems: parseInt(result.rows[0].totalItems ?? '0'),
    lowStockItems: parseInt(result.rows[0].lowStockItems ?? '0'),
  };
}
