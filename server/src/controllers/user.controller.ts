import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import * as userModel from '../models/user.model';
import { AppError } from '../utils/AppError';
import { param as p } from '../utils/routeHelpers';
import { ApiResponse, User } from '@inventory/shared';

export async function getAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const usersData = await userModel.findAllUsers({});
    const response: ApiResponse<User[]> = { success: true, data: usersData.data };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await userModel.findById(p(req.params.id));
    if (!user) return next(new AppError(404, 'User not found'));
    const response: ApiResponse<User> = { success: true, data: user };
    res.json(response);
  } catch (err) { next(err); }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { username, email, password, fullName, roleName } = req.body;
    
    // Convert roleName to roleId
    const roleId = await userModel.findRoleByName(roleName);
    if (!roleId) return next(new AppError(400, 'Invalid role name'));

    const passwordHash = await bcrypt.hash(password, 10);
    
    const user = await userModel.createUser({
      username,
      email,
      passwordHash,
      fullName,
      roleId
    });

    const response: ApiResponse<User> = { success: true, data: user, message: 'User created' };
    res.status(201).json(response);
  } catch (err: any) {
    if (err.code === '23505') { // Postgres unique violation
      return next(new AppError(409, 'Username or email already exists'));
    }
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const { username, email, password, fullName, roleName, isActive } = req.body;

    const data: userModel.UpdateUserDto = { username, email, fullName, isActive };

    if (password) {
      data.passwordHash = await bcrypt.hash(password, 10);
    }
    
    if (roleName) {
      const roleId = await userModel.findRoleByName(roleName);
      if (!roleId) return next(new AppError(400, 'Invalid role name'));
      data.roleId = roleId;
    }

    const user = await userModel.update(id, data);
    const response: ApiResponse<User> = { success: true, data: user, message: 'User updated' };
    res.json(response);
  } catch (err: any) {
    if (err.code === '23505') {
      return next(new AppError(409, 'Username or email already exists'));
    }
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    await userModel.softDelete(id);
    const response: ApiResponse<null> = { success: true, message: 'User deleted' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function getPermissions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const permissions = await userModel.getPermissions(id);
    const response: ApiResponse<any[]> = { success: true, data: permissions };
    res.json(response);
  } catch (err) { next(err); }
}

export async function grantPermission(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const { departmentId, permissionType } = req.body;
    await userModel.grantPermission(id, departmentId, permissionType);
    const response: ApiResponse<null> = { success: true, message: 'Permission granted' };
    res.json(response);
  } catch (err) { next(err); }
}

export async function revokePermission(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = p(req.params.id);
    const deptId = p(req.params.deptId);
    await userModel.revokePermission(id, deptId);
    const response: ApiResponse<null> = { success: true, message: 'Permission revoked' };
    res.json(response);
  } catch (err) { next(err); }
}
