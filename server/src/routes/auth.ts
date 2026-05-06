import express from 'express';
import {
  register,
  login,
  forgotPassword,
  resetPassword,
  refreshAccessToken,
  logout,
} from '../controllers/authController';
import {
  requestPasswordReset,
  verifyResetCode,
  resetPasswordWithCode,
  testEmail,
} from '../controllers/passwordResetController';
import { authenticate } from '../middleware/auth';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/refresh', refreshAccessToken);
router.post('/logout', authenticate, logout);

// Legacy reset endpoints
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// New reset endpoints under /auth as requested
router.post('/request-reset', requestPasswordReset);
router.post('/verify-code', verifyResetCode);
router.post('/reset-password-with-code', resetPasswordWithCode);
router.get('/test-email', testEmail);

export default router;
