import { Request, Response, type CookieOptions } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { google } from 'googleapis';
import User from '../models/User';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwtTokens';
import { AuthRequest } from '../middleware/auth';

export const register = async (req: Request, res: Response) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required' });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        // Self-serve signups are always staff; admins are provisioned via seed / operators.
        const userRole = 'staff';
        const user = new User({
            name,
            email,
            passwordHash,
            role: userRole,
        });

        await user.save();

        const v = user.tokenVersion ?? 0;
        const token = signAccessToken(String(user._id), user.role, v);
        const refreshToken = signRefreshToken(String(user._id), user.role, v);

        // Set refresh token as httpOnly cookie
        const cookieOptions: CookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        };
        res.cookie('refreshToken', refreshToken, cookieOptions);

        res.status(201).json({
            token,
            user: { id: user._id, name, email, role: user.role },
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const login = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;
        
        // validate input
        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide both email and password' });
        }

        // find user
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        // compare password
        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // generate token
        const v = user.tokenVersion ?? 0;
        const token = signAccessToken(String(user._id), user.role, v);
        const refreshToken = signRefreshToken(String(user._id), user.role, v);

        // Set refresh token as httpOnly cookie
        const cookieOptions: CookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        };
        res.cookie('refreshToken', refreshToken, cookieOptions);

        // send response (no refreshToken in body)
        return res.status(200).json({
            token,
            user: { id: user._id, name: user.name, email: user.email, role: user.role },
        });
    } catch (error: any) {
        console.error("Login Error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const forgotPassword = async (req: Request, res: Response) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Clear any existing reset tokens first
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        // Generate a 6-digit numeric verification code for 2FA-style reset
        const rawCode = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits

        // Hash the code and set to resetPasswordToken (re-using existing field)
        user.resetPasswordToken = crypto.createHash('sha256').update(rawCode).digest('hex');
        user.resetPasswordExpire = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

        await user.save();

        console.log(`\n\n[TESTING] Password Reset Code for ${email}: ${rawCode}\n\n`);
        console.log(`Code expires at: ${user.resetPasswordExpire}`);

        // Attempt to send the verification code via email.
        // Two modes supported:
        // 1) Traditional SMTP using SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS
        // 2) Gmail OAuth2 using GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET,
        //    GOOGLE_OAUTH_REFRESH_TOKEN and GOOGLE_OAUTH_USER (email address)
        const smtpHost = process.env.SMTP_HOST;
        const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : undefined;
        const smtpUser = process.env.SMTP_USER;
        const smtpPass = process.env.SMTP_PASS;
        const smtpFrom = process.env.SMTP_FROM || `no-reply@${req.hostname}`;

        const googleClientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
        const googleClientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
        const googleRefreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;
        const googleUser = process.env.GOOGLE_OAUTH_USER || process.env.SMTP_FROM || smtpFrom;

        const clientUrl = process.env.CLIENT_URL || process.env.FRONTEND_URL || '';

        let previewUrl: string | null = null;

        try {
            let transporter;

            if (googleClientId && googleClientSecret && googleRefreshToken && googleUser) {
                // Use Gmail OAuth2
                const oAuth2Client = new google.auth.OAuth2(
                    googleClientId,
                    googleClientSecret,
                    process.env.GOOGLE_OAUTH_REDIRECT || 'urn:ietf:wg:oauth:2.0:oob'
                );
                oAuth2Client.setCredentials({ refresh_token: googleRefreshToken });
                const accessTokenResponse = await oAuth2Client.getAccessToken();
                const accessToken = accessTokenResponse?.token;

                transporter = nodemailer.createTransport({
                    host: 'smtp.gmail.com',
                    port: 465,
                    secure: true,
                    auth: {
                        type: 'OAuth2',
                        user: googleUser,
                        clientId: googleClientId,
                        clientSecret: googleClientSecret,
                        refreshToken: googleRefreshToken,
                        accessToken,
                    },
                } as any);
            } else if (smtpHost && smtpPort && smtpUser && smtpPass) {
                // Fallback to plain SMTP
                transporter = nodemailer.createTransport({
                    host: smtpHost,
                    port: smtpPort,
                    secure: smtpPort === 465,
                    auth: { user: smtpUser, pass: smtpPass },
                } as any);
            }

            if (transporter) {
                const mailText = `You requested a password reset.\n\nVerification code: ${rawCode}\n\nThis code will expire in 10 minutes.`;

                const info = await transporter.sendMail({
                    from: smtpFrom,
                    to: email,
                    subject: 'Your verification code',
                    text: mailText,
                    html: `<p>You requested a password reset.</p><p><strong>Verification code:</strong> <code>${rawCode}</code></p><p>This code will expire in 10 minutes.</p>`,
                });

                // If using a test account (Ethereal), produce a preview URL
                try {
                    const url = (nodemailer as any).getTestMessageUrl(info);
                    if (url) previewUrl = url;
                } catch (e) {
                    // ignore
                }

                console.log(`Verification code email sent to ${email}` + (previewUrl ? ` (preview: ${previewUrl})` : ''));
            } else {
                console.log('No email transporter configured; creating Ethereal test account for local testing.');
                const testAccount = await nodemailer.createTestAccount();
                const testTransporter = nodemailer.createTransport({
                    host: testAccount.smtp.host,
                    port: testAccount.smtp.port,
                    secure: testAccount.smtp.secure,
                    auth: { user: testAccount.user, pass: testAccount.pass },
                } as any);

                const mailText = `You requested a password reset.\n\nVerification code: ${rawCode}\n\nThis code will expire in 10 minutes.`;
                const info = await testTransporter.sendMail({
                    from: smtpFrom,
                    to: email,
                    subject: 'Your verification code (Ethereal Test)',
                    text: mailText,
                    html: `<p>You requested a password reset.</p><p><strong>Verification code:</strong> <code>${rawCode}</code></p><p>This code will expire in 10 minutes.</p>`,
                });

                try {
                    const url = (nodemailer as any).getTestMessageUrl(info);
                    if (url) previewUrl = url;
                } catch (e) {
                    // ignore
                }

                console.log(`Ethereal test email sent to ${email}` + (previewUrl ? ` (preview: ${previewUrl})` : ''));
            }
        } catch (emailErr) {
            console.error('Failed to send reset email:', emailErr);
        }

        // SECURITY: Never return the verification code or preview URL in API responses.
        // Always return a generic success message to prevent email enumeration.
        res.status(200).json({ message: 'If an account exists with this email, a verification code has been sent', success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error generating reset token' });
    }
};

export const resetPassword = async (req: Request, res: Response) => {
    try {
        // Accept either `token` (legacy) or `code` (6-digit) from the client
        const { token, code, newPassword } = req.body;
        const incoming = token || code;
        console.log('Reset password request received:', { incomingPreview: incoming ? (incoming.toString().substring(0, 10) + '...') : null, newPassword: '***' });

        if (!incoming || !newPassword) {
            console.log('Missing code/token or password');
            return res.status(400).json({ message: 'Please provide verification code and new password' });
        }

        // Hash incoming code/token for comparison
        const resetPasswordToken = crypto.createHash('sha256').update(incoming.toString()).digest('hex');
        console.log('Looking for user with hashed token:', resetPasswordToken.substring(0, 10) + '...');
        console.log('Current time:', new Date());
        console.log('Current time (ISO):', new Date().toISOString());

        // Debug: Check all users with reset tokens
        const allUsersWithTokens = await User.find({ resetPasswordToken: { $exists: true } });
        console.log('All users with reset tokens:', allUsersWithTokens.map(u => ({ email: u.email, token: u.resetPasswordToken?.substring(0, 10) + '...', expires: u.resetPasswordExpire })));

        const user = await User.findOne({
            resetPasswordToken,
            resetPasswordExpire: { $gt: new Date() }
        });

        console.log('User found:', !!user);
        if (user) {
            console.log('Token expires at:', user.resetPasswordExpire);
            console.log('Current time:', new Date());
            console.log('Time remaining (minutes):', (user.resetPasswordExpire!.getTime() - Date.now()) / (1000 * 60));
        }

        if (!user) {
            console.log('Invalid or expired token');
            return res.status(400).json({ message: 'Invalid or expired reset token' });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        user.passwordHash = await bcrypt.hash(newPassword, salt);
        
        // Clear reset token and expiration
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;

        await user.save();
        console.log('Password reset successfully for user:', user.email);

        res.status(200).json({ message: 'Password has been fully reset successfully' });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ message: 'Server error resetting password' });
    }
};

export const refreshAccessToken = async (req: Request, res: Response) => {
    try {
        const refreshToken = req.cookies?.refreshToken;
        if (!refreshToken) {
            return res.status(400).json({ message: 'Refresh token required' });
        }

        const payload = verifyRefreshToken(refreshToken);
        const user = await User.findById(payload.userId).select('role tokenVersion');
        if (!user) {
            return res.status(401).json({ message: 'Invalid refresh token' });
        }
        const v = user.tokenVersion ?? 0;
        if (v !== payload.v) {
            return res.status(401).json({ message: 'Refresh token revoked' });
        }

        // Issue new access token and rotate refresh token
        const token = signAccessToken(String(user._id), user.role, v);
        const newRefreshToken = signRefreshToken(String(user._id), user.role, v);
        const cookieOptions: CookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        };
        res.cookie('refreshToken', newRefreshToken, cookieOptions);

        res.json({ token });
    } catch (err) {
        console.error('refreshAccessToken error:', err);
        res.status(401).json({ message: 'Invalid refresh token' });
    }
};

export const logout = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }
        await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });
        // Clear refresh cookie
        res.clearCookie('refreshToken');
        res.json({ message: 'Logged out' });
    } catch (e) {
        console.error('logout error:', e);
        res.status(500).json({ message: 'Server error' });
    }
};
