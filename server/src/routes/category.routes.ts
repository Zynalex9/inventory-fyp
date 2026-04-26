import { Router } from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole, requireDepartmentPermission } from '../middleware/rbac';
import * as catController from '../controllers/category.controller';

const router = Router({ mergeParams: true });

// All routes require authentication
router.use(authenticate);

// GET /api/departments/:departmentId/categories
router.get('/', catController.getByDepartment);

// POST /api/departments/:departmentId/categories
router.post(
  '/',
  requireDepartmentPermission('write'),
  [
    body('name').isLength({ min: 2, max: 255 }).withMessage('Name must be 2–255 characters'),
    body('description').optional().isString(),
    validate,
  ],
  catController.create
);

export default router;
