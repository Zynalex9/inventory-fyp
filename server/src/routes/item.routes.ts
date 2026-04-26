import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole, requireDepartmentPermission } from '../middleware/rbac';
import * as itemController from '../controllers/item.controller';

const router = Router();

router.use(authenticate);

// GET /api/items/low-stock  (must be before /:id)
router.get(
  '/low-stock',
  requireRole('admin', 'super_admin', 'manager'),
  itemController.getLowStock
);

// GET /api/items/search?q=...
router.get(
  '/search',
  [query('q').notEmpty().withMessage('Search query is required'), validate],
  itemController.search
);

// GET /api/items  (filtered, paginated)
router.get('/', itemController.getAll);

// GET /api/items/:id
router.get(
  '/:id',
  [param('id').isUUID().withMessage('Invalid item ID'), validate],
  itemController.getById
);

// GET /api/items/:id/transactions
router.get(
  '/:id/transactions',
  [param('id').isUUID().withMessage('Invalid item ID'), validate],
  itemController.getTransactions
);

// POST /api/items
router.post(
  '/',
  requireDepartmentPermission('write'),
  [
    body('name').isLength({ min: 2, max: 255 }).withMessage('Name must be 2–255 characters'),
    body('categoryId').isUUID().withMessage('Valid categoryId is required'),
    body('departmentId').isUUID().withMessage('Valid departmentId is required'),
    body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer'),
    body('minQuantity').isInt({ min: 0 }).withMessage('minQuantity must be a non-negative integer'),
    body('unit').isLength({ min: 1, max: 50 }).withMessage('Unit is required'),
    body('condition')
      .isIn(['new', 'good', 'fair', 'poor', 'damaged', 'disposed'])
      .withMessage('Invalid condition value'),
    body('itemCode').optional().isString(),
    body('purchasePrice').optional().isFloat({ min: 0 }),
    body('purchaseDate').optional().isISO8601(),
    body('warrantyExpiresAt').optional().isISO8601(),
    body('isConsumable').optional().isBoolean(),
    validate,
  ],
  itemController.create
);

// PUT /api/items/:id
router.put(
  '/:id',
  requireRole('admin', 'super_admin', 'manager', 'staff_readwrite'),
  [
    param('id').isUUID().withMessage('Invalid item ID'),
    body('name').optional().isLength({ min: 2, max: 255 }),
    body('categoryId').optional().isUUID(),
    body('departmentId').optional().isUUID(),
    body('locationId').optional({ nullable: true }).isUUID(),
    body('minQuantity').optional().isInt({ min: 0 }),
    body('unit').optional().isLength({ min: 1, max: 50 }),
    body('condition').optional().isIn(['new', 'good', 'fair', 'poor', 'damaged', 'disposed']),
    body('purchasePrice').optional().isFloat({ min: 0 }),
    body('purchaseDate').optional().isISO8601(),
    body('warrantyExpiresAt').optional().isISO8601(),
    body('isConsumable').optional().isBoolean(),
    validate,
  ],
  itemController.update
);

// PATCH /api/items/:id/quantity
router.patch(
  '/:id/quantity',
  requireRole('admin', 'super_admin', 'manager', 'staff_readwrite'),
  [
    param('id').isUUID().withMessage('Invalid item ID'),
    body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer'),
    body('reason').isLength({ min: 1 }).withMessage('Reason is required'),
    body('transactionType')
      .optional()
      .isIn(['add', 'remove', 'transfer', 'adjust', 'dispose'])
      .withMessage('Invalid transaction type'),
    validate,
  ],
  itemController.updateQuantity
);

// DELETE /api/items/:id  (admin only — soft delete)
router.delete(
  '/:id',
  requireRole('admin', 'super_admin'),
  [param('id').isUUID().withMessage('Invalid item ID'), validate],
  itemController.remove
);

export default router;
