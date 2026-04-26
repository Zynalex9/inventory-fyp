import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import * as requestController from '../controllers/request.controller';

const router = Router();

router.use(authenticate);

// GET /api/requests
router.get('/', requestController.getAll);

// GET /api/requests/:id
router.get(
  '/:id',
  [param('id').isUUID().withMessage('Invalid request ID'), validate],
  requestController.getById
);

// POST /api/requests
router.post(
  '/',
  requireRole('admin', 'super_admin', 'manager', 'staff_readwrite'),
  [
    body('itemId').isUUID().withMessage('Valid itemId is required'),
    body('requestType').isIn(['reorder', 'transfer', 'dispose']).withMessage('Invalid request type'),
    body('requestedQuantity').isInt({ min: 1 }).withMessage('Requested quantity must be positive'),
    body('fromDepartmentId').optional({ nullable: true }).isUUID(),
    body('toDepartmentId').optional({ nullable: true }).isUUID(),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('notes').optional({ nullable: true }).isString(),
    validate,
  ],
  requestController.create
);

// PATCH /api/requests/:id/review
router.patch(
  '/:id/review',
  requireRole('admin', 'super_admin', 'manager'),
  [
    param('id').isUUID().withMessage('Invalid request ID'),
    body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected'),
    body('reviewNotes').optional({ nullable: true }).isString(),
    validate,
  ],
  requestController.review
);

// PATCH /api/requests/:id/fulfill
router.patch(
  '/:id/fulfill',
  requireRole('admin', 'super_admin', 'manager'),
  [
    param('id').isUUID().withMessage('Invalid request ID'),
    validate,
  ],
  requestController.fulfill
);

export default router;
