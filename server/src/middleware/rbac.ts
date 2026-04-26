import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';
import { pool } from '../config/db';
import { RoleName, PermissionType } from '@inventory/shared';

const ADMIN_ROLES: RoleName[] = ['super_admin', 'admin'];

export function requireRole(...roles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, 'Not authenticated'));
    }
    if (!roles.includes(req.user.roleName)) {
      return next(new AppError(403, 'Insufficient role permissions'));
    }
    next();
  };
}

export function requireDepartmentPermission(permissionType: PermissionType) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      return next(new AppError(401, 'Not authenticated'));
    }

    // Admins bypass department-level checks
    if (ADMIN_ROLES.includes(req.user.roleName)) {
      return next();
    }

    const departmentId = req.params.departmentId ?? req.body.departmentId;
    if (!departmentId) {
      return next(new AppError(400, 'Department ID is required'));
    }

    try {
      const result = await pool.query(
        `SELECT permission_type FROM user_department_permissions
         WHERE user_id = $1 AND department_id = $2`,
        [req.user.userId, departmentId]
      );

      if (result.rows.length === 0) {
        return next(new AppError(403, 'No permission for this department'));
      }

      const userPermission: PermissionType = result.rows[0].permission_type;

      // Permission hierarchy: manage > write > read
      const hierarchy: Record<PermissionType, number> = { read: 1, write: 2, manage: 3 };
      if (hierarchy[userPermission] < hierarchy[permissionType]) {
        return next(
          new AppError(403, `Requires '${permissionType}' permission for this department`)
        );
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
