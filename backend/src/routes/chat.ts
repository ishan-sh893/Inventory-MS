import express from 'express';
import { handleChatQuery } from '../controllers/chatController';
import { requireAuth } from '../middleware/auth';

const router = express.Router();

router.post('/', requireAuth, handleChatQuery);

export default router;
