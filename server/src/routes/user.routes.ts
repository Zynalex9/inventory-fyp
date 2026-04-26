import { Router } from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import * as userController from '../controllers/user.controller';

const router = Router();

router.use(authenticate);

// Password complexity regex: min 8, 1 lower, 1 upper, 1 num, 1 special
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

// GET /api/users
router.get('/', requireRole('admin', 'super_admin'), userController.getAll);

// GET /api/users/:id
router.get(
  '/:id',
  requireRole('admin', 'super_admin'),
  [param('id').isUUID().withMessage('Invalid user ID'), validate],
  userController.getById
);

// POST /api/users
router.post(
  '/',
  requireRole('admin', 'super_admin'),
  [
    body('username').isLength({ min: 3, max: 100 }),
    body('email').isEmail(),
    body('password').matches(passwordRegex).withMessage('Password must be at least 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character'),
    body('fullName').isLength({ min: 2, max: 255 }),
    body('roleName').isIn(['super_admin', 'admin', 'manager', 'staff_readwrite', 'staff_readonly']),
    validate,
  ],
  userController.create
);

// PUT /api/users/:id
router.put(
  '/:id',
  requireRole('admin', 'super_admin'),
  [
    param('id').isUUID().withMessage('Invalid user ID'),
    body('username').optional().isLength({ min: 3, max: 100 }),
    body('email').optional().isEmail(),
    body('password').optional().matches(passwordRegex).withMessage('Password must be at least 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character'),
    body('fullName').optional().isLength({ min: 2, max: 255 }),
    body('roleName').optional().isIn(['super_admin', 'admin', 'manager', 'staff_readwrite', 'staff_readonly']),
    body('isActive').optional().isBoolean(),
    validate,
  ],
  userController.update
);

// DELETE /api/users/:id
router.delete(
  '/:id',
  requireRole('admin', 'super_admin'),
  [param('id').isUUID().withMessage('Invalid user ID'), validate],
  userController.remove
);

// GET /api/users/:id/permissions
router.get(
  '/:id/permissions',
  requireRole('admin', 'super_admin', 'manager'),
  [param('id').isUUID().withMessage('Invalid user ID'), validate],
  userController.getPermissions
);

// POST /api/users/:id/permissions
router.post(
  '/:id/permissions',
  requireRole('admin', 'super_admin', 'manager'),
  [
    param('id').isUUID().withMessage('Invalid user ID'),
    body('departmentId').isUUID().withMessage('Invalid department ID'),
    body('permissionType').isIn(['read', 'write', 'manage']).withMessage('Invalid permission type'),
    validate,
  ],
  userController.grantPermission
);

// DELETE /api/users/:id/permissions/:deptId
router.delete(
  '/:id/permissions/:deptId',
  requireRole('admin', 'super_admin', 'manager'),
  [
    param('id').isUUID().withMessage('Invalid user ID'),
    param('deptId').isUUID().withMessage('Invalid department ID'),
    validate,
  ],
  userController.revokePermission
);

export default router;
