import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { checkSubscription } from '../middleware/checkSubscription';
import { checkProductLimit } from '../middleware/checkLimits';
import { validateBody } from '../middleware/validateRequest';
import {
  getProducts,
  getLowStockProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  updateStock,
  exportProductsCsv,
} from '../controllers/productController';
import { createProductSchema, updateProductSchema, updateStockSchema } from '../validation/product.validation';

const router = express.Router();

router.use(authenticate);

router.get('/export/csv', requireRole('admin'), exportProductsCsv);
router.get('/low-stock', getLowStockProducts);
router.get('/', getProducts);
router.post('/', requireRole('admin'), checkSubscription, checkProductLimit, validateBody(createProductSchema), createProduct);
router.put('/:id', requireRole('admin'), validateBody(updateProductSchema), updateProduct);
router.delete('/:id', requireRole('admin'), deleteProduct);
router.patch('/:id/stock', requireRole(['admin', 'staff']), validateBody(updateStockSchema), updateStock);

export default router;
