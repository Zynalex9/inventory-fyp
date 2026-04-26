import { Request, Response, NextFunction } from 'express';
import * as itemModel from '../models/item.model';
import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { param as p } from '../utils/routeHelpers';
import { ApiResponse, Item, ItemTransaction, PaginatedResponse, TransactionType } from '@inventory/shared';

async function getUserDeptIds(userId: string): Promise<string[]> {
  const result = await pool.query(
    `SELECT department_id FROM user_department_permissions WHERE user_id = $1`,
    [userId]
  );
  return result.rows.map((r: { department_id: string }) => r.department_id);
}

function isAdmin(roleName: string): boolean {
  return roleName === 'admin' || roleName === 'super_admin';
}

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));

    const admin = isAdmin(req.user.roleName);
    const departmentIds = admin ? undefined : await getUserDeptIds(req.user.userId);

    const filters: itemModel.ItemFilters = {
      departmentId: req.query.departmentId as string | undefined,
      categoryId: req.query.categoryId as string | undefined,
      locationId: req.query.locationId as string | undefined,
      condition: req.query.condition as itemModel.ItemFilters['condition'],
      isLowStock: req.query.isLowStock === 'true',
      isConsumable: req.query.isConsumable !== undefined ? req.query.isConsumable === 'true' : undefined,
      q: req.query.q as string | undefined,
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      sortBy: (req.query.sortBy as itemModel.ItemFilters['sortBy']) ?? 'name',
      sortOrder: (req.query.sortOrder as 'asc' | 'desc') ?? 'asc',
    };

    const { data, total } = await itemModel.findAll(filters, { isAdmin: admin, departmentIds });
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;

    const response: ApiResponse<PaginatedResponse<Item>> = {
      success: true,
      data: { data, total, page, limit, totalPages: Math.ceil(total / limit) },
    };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const item = await itemModel.findById(p(req.params.id));
    if (!item) return next(new AppError(404, 'Item not found'));
    const response: ApiResponse<Item> = { success: true, data: item };
    res.json(response);
  } catch (err) { next(err); }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    const item = await itemModel.create(req.body, req.user.userId);
    const response: ApiResponse<Item> = { success: true, data: item, message: 'Item created' };
    res.status(201).json(response);
  } catch (err) { next(err); }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    const item = await itemModel.update(p(req.params.id), req.body, req.user.userId);
    const response: ApiResponse<Item> = { success: true, data: item, message: 'Item updated' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    const id = p(req.params.id);
    const existing = await itemModel.findById(id);
    if (!existing) return next(new AppError(404, 'Item not found'));
    await itemModel.softDelete(id, req.user.userId);
    const response: ApiResponse<null> = { success: true, message: 'Item deleted' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function updateQuantity(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    const { quantity, reason, transactionType = 'adjust' } = req.body as {
      quantity: number; reason: string; transactionType?: string;
    };
    const item = await itemModel.updateQuantity(
      p(req.params.id), quantity, req.user.userId, reason, transactionType as TransactionType
    );
    const response: ApiResponse<Item> = { success: true, data: item, message: 'Quantity updated' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getTransactions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const existing = await itemModel.findById(id);
    if (!existing) return next(new AppError(404, 'Item not found'));
    const transactions = await itemModel.findTransactions(id);
    const response: ApiResponse<ItemTransaction[]> = { success: true, data: transactions };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getLowStock(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await itemModel.findLowStock(req.query.departmentId as string | undefined);
    const response: ApiResponse<Item[]> = { success: true, data: items };
    res.json(response);
  } catch (err) { next(err); }
}

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = req.query.q as string;
    if (!q?.trim()) return next(new AppError(400, 'Search query is required'));
    const { data, total } = await itemModel.searchFullText(q, {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    });
    const response: ApiResponse<{ data: Item[]; total: number }> = { success: true, data: { data, total } };
    res.json(response);
  } catch (err) { next(err); }
}
