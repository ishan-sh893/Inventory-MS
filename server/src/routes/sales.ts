import express from 'express';
import { authenticate } from '../middleware/auth';
import { getSales, createSale } from '../controllers/salesController';

const router = express.Router();

router.use(authenticate);

router.get('/', getSales);
router.post('/', createSale);

export default router;
