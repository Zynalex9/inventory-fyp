import { Router } from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import * as locController from '../controllers/location.controller';

const router = Router();

router.use(authenticate);

// GET /api/buildings
router.get('/', locController.getAllBuildings);

// POST /api/buildings  (admin only)
router.post(
  '/',
  requireRole('admin', 'super_admin'),
  [
    body('name').isLength({ min: 2, max: 255 }).withMessage('Name is required'),
    body('code')
      .isLength({ min: 2, max: 20 })
      .matches(/^[A-Za-z0-9]+$/)
      .withMessage('Code must be alphanumeric'),
    validate,
  ],
  locController.createBuilding
);

// GET /api/buildings/:buildingId/locations
router.get('/:buildingId/locations', locController.getLocationsByBuilding);

// POST /api/buildings/:buildingId/locations  (admin only)
router.post(
  '/:buildingId/locations',
  requireRole('admin', 'super_admin'),
  [
    param('buildingId').isUUID().withMessage('Invalid building ID'),
    body('roomNumber').isLength({ min: 1, max: 50 }).withMessage('Room number is required'),
    body('roomName').optional().isString(),
    body('floor').optional().isInt(),
    validate,
  ],
  locController.createLocation
);

// PUT /api/locations/:id  (admin only)
router.put(
  '/locations/:id',
  requireRole('admin', 'super_admin'),
  [
    param('id').isUUID().withMessage('Invalid location ID'),
    body('roomNumber').optional().isLength({ min: 1, max: 50 }),
    body('roomName').optional().isString(),
    body('floor').optional().isInt(),
    validate,
  ],
  locController.updateLocation
);

export default router;
