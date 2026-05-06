import express from 'express';
import { authenticate } from '../middleware/auth';
import { getDashboardStats, getNotificationSummary } from '../controllers/dashboardController';
import { createDemoForUser } from '../controllers/seedController';

const router = express.Router();

router.use(authenticate);

router.get('/', getDashboardStats);
router.get('/notifications/summary', getNotificationSummary);
router.post('/seed-demo', createDemoForUser);

export default router;
