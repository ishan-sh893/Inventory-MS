import express from 'express';
import { authenticate, requireRole, requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validateRequest';
import {
  createPurchaseReturnSchema,
  updatePurchaseReturnStatusSchema,
} from '../validation/purchase.validation';
import { getPurchaseReturns, createPurchaseReturn, updatePurchaseReturnStatus, deletePurchaseReturn } from '../controllers/purchaseReturnController';

const router = express.Router();

router.get('/', requireAuth, getPurchaseReturns);
router.post(
  '/',
  requireAuth,
  requireRole(['admin', 'staff']),
  validateBody(createPurchaseReturnSchema),
  createPurchaseReturn,
);
router.patch(
  '/:id/status',
  requireAuth,
  requireRole('admin'),
  validateBody(updatePurchaseReturnStatusSchema),
  updatePurchaseReturnStatus,
);
router.delete('/:id', requireAuth, requireRole('admin'), deletePurchaseReturn);

export default router;
