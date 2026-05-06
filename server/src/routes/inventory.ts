import express from 'express';
import { adjustStock } from '../controllers/inventoryAdjustmentController';
import { authenticate } from '../middleware/auth';

const router = express.Router();

router.post('/adjust', authenticate, adjustStock);

export default router;
