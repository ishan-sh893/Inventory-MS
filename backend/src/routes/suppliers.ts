import express from 'express';
import { authenticate, requireRole, requireAuth } from '../middleware/auth';
import { getSuppliers, createSupplier, updateSupplier, deleteSupplier, getSupplierById } from '../controllers/supplierController';

const router = express.Router();

router.get('/', requireAuth, getSuppliers);
router.get('/:id', requireAuth, getSupplierById);
router.post('/', requireAuth, requireRole('admin'), createSupplier);
router.put('/:id', requireAuth, requireRole('admin'), updateSupplier);
router.delete('/:id', requireAuth, requireRole('admin'), deleteSupplier);

export default router;
