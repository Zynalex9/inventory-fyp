import { Request, Response, NextFunction } from 'express';
import * as locModel from '../models/location.model';
import { AppError } from '../utils/AppError';
import { param as p } from '../utils/routeHelpers';
import { ApiResponse, Location } from '@inventory/shared';

export async function getAllBuildings(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const buildings = await locModel.findAllBuildings();
    const response: ApiResponse<typeof buildings> = { success: true, data: buildings };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getLocationsByBuilding(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const locations = await locModel.findLocationsByBuilding(p(req.params.buildingId));
    const response: ApiResponse<Location[]> = { success: true, data: locations };
    res.json(response);
  } catch (err) { next(err); }
}

export async function createBuilding(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const building = await locModel.createBuilding(req.body);
    const response: ApiResponse<typeof building> = { success: true, data: building, message: 'Building created' };
    res.status(201).json(response);
  } catch (err) { next(err); }
}

export async function createLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const location = await locModel.createLocation(p(req.params.buildingId), req.body);
    const response: ApiResponse<Location> = { success: true, data: location, message: 'Location created' };
    res.status(201).json(response);
  } catch (err) { next(err); }
}

export async function updateLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const existing = await locModel.findLocationById(id);
    if (!existing) return next(new AppError(404, 'Location not found'));
    const location = await locModel.updateLocation(id, req.body);
    const response: ApiResponse<Location> = { success: true, data: location, message: 'Location updated' };
    res.json(response);
  } catch (err) { next(err); }
}
