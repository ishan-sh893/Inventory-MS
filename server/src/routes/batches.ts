import express from 'express';
import { getProductBatches, getInventoryReportByBatch } from '../controllers/batchController';
import { requireAuth, requireRole } from '../middleware/auth';

const router = express.Router();

router.get('/report', requireAuth, requireRole('admin'), getInventoryReportByBatch);
router.get('/:productId', requireAuth, getProductBatches);

export default router;
