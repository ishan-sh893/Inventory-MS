# Password Reset System Implementation Guide

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [Security Features](#security-features)
- [Setup Instructions](#setup-instructions)
- [Frontend Integration](#frontend-integration)
- [Email Configuration](#email-configuration)
- [Usage Examples](#usage-examples)
- [Troubleshooting](#troubleshooting)

## Overview

This is a production-ready password reset system built with Node.js, Express, MongoDB, and Nodemailer. The system implements a secure 3-step password reset flow:

1. **Request Reset**: User enters their email and receives a 6-digit verification code
2. **Verify Code**: User enters the verification code to confirm it's valid
3. **Reset Password**: User enters their new password after successful code verification

## System Architecture

```
┌─────────────┐
│   Frontend  │
│   (React)   │
└──────┬──────┘
       │
       ├─► POST /api/password-reset/request
       │   (Email + 6-digit code generated)
       │
       ├─► POST /api/password-reset/verify-code
       │   (Verify code validity)
       │
       └─► POST /api/password-reset/reset
           (Update password after verification)
           
┌──────────────────────┐
│   Backend Server     │
│   (Express.js)       │
└──────────┬───────────┘
           │
    ┌──────┴─────────┐
    │                │
┌───▼────┐     ┌────▼──────┐
│ MongoDB │     │ Nodemailer│
│ (Users, │     │ (Send     │
│ Password│     │  Email)   │
│ Resets) │     └───────────┘
└─────────┘
```

## API Endpoints

### 1. Request Password Reset

**Endpoint:** `POST /api/password-reset/request`

**Description:** Generate a 6-digit verification code and send it via email

**Request:**
```json
{
  "email": "user@example.com"
}
```

**Response (Success):**
```json
{
  "message": "If an account exists with this email, a verification code has been sent",
  "success": true,
  "testCode": "123456",          // Only in development
  "previewUrl": "https://..."    // Ethereal preview URL (if applicable)
}
```

**Response (Error):**
```json
{
  "message": "Please provide a valid email address"
}
```

**Status Codes:**
- `200 OK` - Request processed (regardless of whether email exists)
- `400 Bad Request` - Invalid email format
- `500 Server Error` - Server-side error

---

### 2. Verify Verification Code

**Endpoint:** `POST /api/password-reset/verify-code`

**Description:** Verify that the provided code is correct and not expired

**Request:**
```json
{
  "email": "user@example.com",
  "code": "123456"
}
```

**Response (Success):**
```json
{
  "message": "Verification code is valid",
  "verified": true
}
```

**Response (Error - Invalid Code):**
```json
{
  "message": "Invalid verification code",
  "remainingAttempts": 3
}
```

**Response (Error - Too Many Attempts):**
```json
{
  "message": "Too many failed attempts. Please request a new verification code."
}
```

**Status Codes:**
- `200 OK` - Code verified successfully
- `400 Bad Request` - Invalid or expired code
- `429 Too Many Requests` - Max attempts exceeded
- `500 Server Error` - Server-side error

---

### 3. Reset Password

**Endpoint:** `POST /api/password-reset/reset`

**Description:** Reset the user's password after verification code is confirmed

**Request:**
```json
{
  "email": "user@example.com",
  "code": "123456",
  "newPassword": "MyNewPassword123"
}
```

**Response (Success):**
```json
{
  "message": "Password has been successfully reset",
  "success": true
}
```

**Response (Error - Invalid Code):**
```json
{
  "message": "Invalid or expired verification code"
}
```

**Response (Error - Weak Password):**
```json
{
  "message": "Password must be at least 6 characters long"
}
```

**Status Codes:**
- `200 OK` - Password reset successfully
- `400 Bad Request` - Invalid input or expired code
- `404 Not Found` - User not found
- `500 Server Error` - Server-side error

---

## Database Schema

### PasswordReset Collection

```typescript
{
  _id: ObjectId,
  email: String,              // User's email (indexed)
  code: String,               // SHA256 hashed 6-digit code
  attempts: Number,           // Failed verification attempts
  maxAttempts: Number,        // Maximum allowed attempts (default: 5)
  createdAt: Date,            // Timestamp (indexed)
  expiresAt: Date,            // Expiry time, 10 minutes from creation (indexed with TTL)
}
```

**Indexes:**
- `email` - For quick lookups by email
- `createdAt` - For tracking when reset was requested
- `expiresAt` - TTL index auto-deletes expired records

### User Collection Updates

The existing User model already includes password reset fields:

```typescript
{
  // ... existing fields ...
  resetPasswordToken?: String,
  resetPasswordExpire?: Date,
  // ... other fields ...
}
```

---

## Security Features

### 1. Code Generation
- **Format**: 6-digit numeric code (000000-999999)
- **Generation**: Cryptographically secure random number
- **Storage**: SHA256 hashed in database (never stored plaintext)

### 2. Code Expiration
- **Validity Period**: 10 minutes
- **TTL Index**: Automatic database cleanup after expiration
- **Validation**: Checked on every verification attempt

### 3. Attempt Limiting
- **Max Attempts**: 5 failed verification attempts per code
- **Tracking**: Incremented on each failed attempt
- **Reset**: Counter resets on successful verification
- **Lockout**: User must request a new code after max attempts

### 4. Password Security
- **Hashing**: bcrypt with 10 salt rounds
- **Minimum Length**: 6 characters
- **Storage**: Passwords hashed before storing in database

### 5. Email Security
- **Address Verification**: Email format validated
- **Brute Force Protection**: Attempt limiting prevents abuse
- **Timing Attacks**: Generic messages don't leak email existence
- **Transport**: TLS/SSL encryption (SMTP port 465)

### 6. Data Protection
- **HTTPS Only**: Use in production with HTTPS
- **CORS**: Restricted to allowed origins
- **Rate Limiting**: Consider implementing for additional protection

---

## Setup Instructions

### 1. Install Dependencies

```bash
cd server
npm install
# Dependencies already included:
# - nodemailer
# - bcrypt
# - mongodb/mongoose
# - googleapis (for Gmail OAuth)
```

### 2. Environment Configuration

Copy the `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
# Server
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/inventory_ms

# Frontend
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173

# Email (choose one method)
# Method 1: Gmail OAuth2
GOOGLE_OAUTH_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=your-client-secret
GOOGLE_OAUTH_REFRESH_TOKEN=your-refresh-token
GOOGLE_OAUTH_USER=your-email@gmail.com

# Method 2: Standard SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-specific-password
SMTP_FROM=noreply@inventoryms.com
```

### 3. Start the Server

```bash
npm run dev
# or
npm start
```

### 4. Verify Setup

Test the health endpoint:

```bash
curl http://localhost:5000/api/health
```

---

## Frontend Integration

### Step 1: Create Forgot Password Form

```tsx
import { requestPasswordReset } from '../lib/api';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await requestPasswordReset({ email });
      console.log('Reset code sent:', response.testCode);
      // Navigate to verification step
      onSuccess(response.testCode);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Enter your email"
        required
      />
      {error && <div className="error">{error}</div>}
      <button type="submit" disabled={loading}>
        {loading ? 'Sending...' : 'Send Code'}
      </button>
    </form>
  );
}
```

### Step 2: Create Code Verification Form

```tsx
import { verifyResetCode } from '../lib/api';

export function VerifyCodeForm({ email, onSuccess }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await verifyResetCode({ email, code });
      if (response.verified) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        placeholder="Enter 6-digit code"
        maxLength={6}
        required
      />
      {error && <div className="error">{error}</div>}
      <button type="submit" disabled={loading}>
        {loading ? 'Verifying...' : 'Verify Code'}
      </button>
    </form>
  );
}
```

### Step 3: Create Password Reset Form

```tsx
import { resetPasswordWithCode } from '../lib/api';

export function ResetPasswordForm({ email, code, onSuccess }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      await resetPasswordWithCode({ email, code, newPassword });
      onSuccess(); // Redirect to login
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="password"
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        placeholder="New password"
        required
      />
      <input
        type="password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        placeholder="Confirm password"
        required
      />
      {error && <div className="error">{error}</div>}
      <button type="submit" disabled={loading}>
        {loading ? 'Resetting...' : 'Reset Password'}
      </button>
    </form>
  );
}
```

---

## Email Configuration

### Option 1: Gmail OAuth2 (Recommended for Production)

**Steps:**

1. **Create a Google Cloud Project:**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project
   - Enable the "Gmail API"

2. **Create OAuth2 Credentials:**
   - Navigate to "Credentials"
   - Click "Create Credentials" → "OAuth 2.0 Client ID"
   - Choose "Desktop application"
   - Download the credentials JSON

3. **Generate Refresh Token:**
   ```bash
   # Use Google's OAuth2 playground or:
   npx ts-node scripts/getRefreshToken.ts
   ```

4. **Configure Environment:**
   ```env
   GOOGLE_OAUTH_CLIENT_ID=xxx.apps.googleusercontent.com
   GOOGLE_OAUTH_CLIENT_SECRET=xxx
   GOOGLE_OAUTH_REFRESH_TOKEN=xxx
   GOOGLE_OAUTH_USER=your-email@gmail.com
   ```

---

### Option 2: Standard SMTP (Gmail)

**Steps:**

1. **Enable 2FA on Gmail:**
   - Go to [Google Account Settings](https://myaccount.google.com/)
   - Enable "2-Step Verification"

2. **Generate App Password:**
   - Go to [App Passwords](https://myaccount.google.com/apppasswords)
   - Select "Mail" and "Windows Computer"
   - Generate and copy the password

3. **Configure Environment:**
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   SMTP_FROM=noreply@yourcompany.com
   ```

---

### Option 3: Custom SMTP Server

Configure any SMTP server:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-username
SMTP_PASS=your-password
SMTP_FROM=noreply@example.com
```

---

### Development: Ethereal (Test Emails)

In development without configured SMTP, the system automatically uses Ethereal:

```
No email configuration → Ethereal test account created
→ Test preview URL returned in response
→ Check test email in browser
```

---

## Usage Examples

### Complete Flow: cURL

```bash
# Step 1: Request password reset
curl -X POST http://localhost:5000/api/password-reset/request \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}'

# Response includes: testCode (in development)
# Output: {"message":"...","success":true,"testCode":"123456"}

# Step 2: Verify the code
curl -X POST http://localhost:5000/api/password-reset/verify-code \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","code":"123456"}'

# Response: {"message":"Verification code is valid","verified":true}

# Step 3: Reset password
curl -X POST http://localhost:5000/api/password-reset/reset \
  -H "Content-Type: application/json" \
  -d '{
    "email":"user@example.com",
    "code":"123456",
    "newPassword":"MyNewPassword123"
  }'

# Response: {"message":"Password has been successfully reset","success":true}
```

---

### Complete Flow: JavaScript/Fetch

```typescript
async function passwordResetFlow(email: string, newPassword: string) {
  try {
    // Step 1: Request reset
    console.log('Step 1: Requesting password reset...');
    const resetResponse = await fetch('/api/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const resetData = await resetResponse.json();
    console.log('Reset code sent. Check email or use:', resetData.testCode);

    const code = resetData.testCode; // In development
    // In production, user receives code via email

    // Step 2: Verify code
    console.log('Step 2: Verifying code...');
    const verifyResponse = await fetch('/api/password-reset/verify-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    const verifyData = await verifyResponse.json();
    console.log('Code verified:', verifyData.verified);

    // Step 3: Reset password
    console.log('Step 3: Resetting password...');
    const passwordResponse = await fetch('/api/password-reset/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code, newPassword }),
    });
    const passwordData = await passwordResponse.json();
    console.log('Password reset:', passwordData.success);

    return passwordData;
  } catch (error) {
    console.error('Error:', error);
    throw error;
  }
}

// Usage
await passwordResetFlow('user@example.com', 'NewPassword123');
```

---

## Troubleshooting

### Issue: "No email transporter configured"

**Cause:** Missing SMTP or Gmail OAuth configuration

**Solution:**
1. Check `.env` file for email configuration
2. Verify `SMTP_HOST` and `SMTP_PORT` OR `GOOGLE_OAUTH_CLIENT_ID`
3. In development, Ethereal will be used automatically

---

### Issue: "Invalid or expired verification code"

**Cause:** Code expired or incorrect

**Solution:**
1. Code expires after 10 minutes
2. Request a new code
3. Verify you're using the correct email
4. Check for whitespace in code

---

### Issue: "Too many failed attempts"

**Cause:** User exceeded max verification attempts (default: 5)

**Solution:**
1. Request a new verification code
2. In development, use the `testCode` from the response

---

### Issue: Email not received

**Cause:** SMTP configuration error

**Solutions:**
1. **Gmail OAuth:** Verify refresh token is valid
2. **Gmail App Password:** Ensure 2FA is enabled
3. **Custom SMTP:** Test connection with:
   ```bash
   telnet smtp.example.com 587
   ```
4. **Check logs:** Look for error messages in server logs

---

### Issue: "User not found" on reset

**Cause:** Email doesn't exist in database

**Solution:**
1. Verify email is registered
2. Check spelling of email address
3. Create test user if needed

---

## Security Checklist

- [ ] Environment variables configured securely
- [ ] HTTPS enabled in production
- [ ] Password hash using bcrypt (minimum 10 salt rounds)
- [ ] Email credentials stored in `.env` (not in code)
- [ ] Rate limiting implemented (consider adding)
- [ ] CORS configured for allowed origins only
- [ ] MongoDB connection using credentials in `.env`
- [ ] Attempt limiting enforced (5 max)
- [ ] Code expiration set (10 minutes)
- [ ] TTL index created for automatic cleanup

---

## File Structure

```
server/
├── src/
│   ├── models/
│   │   ├── PasswordReset.ts          # New: Password reset tokens
│   │   └── User.ts                   # Existing user model
│   ├── controllers/
│   │   ├── passwordResetController.ts # New: Reset logic
│   │   └── authController.ts          # Existing auth
│   ├── routes/
│   │   ├── passwordReset.ts          # New: Reset routes
│   │   └── auth.ts                   # Existing auth routes
│   ├── services/
│   │   └── emailService.ts           # New: Email sending
│   └── index.ts                      # Server entry point
├── .env                              # Environment variables
└── package.json

frontend/
├── src/
│   ├── lib/
│   │   └── api.ts                    # Updated: New API endpoints
│   ├── components/
│   │   ├── ForgotPassword.tsx        # Existing
│   │   └── ResetPassword.tsx         # Existing
```

---

## License

This implementation is part of the Inventory Management System.

---

## Support

For issues or questions, refer to:
- Server logs: Check for detailed error messages
- Email service logs: Verify email sending configuration
- Database: Check PasswordReset collection for records
- Frontend console: Check API response errors
