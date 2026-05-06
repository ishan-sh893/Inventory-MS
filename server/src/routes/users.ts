import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { getProfile, getUsers, updateUser, deleteUser, updateProfile } from '../controllers/userController';

const router = express.Router();

router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, updateProfile);
router.get('/', authenticate, requireRole(['admin']), getUsers);
router.put('/:id', authenticate, requireRole(['admin']), updateUser);
router.delete('/:id', authenticate, requireRole(['admin']), deleteUser);

export default router;
