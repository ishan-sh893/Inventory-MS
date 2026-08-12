import { Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import User from '../models/User';
import PasswordReset from '../models/PasswordReset';
import { sendEmail, generatePasswordResetEmailHTML, initializeEmailTransporter } from '../services/emailService';

/**
 * Helper function to generate a random 6-digit code
 */
function generateVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Helper function to hash verification code
 */
function hashCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Helper function to get client URL for email links
 */
function getClientUrl(req: Request): string {
  return process.env.CLIENT_URL || process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;
}

/**
 * POST /api/auth/request-reset
 * Generate a 6-digit verification code and send via email
 */
export const requestPasswordReset = async (req: Request, res: Response) => {
  try {
    console.log("--- REQUEST RESET START ---");
    console.log("Request body:", req.body);
    
    const { email } = req.body;

    // Validate environment variables safely
    console.log("SMTP_USER defined:", !!process.env.SMTP_USER);
    console.log("SMTP_PASS defined:", !!process.env.SMTP_PASS);

    // Validate email
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }

    // Check if user exists
    const user = await User.findOne({ ...(req as any).storeFilter,  email: email.toLowerCase() });
    if (!user) {
      return res.status(200).json({ success: true, message: 'If an account exists with this email, a verification code has been sent' });
    }

    console.log("Saving to database...");
    // Clean up old password reset records for this email
    await PasswordReset.deleteMany({ ...(req as any).storeFilter,  email: email.toLowerCase() });

    console.log("Generating code...");
    // Generate 6-digit code
    const rawCode = generateVerificationCode();
    const hashedCode = hashCode(rawCode);

    // Create password reset record with 10-minute expiry
    const expiryTime = new Date(Date.now() + 10 * 60 * 1000);
    const passwordReset = new PasswordReset({
      email: email.toLowerCase(),
      code: hashedCode,
      attempts: 0,
      maxAttempts: 5,
      expiresAt: expiryTime,
    });

    await passwordReset.save();

    // Log for testing (only in non-production)
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n📧 [TESTING] Password Reset Code for ${email}: ${rawCode}`);
      console.log(`⏱️  Expires at: ${expiryTime.toISOString()}\n`);
    }

    console.log("Sending email...");
    // Send email
    try {
      await initializeEmailTransporter();
      const htmlTemplate = generatePasswordResetEmailHTML(rawCode, 10);

      console.log(`[Password Reset] Attempting to send email to ${email} via Nodemailer...`);
      const previewUrl = await sendEmail({
        to: email,
        subject: 'Password Reset Verification Code - Inventory MS',
        html: htmlTemplate,
        text: `Your password reset verification code is: ${rawCode}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this, please ignore this email.`,
      });

      console.log(`✅ Verification code email sent to ${email}`);

      if (previewUrl) {
        console.log(`📧 Test email preview URL: ${previewUrl}`);
      }

      return res.status(200).json({
        success: true,
        message: 'Code sent'
      });
    } catch (emailError: any) {
      console.error('❌ Failed to send email:', emailError);
      return res.status(500).json({
        success: false,
        message: emailError.message || 'Failed to send verification email. Please check the email server configuration.',
      });
    }
  } catch (error: any) {
    console.error('❌ Error in requestPasswordReset:', error);
    return res.status(500).json({ success: false, message: error.message || 'Server error processing password reset request' });
  }
};

/**
 * POST /api/auth/verify-code
 * Verify the 6-digit code
 */
export const verifyResetCode = async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;

    // Validate inputs
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ message: 'Please provide an email address' });
    }

    if (!code || typeof code !== 'string') {
      return res.status(400).json({ message: 'Please provide a verification code' });
    }

    // Trim and validate code format (must be 6 digits)
    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      return res.status(400).json({ message: 'Verification code must be 6 digits' });
    }

    const hashedCode = hashCode(trimmedCode);

    // Find the password reset record
    const passwordReset = await PasswordReset.findOne({ ...(req as any).storeFilter, 
      email: email.toLowerCase(),
      code: hashedCode,
      expiresAt: { $gt: new Date() }, // Not expired
    });

    if (!passwordReset) {
      // Increment attempts for existing record
      const failedReset = await PasswordReset.findOne({ ...(req as any).storeFilter, 
        email: email.toLowerCase(),
      });

      if (failedReset) {
        failedReset.attempts += 1;
        await failedReset.save();

        // Check if max attempts exceeded
        if (failedReset.attempts >= failedReset.maxAttempts) {
          return res.status(429).json({
            message: 'Too many failed attempts. Please request a new verification code.',
          });
        }

        const remainingAttempts = failedReset.maxAttempts - failedReset.attempts;
        return res.status(400).json({
          message: 'Invalid verification code',
          remainingAttempts,
        });
      }

      return res.status(400).json({ message: 'Invalid or expired verification code' });
    }

    // Code is valid - reset attempts counter
    passwordReset.attempts = 0;
    await passwordReset.save();

    return res.status(200).json({
      message: 'Verification code is valid',
      verified: true,
    });
  } catch (error) {
    console.error('❌ Error in verifyResetCode:', error);
    res.status(500).json({ message: 'Server error verifying code' });
  }
};

/**
 * POST /api/auth/reset-password
 * Reset password after verification code is verified
 */
export const resetPasswordWithCode = async (req: Request, res: Response) => {
  try {
    const { email, code, newPassword } = req.body;

    // Validate inputs
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ message: 'Please provide an email address' });
    }

    if (!code || typeof code !== 'string') {
      return res.status(400).json({ message: 'Please provide a verification code' });
    }

    if (!newPassword || typeof newPassword !== 'string') {
      return res.status(400).json({ message: 'Please provide a new password' });
    }

    // Validate password strength
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    // Trim and validate code format
    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      return res.status(400).json({ message: 'Verification code must be 6 digits' });
    }

    const hashedCode = hashCode(trimmedCode);

    // Verify the password reset record exists and code is valid
    const passwordReset = await PasswordReset.findOne({ ...(req as any).storeFilter, 
      email: email.toLowerCase(),
      code: hashedCode,
      expiresAt: { $gt: new Date() }, // Not expired
    });

    if (!passwordReset) {
      return res.status(400).json({ message: 'Invalid or expired verification code' });
    }

    // Find the user
    const user = await User.findOne({ ...(req as any).storeFilter,  email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update user's password
    user.passwordHash = hashedPassword;
    await user.save();

    // Delete the password reset record
    await PasswordReset.deleteOne({ _id: passwordReset._id });

    console.log(`✅ Password successfully reset for ${email}`);

    return res.status(200).json({
      message: 'Password has been successfully reset',
      success: true,
    });
  } catch (error) {
    console.error('❌ Error in resetPasswordWithCode:', error);
    res.status(500).json({ message: 'Server error resetting password' });
  }
};

/**
 * POST /api/auth/reset-password (Legacy endpoint - supports old format)
 * This endpoint maintains backward compatibility with the old format
 */
export const resetPassword = async (req: Request, res: Response) => {
  try {
    // Support both old and new formats
    const { token, code, newPassword } = req.body;
    const incomingCode = token || code;

    if (!incomingCode || !newPassword) {
      return res.status(400).json({ message: 'Please provide verification code and new password' });
    }

    // Treat it as a code and hash it
    const hashedCode = hashCode(incomingCode.toString().trim());

    const user = await User.findOne({ ...(req as any).storeFilter, 
      resetPasswordToken: hashedCode,
      resetPasswordExpire: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    // Hash and update password
    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;

    await user.save();

    console.log(`✅ Password reset successfully for user: ${user.email}`);

    return res.status(200).json({ message: 'Password has been successfully reset' });
  } catch (error) {
    console.error('❌ Error in resetPassword:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * GET /api/auth/test-email
 * Manually test email sending
 */
export const testEmail = async (req: Request, res: Response) => {
  try {
    const testTo = req.query.to as string || process.env.SMTP_USER || 'test@example.com';
    
    await initializeEmailTransporter();
    
    const previewUrl = await sendEmail({
      to: testTo,
      subject: 'Test Email from Inventory MS',
      html: '<h1>Test Email</h1><p>This is a test email to verify Nodemailer configuration.</p>',
      text: 'This is a test email to verify Nodemailer configuration.',
    });
    
    return res.status(200).json({
      message: 'Test email sent successfully',
      to: testTo,
      previewUrl: previewUrl || null,
      success: true
    });
  } catch (error: any) {
    console.error('❌ Failed to send test email:', error);
    return res.status(500).json({
      message: 'Failed to send test email',
      error: error.message || 'Unknown error',
      success: false
    });
  }
};
