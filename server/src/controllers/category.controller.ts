import { Request, Response, NextFunction } from 'express';
import * as catModel from '../models/category.model';
import { AppError } from '../utils/AppError';
import { param as p } from '../utils/routeHelpers';
import { ApiResponse, Category } from '@inventory/shared';

export async function getByDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const categories = await catModel.findByDepartment(p(req.params.departmentId));
    const response: ApiResponse<Category[]> = { success: true, data: categories };
    res.json(response);
  } catch (err) { next(err); }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const category = await catModel.create(p(req.params.departmentId), req.body);
    const response: ApiResponse<Category> = { success: true, data: category, message: 'Category created' };
    res.status(201).json(response);
  } catch (err) { next(err); }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const category = await catModel.update(p(req.params.id), req.body);
    const response: ApiResponse<Category> = { success: true, data: category, message: 'Category updated' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const existing = await catModel.findById(id);
    if (!existing) return next(new AppError(404, 'Category not found'));
    await catModel.softDelete(id);
    const response: ApiResponse<null> = { success: true, message: 'Category deleted' };
    res.json(response);
  } catch (err) { next(err); }
}
