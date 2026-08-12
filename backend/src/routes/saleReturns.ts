import express from 'express';
import { authenticate, requireRole, requireAuth } from '../middleware/auth';
import { getSaleReturns, createSaleReturn, updateSaleReturnStatus, deleteSaleReturn } from '../controllers/saleReturnController';

const router = express.Router();

router.get('/', requireAuth, getSaleReturns);
router.post('/', requireAuth, requireRole(['admin', 'staff']), createSaleReturn);
router.patch('/:id/status', requireAuth, requireRole('admin'), updateSaleReturnStatus);
router.delete('/:id', requireAuth, requireRole('admin'), deleteSaleReturn);

export default router;
