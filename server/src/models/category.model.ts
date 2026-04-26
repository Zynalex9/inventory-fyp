import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { Category } from '@inventory/shared';

export interface CreateCategoryDto {
  name: string;
  description?: string;
}

export interface UpdateCategoryDto {
  name?: string;
  description?: string;
}

const CAT_SELECT = `
  c.id,
  c.department_id AS "departmentId",
  d.name AS "departmentName",
  c.name,
  c.description,
  c.created_at AS "createdAt",
  COUNT(i.id) FILTER (WHERE i.deleted_at IS NULL) AS "itemCount"
`;

export async function findByDepartment(departmentId: string): Promise<Category[]> {
  const result = await pool.query(
    `SELECT ${CAT_SELECT}
     FROM categories c
     JOIN departments d ON c.department_id = d.id
     LEFT JOIN items i ON i.category_id = c.id
     WHERE c.department_id = $1 AND c.deleted_at IS NULL
     GROUP BY c.id, d.name
     ORDER BY c.name ASC`,
    [departmentId]
  );
  return result.rows;
}

export async function findById(id: string): Promise<Category | null> {
  const result = await pool.query(
    `SELECT ${CAT_SELECT}
     FROM categories c
     JOIN departments d ON c.department_id = d.id
     LEFT JOIN items i ON i.category_id = c.id
     WHERE c.id = $1 AND c.deleted_at IS NULL
     GROUP BY c.id, d.name`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function create(departmentId: string, data: CreateCategoryDto): Promise<Category> {
  const result = await pool.query(
    `INSERT INTO categories (department_id, name, description)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [departmentId, data.name, data.description ?? null]
  );
  const cat = await findById(result.rows[0].id);
  if (!cat) throw new AppError(500, 'Failed to retrieve created category');
  return cat;
}

export async function update(id: string, data: UpdateCategoryDto): Promise<Category> {
  const fields: string[] = [];
  const params: unknown[] = [];

  if (data.name !== undefined) { params.push(data.name); fields.push(`name = $${params.length}`); }
  if (data.description !== undefined) { params.push(data.description); fields.push(`description = $${params.length}`); }

  if (fields.length === 0) throw new AppError(400, 'No fields to update');

  params.push(id);
  await pool.query(
    `UPDATE categories SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${params.length} AND deleted_at IS NULL`,
    params
  );
  const cat = await findById(id);
  if (!cat) throw new AppError(404, 'Category not found');
  return cat;
}

export async function softDelete(id: string): Promise<void> {
  // Check no active items exist in this category
  const check = await pool.query(
    `SELECT COUNT(*) FROM items WHERE category_id = $1 AND deleted_at IS NULL`,
    [id]
  );
  if (parseInt(check.rows[0].count) > 0) {
    throw new AppError(409, 'Cannot delete category with active items. Remove or reassign items first.');
  }
  await pool.query(
    `UPDATE categories SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`,
    [id]
  );
}
