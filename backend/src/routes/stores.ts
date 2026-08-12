import express from 'express';
import {
  getStores,
  createStore,
  updateStore,
  deleteStore,
  getStoreById,
  getStoreStats,
  assignStaff,
  removeStaff,
  getStoreStaff,
  transferStock
} from '../controllers/storeController';
import { authenticate, requireRole } from '../middleware/auth';

const router = express.Router();

const adminAuth = [authenticate, requireRole('admin')];

// Admin routes
router.route('/')
  .get(authenticate, getStores)
  .post(adminAuth, createStore);

router.post('/transfer-stock', adminAuth, transferStock);

router.route('/:id')
  .get(authenticate, getStoreById)
  .put(adminAuth, updateStore)
  .delete(adminAuth, deleteStore);

router.get('/:id/stats', authenticate, getStoreStats);
router.post('/:id/assign-staff', adminAuth, assignStaff);
router.delete('/:id/remove-staff/:userId', adminAuth, removeStaff);
router.get('/:id/staff', authenticate, getStoreStaff);

export default router;
