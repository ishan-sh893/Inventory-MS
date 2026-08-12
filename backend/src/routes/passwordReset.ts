import express from 'express';
import {
  requestPasswordReset,
  verifyResetCode,
  resetPasswordWithCode,
} from '../controllers/passwordResetController';

const router = express.Router();

/**
 * Step 1: Request password reset
 * POST /api/password-reset/request
 * Body: { email: string }
 */
router.post('/request', requestPasswordReset);

/**
 * Step 2: Verify the 6-digit code
 * POST /api/password-reset/verify-code
 * Body: { email: string, code: string }
 */
router.post('/verify-code', verifyResetCode);

/**
 * Step 3: Reset password with verified code
 * POST /api/password-reset/reset
 * Body: { email: string, code: string, newPassword: string }
 */
router.post('/reset', resetPasswordWithCode);

export default router;
