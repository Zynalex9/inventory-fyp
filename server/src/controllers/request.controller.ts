import { Request, Response, NextFunction } from 'express';
import * as requestModel from '../models/request.model';
import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { param as p } from '../utils/routeHelpers';
import { ApiResponse, ItemRequest } from '@inventory/shared';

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

function isManagerOrAdmin(roleName: string): boolean {
  return isAdmin(roleName) || roleName === 'manager';
}

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));

    const admin = isAdmin(req.user.roleName);
    const userDeptIds = admin ? undefined : await getUserDeptIds(req.user.userId);
    
    // Non-managers can only see their own requests
    const requesterId = !isManagerOrAdmin(req.user.roleName) ? req.user.userId : req.query.requesterId as string | undefined;

    const filters: requestModel.RequestFilters = {
      departmentId: req.query.departmentId as string | undefined,
      status: req.query.status as import('@inventory/shared').RequestStatus | undefined,
      requesterId: requesterId,
    };

    const data = await requestModel.findAll(filters, admin, userDeptIds);
    
    const response: ApiResponse<ItemRequest[]> = {
      success: true,
      data: data,
    };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const request = await requestModel.findById(id);
    if (!request) return next(new AppError(404, 'Request not found'));
    
    // Authorization check
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    if (!isManagerOrAdmin(req.user.roleName) && request.requestedBy !== req.user.userId) {
       return next(new AppError(403, 'Forbidden'));
    }

    const response: ApiResponse<ItemRequest> = { success: true, data: request };
    res.json(response);
  } catch (err) { next(err); }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    const request = await requestModel.create(req.body, req.user.userId);
    const response: ApiResponse<ItemRequest> = { success: true, data: request, message: 'Request created' };
    res.status(201).json(response);
  } catch (err) { next(err); }
}

export async function review(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    const id = p(req.params.id);
    const { status, reviewNotes } = req.body;
    const request = await requestModel.review(id, status, reviewNotes, req.user.userId);
    const response: ApiResponse<ItemRequest> = { success: true, data: request, message: `Request ${status}` };
    res.json(response);
  } catch (err) { next(err); }
}

export async function fulfill(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) return next(new AppError(401, 'Not authenticated'));
    const id = p(req.params.id);
    const request = await requestModel.fulfill(id, req.user.userId);
    const response: ApiResponse<ItemRequest> = { success: true, data: request, message: 'Request fulfilled' };
    res.json(response);
  } catch (err) { next(err); }
}
