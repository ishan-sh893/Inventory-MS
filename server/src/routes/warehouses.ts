import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { listWarehouses, createWarehouse } from '../controllers/warehouseController';

const router = express.Router();

router.use(authenticate);
router.get('/', listWarehouses);
router.post('/', requireRole('admin'), createWarehouse);

export default router;
