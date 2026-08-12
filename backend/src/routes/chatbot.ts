import express from 'express';
import { askChatbot, getFaqs } from '../controllers/chatbotController';
import { requireAuth } from '../middleware/auth';

const router = express.Router();

router.get('/', requireAuth, getFaqs);
router.post('/ask', requireAuth, askChatbot);

export default router;
