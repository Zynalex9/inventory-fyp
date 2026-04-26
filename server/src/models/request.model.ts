import { PoolClient } from 'pg';
import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { ItemRequest, RequestType, RequestPriority, RequestStatus } from '@inventory/shared';
import { logAudit } from '../utils/auditLogger';
import * as itemModel from './item.model';

export interface CreateRequestDto {
  itemId: string;
  requestType: RequestType;
  requestedQuantity: number;
  fromDepartmentId?: string;
  toDepartmentId?: string;
  priority?: RequestPriority;
  notes?: string;
}

export interface RequestFilters {
  departmentId?: string;
  status?: RequestStatus;
  requesterId?: string;
}

export async function findAll(filters: RequestFilters, isAdmin: boolean, userDeptIds?: string[]): Promise<ItemRequest[]> {
  const conditions: string[] = ['1=1'];
  const params: unknown[] = [];

  if (!isAdmin && userDeptIds && userDeptIds.length > 0) {
    params.push(userDeptIds);
    conditions.push(`(r.from_department_id = ANY($${params.length}) OR r.to_department_id = ANY($${params.length}))`);
  }

  if (filters.departmentId) {
    params.push(filters.departmentId);
    conditions.push(`(r.from_department_id = $${params.length} OR r.to_department_id = $${params.length})`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`r.status = $${params.length}`);
  }
  if (filters.requesterId) {
    params.push(filters.requesterId);
    conditions.push(`r.requested_by = $${params.length}`);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const result = await pool.query(
    `SELECT
       r.id,
       r.item_id AS "itemId",
       i.name AS "itemName",
       r.request_type AS "requestType",
       r.requested_quantity AS "requestedQuantity",
       r.from_department_id AS "fromDepartmentId",
       r.to_department_id AS "toDepartmentId",
       r.status,
       r.priority,
       r.notes,
       r.requested_by AS "requestedBy",
       u1.full_name AS "requestedByName",
       r.reviewed_by AS "reviewedBy",
       r.reviewed_at AS "reviewedAt",
       r.review_notes AS "reviewNotes",
       r.created_at AS "createdAt"
     FROM item_requests r
     JOIN items i ON r.item_id = i.id
     LEFT JOIN users u1 ON r.requested_by = u1.id
     ${where}
     ORDER BY r.created_at DESC`,
    params
  );
  return result.rows;
}

export async function findById(id: string): Promise<ItemRequest | null> {
  const result = await pool.query(
    `SELECT
       r.id,
       r.item_id AS "itemId",
       i.name AS "itemName",
       r.request_type AS "requestType",
       r.requested_quantity AS "requestedQuantity",
       r.from_department_id AS "fromDepartmentId",
       r.to_department_id AS "toDepartmentId",
       r.status,
       r.priority,
       r.notes,
       r.requested_by AS "requestedBy",
       u1.full_name AS "requestedByName",
       r.reviewed_by AS "reviewedBy",
       r.reviewed_at AS "reviewedAt",
       r.review_notes AS "reviewNotes",
       r.created_at AS "createdAt"
     FROM item_requests r
     JOIN items i ON r.item_id = i.id
     LEFT JOIN users u1 ON r.requested_by = u1.id
     WHERE r.id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function create(data: CreateRequestDto, requesterId: string): Promise<ItemRequest> {
  const result = await pool.query(
    `INSERT INTO item_requests
       (item_id, request_type, requested_quantity, from_department_id, to_department_id, priority, notes, requested_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      data.itemId,
      data.requestType,
      data.requestedQuantity,
      data.fromDepartmentId ?? null,
      data.toDepartmentId ?? null,
      data.priority ?? 'normal',
      data.notes ?? null,
      requesterId
    ]
  );
  const reqId: string = result.rows[0].id;
  const request = await findById(reqId);
  if (!request) throw new AppError(500, 'Failed to retrieve created request');
  return request;
}

export async function review(id: string, status: 'approved' | 'rejected', reviewNotes: string | undefined, reviewerId: string): Promise<ItemRequest> {
  const client: PoolClient = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE item_requests 
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(), review_notes = $3, updated_at = NOW()
       WHERE id = $4 AND status = 'pending'
       RETURNING *`,
      [status, reviewerId, reviewNotes ?? null, id]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Request not found or not in pending state');
    }

    // Add notification to requester
    await client.query(
      `INSERT INTO notifications (user_id, type, title, message, related_request_id)
       VALUES ($1, 'request_reviewed', 'Request ' || $2, 'Your request for item ' || $3 || ' has been ' || $2, $4)`,
      [result.rows[0].requested_by, status, result.rows[0].item_id, id]
    );

    await client.query('COMMIT');

    const request = await findById(id);
    if (!request) throw new AppError(500, 'Failed to retrieve updated request');
    return request;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function fulfill(id: string, fulfillerId: string): Promise<ItemRequest> {
  const client: PoolClient = await pool.connect();
  try {
    await client.query('BEGIN');

    const lockResult = await client.query(
      `SELECT * FROM item_requests WHERE id = $1 AND status = 'approved' FOR UPDATE`,
      [id]
    );

    if (lockResult.rows.length === 0) {
      throw new AppError(404, 'Request not found or not in approved state');
    }

    const reqData = lockResult.rows[0];

    // Get item data
    const itemLockResult = await client.query(
      `SELECT quantity, min_quantity FROM items WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
      [reqData.item_id]
    );

    if (itemLockResult.rows.length === 0) throw new AppError(404, 'Item not found');

    const quantityBefore = itemLockResult.rows[0].quantity;
    const minQuantity = itemLockResult.rows[0].min_quantity;
    
    let newQuantity = quantityBefore;
    let transactionType = 'adjust';
    
    if (reqData.request_type === 'reorder') {
        newQuantity += reqData.requested_quantity;
        transactionType = 'add';
    } else if (reqData.request_type === 'dispose') {
        newQuantity -= reqData.requested_quantity;
        if (newQuantity < 0) throw new AppError(400, 'Insufficient quantity for disposal');
        transactionType = 'dispose';
    } else if (reqData.request_type === 'transfer') {
        // Simple transfer logic for now (assuming location and department changes are handled separately if needed, 
        // or just marking as transferred without reducing quantity if it's within the same system)
        // If transfer implies leaving the inventory entirely, reduce it. Assuming it just changes dept:
        await client.query(
          `UPDATE items SET department_id = $1 WHERE id = $2`,
          [reqData.to_department_id, reqData.item_id]
        );
        transactionType = 'transfer';
        // newQuantity remains same
    }

    if (newQuantity !== quantityBefore) {
        await client.query(
          `UPDATE items SET quantity = $1, updated_by = $2, updated_at = NOW() WHERE id = $3`,
          [newQuantity, fulfillerId, reqData.item_id]
        );
        
        await client.query(
          `INSERT INTO item_transactions
             (item_id, transaction_type, quantity_change, quantity_before, quantity_after, performed_by, reason)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [reqData.item_id, transactionType, newQuantity - quantityBefore, quantityBefore, newQuantity, fulfillerId, `Fulfilled request ${id}`]
        );
        
        await logAudit({
          client,
          entityType: 'item',
          entityId: reqData.item_id,
          action: 'update',
          oldValues: { quantity: quantityBefore },
          newValues: { quantity: newQuantity },
          performedBy: fulfillerId
        });

        if (newQuantity <= minQuantity) {
            await client.query(
              `INSERT INTO notifications (user_id, type, title, message, related_item_id)
               SELECT u.id, 'low_stock', 'Low Stock Alert', 'Item quantity has fallen to or below the minimum threshold.', $1
               FROM users u JOIN roles r ON u.role_id = r.id
               WHERE r.name IN ('admin', 'super_admin', 'manager') AND u.deleted_at IS NULL`,
              [reqData.item_id]
            );
        }
    }

    await client.query(
      `UPDATE item_requests SET status = 'fulfilled', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    // Add notification to requester
    await client.query(
        `INSERT INTO notifications (user_id, type, title, message, related_request_id)
         VALUES ($1, 'request_fulfilled', 'Request Fulfilled', 'Your request for item ' || $2 || ' has been fulfilled', $3)`,
        [reqData.requested_by, reqData.item_id, id]
    );

    await client.query('COMMIT');

    const request = await findById(id);
    if (!request) throw new AppError(500, 'Failed to retrieve updated request');
    return request;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
