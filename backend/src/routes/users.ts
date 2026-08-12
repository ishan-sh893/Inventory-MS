import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { getProfile, getUsers, updateUser, deleteUser, updateProfile, assignUserStore, removeUserStore, getUserStores } from '../controllers/userController';

const router = express.Router();

router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, updateProfile);
router.get('/', authenticate, requireRole(['admin']), getUsers);
router.put('/:id', authenticate, requireRole(['admin']), updateUser);
router.delete('/:id', authenticate, requireRole(['admin']), deleteUser);
router.post('/assign-store', authenticate, requireRole(['admin']), assignUserStore);
router.delete('/:userId/stores/:storeId', authenticate, requireRole(['admin']), removeUserStore);
router.get('/:userId/stores', authenticate, requireRole(['admin']), getUserStores);

export default router;
