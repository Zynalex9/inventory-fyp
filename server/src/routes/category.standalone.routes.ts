import { Router } from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import * as catController from '../controllers/category.controller';

// Standalone category routes (for PUT /categories/:id and DELETE /categories/:id)
const router = Router();

router.use(authenticate);

// PUT /api/categories/:id
router.put(
  '/:id',
  requireRole('admin', 'super_admin', 'manager'),
  [
    param('id').isUUID().withMessage('Invalid category ID'),
    body('name').optional().isLength({ min: 2, max: 255 }),
    body('description').optional().isString(),
    validate,
  ],
  catController.update
);

// DELETE /api/categories/:id
router.delete(
  '/:id',
  requireRole('admin', 'super_admin'),
  [param('id').isUUID().withMessage('Invalid category ID'), validate],
  catController.remove
);

export default router;
