import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { exportInventoryPdf, getProfitReport } from '../controllers/reportsController';

const router = express.Router();

router.use(authenticate, requireRole('admin'));
router.get('/inventory.pdf', exportInventoryPdf);
router.get('/profit', getProfitReport);

export default router;
