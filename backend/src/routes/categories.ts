import express from 'express';
import { authenticate, requireRole, requireAuth } from '../middleware/auth';
import { getCategories, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController';

const router = express.Router();

router.get('/', requireAuth, getCategories);
router.post('/', requireAuth, requireRole('admin'), createCategory);
router.put('/:id', requireAuth, requireRole('admin'), updateCategory);
router.delete('/:id', requireAuth, requireRole('admin'), deleteCategory);

export default router;
