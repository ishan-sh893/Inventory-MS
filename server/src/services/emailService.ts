import nodemailer from 'nodemailer';
import { google } from 'googleapis';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

let transporter: nodemailer.Transporter | null = null;

/**
 * Initialize email transporter with configured SMTP or Gmail OAuth
 */
export async function initializeEmailTransporter(): Promise<nodemailer.Transporter | null> {
  if (transporter) return transporter;

  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : undefined;
  
  // Use EMAIL and EMAIL_PASS as requested
  const smtpUser = process.env.EMAIL || process.env.SMTP_USER;
  const smtpPass = process.env.EMAIL_PASS || process.env.SMTP_PASS;

  const googleClientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const googleRefreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;
  const googleUser = process.env.GOOGLE_OAUTH_USER;

  try {
    console.log("--- Nodemailer Configuration ---");
    console.log("EMAIL:", smtpUser);
    console.log("EMAIL_PASS length:", smtpPass ? smtpPass.length : 0);

    // Standard Gmail App Password setup (prioritize this if credentials exist)
    if (smtpUser && smtpPass) {
      transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      
      console.log('[Email Service] Gmail SMTP transporter initialized with App Password');
      return transporter;
    }

    // Only fallback to Ethereal if credentials are completely missing
    console.log('[Email Service] No valid Gmail credentials found. Falling back to Ethereal test account.');
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    } as any);

    return transporter;

    console.warn('[Email Service] No email configuration found - emails will not be sent in production');
    return null;
  } catch (error) {
    console.error('[Email Service] Failed to initialize transporter:', error);
    return null;
  }
}

/**
 * Send email with the given options
 */
export async function sendEmail(options: EmailOptions): Promise<string | null> {
  try {
    const emailTransporter = await initializeEmailTransporter();
    if (!emailTransporter) {
      const errMsg = '[Email Service] No transporter available. Email configuration is missing or invalid.';
      console.warn(errMsg);
      throw new Error(errMsg);
    }

    const from = process.env.SMTP_FROM || process.env.GOOGLE_OAUTH_USER || 'noreply@inventoryms.com';
    
    const info = await emailTransporter.sendMail({
      from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    console.log(`[Email Service] Email sent to ${options.to}`);

    // Generate test message URL for Ethereal accounts
    try {
      const url = (nodemailer as any).getTestMessageUrl(info);
      if (url) {
        console.log(`[Email Service] Test preview: ${url}`);
        return url;
      }
    } catch (e) {
      // ignore
    }

    return info.messageId || 'sent';
  } catch (error) {
    console.error('[Email Service] Failed to send email:', error);
    throw error;
  }
}

export function generatePasswordResetEmailHTML(code: string, expiryMinutes: number = 10): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Password Reset</title>
</head>
<body style="font-family: Arial, sans-serif; color: #333; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #4a5568;">Password Reset Request</h2>
  <p>Hello,</p>
  <p>We received a request to reset your password for your Inventory Management System account. Please use the verification code below:</p>
  
  <div style="background-color: #f7fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 15px; margin: 20px 0; text-align: center;">
    <span style="font-size: 24px; font-weight: bold; font-family: monospace; letter-spacing: 5px; color: #2b6cb0;">${code}</span>
  </div>
  
  <p style="color: #e53e3e; font-size: 14px;"><strong>Note:</strong> This code will expire in ${expiryMinutes} minutes.</p>
  
  <p style="font-size: 14px; margin-top: 30px;">
    <strong>How to use this code:</strong><br>
    1. Return to the password reset screen.<br>
    2. Enter your email and this verification code.<br>
    3. Choose a new password.<br>
  </p>
  
  <p style="font-size: 12px; color: #718096; margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 20px;">
    If you did not request this password reset, please ignore this email or contact support. Your account remains secure.
  </p>
</body>
</html>
  `;
}
