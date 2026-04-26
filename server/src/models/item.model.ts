import { PoolClient } from 'pg';
import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { Item, ItemTransaction, TransactionType, ItemCondition } from '@inventory/shared';

export interface CreateItemDto {
  name: string;
  description?: string;
  itemCode?: string;
  categoryId: string;
  departmentId: string;
  locationId?: string;
  quantity: number;
  minQuantity: number;
  unit: string;
  condition: ItemCondition;
  purchaseDate?: string;
  purchasePrice?: number;
  supplierName?: string;
  warrantyExpiresAt?: string;
  notes?: string;
  imageUrl?: string;
  isConsumable?: boolean;
}

export type UpdateItemDto = Partial<Omit<CreateItemDto, 'quantity'>>;

export interface ItemFilters {
  departmentId?: string;
  categoryId?: string;
  locationId?: string;
  condition?: ItemCondition;
  isLowStock?: boolean;
  isConsumable?: boolean;
  q?: string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'quantity' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface UserPermissions {
  isAdmin: boolean;
  departmentIds?: string[];
}

const ITEM_SELECT = `
  i.id,
  i.name,
  i.description,
  i.item_code AS "itemCode",
  i.category_id AS "categoryId",
  c.name AS "categoryName",
  i.department_id AS "departmentId",
  d.name AS "departmentName",
  i.location_id AS "locationId",
  CASE WHEN l.id IS NOT NULL THEN b.name || ' — ' || l.room_number ELSE NULL END AS "locationLabel",
  i.quantity,
  i.min_quantity AS "minQuantity",
  i.unit,
  i.condition,
  i.purchase_date AS "purchaseDate",
  i.purchase_price AS "purchasePrice",
  i.supplier_name AS "supplierName",
  i.warranty_expires_at AS "warrantyExpiresAt",
  i.notes,
  i.image_url AS "imageUrl",
  i.is_consumable AS "isConsumable",
  (i.quantity <= i.min_quantity) AS "isLowStock",
  i.created_by AS "createdBy",
  i.created_at AS "createdAt",
  i.updated_at AS "updatedAt"
`;

const ITEM_JOINS = `
  FROM items i
  JOIN categories c ON i.category_id = c.id
  JOIN departments d ON i.department_id = d.id
  LEFT JOIN locations l ON i.location_id = l.id
  LEFT JOIN buildings b ON l.building_id = b.id
`;

export async function findAll(
  filters: ItemFilters,
  userPerms: UserPermissions
): Promise<{ data: Item[]; total: number }> {
  const {
    departmentId, categoryId, locationId, condition,
    isLowStock, isConsumable, q,
    page = 1, limit = 20, sortBy = 'name', sortOrder = 'asc',
  } = filters;

  const safeLimit = Math.min(limit, 100);
  const offset = (page - 1) * safeLimit;

  const conditions: string[] = ['i.deleted_at IS NULL'];
  const params: unknown[] = [];

  // Department permission scoping for non-admins
  if (!userPerms.isAdmin && userPerms.departmentIds && userPerms.departmentIds.length > 0) {
    params.push(userPerms.departmentIds);
    conditions.push(`i.department_id = ANY($${params.length})`);
  }

  if (departmentId) { params.push(departmentId); conditions.push(`i.department_id = $${params.length}`); }
  if (categoryId) { params.push(categoryId); conditions.push(`i.category_id = $${params.length}`); }
  if (locationId) { params.push(locationId); conditions.push(`i.location_id = $${params.length}`); }
  if (condition) { params.push(condition); conditions.push(`i.condition = $${params.length}`); }
  if (isLowStock === true) conditions.push('i.quantity <= i.min_quantity');
  if (isConsumable !== undefined) { params.push(isConsumable); conditions.push(`i.is_consumable = $${params.length}`); }
  if (q) {
    params.push(q);
    conditions.push(
      `to_tsvector('english', i.name || ' ' || COALESCE(i.description, '')) @@ websearch_to_tsquery('english', $${params.length})`
    );
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const SORT_MAP: Record<string, string> = {
    name: 'i.name', quantity: 'i.quantity', createdAt: 'i.created_at', updatedAt: 'i.updated_at',
  };
  const orderClause = `ORDER BY ${SORT_MAP[sortBy] ?? 'i.name'} ${sortOrder === 'desc' ? 'DESC' : 'ASC'}`;

  const countResult = await pool.query(
    `SELECT COUNT(*) ${ITEM_JOINS} ${where}`,
    params
  );

  params.push(safeLimit, offset);
  const dataResult = await pool.query(
    `SELECT ${ITEM_SELECT} ${ITEM_JOINS} ${where} ${orderClause}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return { data: dataResult.rows, total: parseInt(countResult.rows[0].count) };
}

export async function findById(id: string): Promise<Item | null> {
  const result = await pool.query(
    `SELECT ${ITEM_SELECT} ${ITEM_JOINS}
     WHERE i.id = $1 AND i.deleted_at IS NULL`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function create(data: CreateItemDto, performedById: string): Promise<Item> {
  const client: PoolClient = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertResult = await client.query(
      `INSERT INTO items
         (name, description, item_code, category_id, department_id, location_id,
          quantity, min_quantity, unit, condition,
          purchase_date, purchase_price, supplier_name, warranty_expires_at,
          notes, image_url, is_consumable, created_by, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$18)
       RETURNING id`,
      [
        data.name, data.description ?? null, data.itemCode ?? null,
        data.categoryId, data.departmentId, data.locationId ?? null,
        data.quantity, data.minQuantity, data.unit, data.condition,
        data.purchaseDate ?? null, data.purchasePrice ?? null, data.supplierName ?? null,
        data.warrantyExpiresAt ?? null, data.notes ?? null, data.imageUrl ?? null,
        data.isConsumable ?? false, performedById,
      ]
    );
    const itemId: string = insertResult.rows[0].id;

    // Record initial transaction
    await client.query(
      `INSERT INTO item_transactions
         (item_id, transaction_type, quantity_change, quantity_before, quantity_after, performed_by, reason)
       VALUES ($1, 'add', $2, 0, $2, $3, 'Initial stock entry')`,
      [itemId, data.quantity, performedById]
    );

    // Audit log
    await client.query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, new_values, performed_by)
       VALUES ('item', $1, 'create', $2, $3)`,
      [itemId, JSON.stringify(data), performedById]
    );

    await client.query('COMMIT');

    const item = await findById(itemId);
    if (!item) throw new AppError(500, 'Failed to retrieve created item');
    return item;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function updateQuantity(
  itemId: string,
  newQuantity: number,
  performedById: string,
  reason: string,
  transactionType: TransactionType
): Promise<Item> {
  const client: PoolClient = await pool.connect();
  try {
    await client.query('BEGIN');

    // Lock the row
    const lockResult = await client.query(
      `SELECT quantity, min_quantity FROM items WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
      [itemId]
    );
    if (lockResult.rows.length === 0) throw new AppError(404, 'Item not found');

    const quantityBefore: number = lockResult.rows[0].quantity;
    const minQuantity: number = lockResult.rows[0].min_quantity;
    const quantityChange = newQuantity - quantityBefore;

    await client.query(
      `UPDATE items SET quantity = $1, updated_by = $2, updated_at = NOW() WHERE id = $3`,
      [newQuantity, performedById, itemId]
    );

    await client.query(
      `INSERT INTO item_transactions
         (item_id, transaction_type, quantity_change, quantity_before, quantity_after, performed_by, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [itemId, transactionType, quantityChange, quantityBefore, newQuantity, performedById, reason]
    );

    await client.query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, old_values, new_values, performed_by)
       VALUES ('item', $1, 'update', $2, $3, $4)`,
      [
        itemId,
        JSON.stringify({ quantity: quantityBefore }),
        JSON.stringify({ quantity: newQuantity }),
        performedById,
      ]
    );

    // Trigger low-stock notification if needed
    if (newQuantity <= minQuantity) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, message, related_item_id)
         SELECT u.id, 'low_stock',
           'Low Stock Alert',
           'Item quantity has fallen to or below the minimum threshold.',
           $1
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE r.name IN ('admin', 'super_admin', 'manager') AND u.deleted_at IS NULL`,
        [itemId]
      );
    }

    await client.query('COMMIT');

    const item = await findById(itemId);
    if (!item) throw new AppError(500, 'Failed to retrieve updated item');
    return item;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function update(
  id: string,
  data: UpdateItemDto,
  performedById: string
): Promise<Item> {
  const oldItem = await findById(id);
  if (!oldItem) throw new AppError(404, 'Item not found');

  const fieldMap: Record<string, string> = {
    name: 'name', description: 'description', itemCode: 'item_code',
    categoryId: 'category_id', departmentId: 'department_id', locationId: 'location_id',
    minQuantity: 'min_quantity', unit: 'unit', condition: 'condition',
    purchaseDate: 'purchase_date', purchasePrice: 'purchase_price',
    supplierName: 'supplier_name', warrantyExpiresAt: 'warranty_expires_at',
    notes: 'notes', imageUrl: 'image_url', isConsumable: 'is_consumable',
  };

  const fields: string[] = [];
  const params: unknown[] = [];

  for (const [key, col] of Object.entries(fieldMap)) {
    if ((data as Record<string, unknown>)[key] !== undefined) {
      params.push((data as Record<string, unknown>)[key]);
      fields.push(`${col} = $${params.length}`);
    }
  }

  if (fields.length === 0) throw new AppError(400, 'No fields to update');

  params.push(performedById, id);
  await pool.query(
    `UPDATE items SET ${fields.join(', ')}, updated_by = $${params.length - 1}, updated_at = NOW()
     WHERE id = $${params.length} AND deleted_at IS NULL`,
    params
  );

  await pool.query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, old_values, new_values, performed_by)
     VALUES ('item', $1, 'update', $2, $3, $4)`,
    [id, JSON.stringify(oldItem), JSON.stringify(data), performedById]
  );

  const item = await findById(id);
  if (!item) throw new AppError(404, 'Item not found');
  return item;
}

export async function softDelete(id: string, performedById: string): Promise<void> {
  await pool.query(
    `UPDATE items SET deleted_at = NOW(), updated_by = $1, updated_at = NOW()
     WHERE id = $2 AND deleted_at IS NULL`,
    [performedById, id]
  );
  await pool.query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, performed_by)
     VALUES ('item', $1, 'delete', $2)`,
    [id, performedById]
  );
}

export async function findTransactions(itemId: string): Promise<ItemTransaction[]> {
  const result = await pool.query(
    `SELECT
       t.id,
       t.item_id AS "itemId",
       i.name AS "itemName",
       t.transaction_type AS "transactionType",
       t.quantity_change AS "quantityChange",
       t.quantity_before AS "quantityBefore",
       t.quantity_after AS "quantityAfter",
       t.performed_by AS "performedBy",
       u.full_name AS "performedByName",
       t.reason,
       t.created_at AS "createdAt"
     FROM item_transactions t
     JOIN items i ON t.item_id = i.id
     LEFT JOIN users u ON t.performed_by = u.id
     WHERE t.item_id = $1
     ORDER BY t.created_at DESC`,
    [itemId]
  );
  return result.rows;
}

export async function findLowStock(departmentId?: string): Promise<Item[]> {
  const conditions = ['i.quantity <= i.min_quantity', 'i.deleted_at IS NULL'];
  const params: unknown[] = [];
  if (departmentId) { params.push(departmentId); conditions.push(`i.department_id = $${params.length}`); }

  const result = await pool.query(
    `SELECT ${ITEM_SELECT} ${ITEM_JOINS} WHERE ${conditions.join(' AND ')} ORDER BY i.quantity ASC`,
    params
  );
  return result.rows;
}

export async function searchFullText(q: string, filters: Omit<ItemFilters, 'q'>): Promise<{ data: Item[]; total: number }> {
  return findAll({ ...filters, q }, { isAdmin: true });
}
