import { Request, Response, NextFunction } from 'express';
import * as deptModel from '../models/department.model';
import { AppError } from '../utils/AppError';
import { param as p } from '../utils/routeHelpers';
import { ApiResponse, Department } from '@inventory/shared';

export async function getAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const departments = await deptModel.findAll();
    const response: ApiResponse<Department[]> = { success: true, data: departments };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dept = await deptModel.findById(p(req.params.id));
    if (!dept) return next(new AppError(404, 'Department not found'));
    const response: ApiResponse<Department> = { success: true, data: dept };
    res.json(response);
  } catch (err) { next(err); }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dept = await deptModel.create(req.body);
    const response: ApiResponse<Department> = { success: true, data: dept, message: 'Department created' };
    res.status(201).json(response);
  } catch (err) { next(err); }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dept = await deptModel.update(p(req.params.id), req.body);
    const response: ApiResponse<Department> = { success: true, data: dept, message: 'Department updated' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const existing = await deptModel.findById(id);
    if (!existing) return next(new AppError(404, 'Department not found'));
    await deptModel.softDelete(id);
    const response: ApiResponse<null> = { success: true, message: 'Department deleted' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const dept = await deptModel.findById(id);
    if (!dept) return next(new AppError(404, 'Department not found'));
    const stats = await deptModel.getDepartmentStats(id);
    const response: ApiResponse<typeof stats> = { success: true, data: stats };
    res.json(response);
  } catch (err) { next(err); }
}
