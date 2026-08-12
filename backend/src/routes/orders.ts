import express from 'express';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validateRequest';
import {
  getOrders,
  createOrder,
  updateOrderStatus,
  updateOrder,
  deleteOrder,
  getOrderById,
} from '../controllers/orderController';
import { createOrderSchema, updateOrderStatusSchema, updateOrderSchema } from '../validation/order.validation';

const router = express.Router();

router.use(authenticate);

router.get('/', getOrders);
router.get('/:id', getOrderById);
router.post('/', validateBody(createOrderSchema), createOrder);
router.put('/:id/status', validateBody(updateOrderStatusSchema), updateOrderStatus);
router.put('/:id', validateBody(updateOrderSchema), updateOrder);
router.delete('/:id', deleteOrder);

export default router;
