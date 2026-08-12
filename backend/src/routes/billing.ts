import express from 'express';
import { initiateKhaltiPayment, verifyKhaltiPayment, getSubscriptionStatus } from '../controllers/billingController';
import { authenticate } from '../middleware/auth';

const router = express.Router();

// Step 1: Frontend calls this to get Khalti payment_url
router.post('/initiate-khalti', authenticate, initiateKhaltiPayment);

// Step 2: Frontend calls this after Khalti redirects back, to verify via lookup
router.post('/verify-khalti', authenticate, verifyKhaltiPayment);

// Get current subscription status
router.get('/status', authenticate, getSubscriptionStatus);

export default router;
