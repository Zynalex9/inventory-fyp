import { Router } from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import * as deptController from '../controllers/department.controller';

const router = Router();

// All routes require authentication
router.use(authenticate);

// GET /api/departments
router.get('/', deptController.getAll);

// GET /api/departments/:id
router.get(
  '/:id',
  [param('id').isUUID().withMessage('Invalid department ID'), validate],
  deptController.getById
);

// GET /api/departments/:id/stats
router.get(
  '/:id/stats',
  [param('id').isUUID().withMessage('Invalid department ID'), validate],
  deptController.getStats
);

// POST /api/departments  (admin only)
router.post(
  '/',
  requireRole('admin', 'super_admin'),
  [
    body('name').isLength({ min: 2, max: 255 }).withMessage('Name must be 2–255 characters'),
    body('code')
      .isLength({ min: 2, max: 20 })
      .matches(/^[A-Za-z0-9]+$/)
      .withMessage('Code must be 2–20 alphanumeric characters'),
    body('description').optional().isString(),
    body('headUserId').optional().isUUID().withMessage('headUserId must be a valid UUID'),
    validate,
  ],
  deptController.create
);

// PUT /api/departments/:id  (admin only)
router.put(
  '/:id',
  requireRole('admin', 'super_admin'),
  [
    param('id').isUUID().withMessage('Invalid department ID'),
    body('name').optional().isLength({ min: 2, max: 255 }),
    body('code').optional().isLength({ min: 2, max: 20 }).matches(/^[A-Za-z0-9]+$/),
    body('description').optional().isString(),
    body('headUserId').optional({ nullable: true }).isUUID(),
    validate,
  ],
  deptController.update
);

// DELETE /api/departments/:id  (admin only)
router.delete(
  '/:id',
  requireRole('admin', 'super_admin'),
  [param('id').isUUID().withMessage('Invalid department ID'), validate],
  deptController.remove
);

export default router;
