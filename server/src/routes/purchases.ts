import express from 'express';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validateRequest';
import { createPurchaseSchema } from '../validation/purchase.validation';
import { getPurchases, createPurchase } from '../controllers/purchaseController';

const router = express.Router();

router.use(authenticate);

router.get('/', getPurchases);
router.post('/', validateBody(createPurchaseSchema), createPurchase);

export default router;
