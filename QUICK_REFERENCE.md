# Password Reset System - Quick Reference

## File Structure

```
Project Root/
├── PASSWORD_RESET_IMPLEMENTATION.md  ← Complete guide
├── TESTING_PASSWORD_RESET.md         ← Testing guide
├── EMAIL_TEMPLATE_PREVIEW.html       ← Email preview
├── .env.example                      ← Environment variables template
│
└── server/
    ├── setup-password-reset.sh       ← Setup script (Linux/Mac)
    ├── setup-password-reset.bat      ← Setup script (Windows)
    ├── .env                          ← Your environment config
    │
    └── src/
        ├── models/
        │   └── PasswordReset.ts      ← NEW: Password reset tokens
        │
        ├── controllers/
        │   ├── authController.ts     ← Existing (with legacy support)
        │   └── passwordResetController.ts  ← NEW: Reset logic
        │
        ├── routes/
        │   ├── auth.ts               ← Existing auth routes
        │   └── passwordReset.ts      ← NEW: Reset routes
        │
        ├── services/
        │   └── emailService.ts       ← NEW: Email sending + template
        │
        └── index.ts                  ← Updated with new routes
```

---

## API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/password-reset/request` | Request password reset (send code) |
| POST | `/api/password-reset/verify-code` | Verify 6-digit code |
| POST | `/api/password-reset/reset` | Reset password |

---

## Request/Response Examples

### 1. Request Password Reset

**Request:**
```bash
POST /api/password-reset/request
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response (Success - Dev):**
```json
{
  "message": "If an account exists...",
  "success": true,
  "testCode": "123456",
  "previewUrl": "https://preview.ethereal.email/..."
}
```

---

### 2. Verify Code

**Request:**
```bash
POST /api/password-reset/verify-code
Content-Type: application/json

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

**Response (Failed):**
```json
{
  "message": "Invalid verification code",
  "remainingAttempts": 3
}
```

---

### 3. Reset Password

**Request:**
```bash
POST /api/password-reset/reset
Content-Type: application/json

{
  "email": "user@example.com",
  "code": "123456",
  "newPassword": "NewPassword123"
}
```

**Response (Success):**
```json
{
  "message": "Password has been successfully reset",
  "success": true
}
```

---

## Environment Variables

```env
# Email (choose one method)

# Method 1: Gmail OAuth2
GOOGLE_OAUTH_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=xxx
GOOGLE_OAUTH_REFRESH_TOKEN=xxx
GOOGLE_OAUTH_USER=your-email@gmail.com

# Method 2: Standard SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@inventoryms.com

# Frontend
CLIENT_URL=http://localhost:5173
```

---

## Frontend API Integration

```typescript
import { 
  requestPasswordReset, 
  verifyResetCode, 
  resetPasswordWithCode 
} from '../lib/api';

// Step 1: Request reset
const response1 = await requestPasswordReset({ email: 'user@example.com' });
console.log(response1.testCode); // Use in dev

// Step 2: Verify code
const response2 = await verifyResetCode({ 
  email: 'user@example.com', 
  code: '123456' 
});

// Step 3: Reset password
const response3 = await resetPasswordWithCode({
  email: 'user@example.com',
  code: '123456',
  newPassword: 'NewPassword123'
});
```

---

## Security Checklist

- ✅ Code: 6-digit random, SHA256 hashed
- ✅ Expiry: 10 minutes
- ✅ Attempts: Limited to 5 per code
- ✅ Password: Hashed with bcrypt (10 salt rounds)
- ✅ Minimum password length: 6 characters
- ✅ Auto-cleanup: TTL index deletes expired records
- ✅ Rate limiting: Attempt counter
- ✅ Privacy: Doesn't reveal email existence

---

## Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| Email not sent | No SMTP configured | Configure email settings or use Ethereal |
| "Invalid code" | Wrong code or expired | Code is 6 digits, expires after 10 min |
| "Too many attempts" | 5+ failed attempts | Request new code |
| "User not found" | Email not registered | Check email spelling, create user |
| No server startup | Missing deps | Run `npm install` |

---

## Quick Testing Commands

```bash
# Test 1: Request reset
curl -X POST http://localhost:5000/api/password-reset/request \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}'

# Test 2: Verify code (replace 123456)
curl -X POST http://localhost:5000/api/password-reset/verify-code \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"123456"}'

# Test 3: Reset password
curl -X POST http://localhost:5000/api/password-reset/reset \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"123456","newPassword":"New123"}'
```

---

## Database Schema

### PasswordReset Collection

```
{
  _id: ObjectId,
  email: String,              // indexed
  code: String,               // hashed 6-digit code
  attempts: Number,           // failed attempts
  maxAttempts: Number,        // default: 5
  createdAt: Date,            // indexed
  expiresAt: Date,            // TTL index (auto-delete)
}
```

---

## Setup Quick Start

### Linux/Mac
```bash
cd server
bash setup-password-reset.sh
npm run dev
```

### Windows
```bash
cd server
setup-password-reset.bat
npm run dev
```

---

## Frontend Component Structure

```tsx
// Step 1: Forgot Password (Email entry)
function ForgotPassword({ onSwitchToResetPassword }) {
  // Display email input
  // Call requestPasswordReset
  // Navigate to Step 2
}

// Step 2: Enter Code (Verification)
function VerifyCode({ email, onSuccess }) {
  // Display 6-digit code input
  // Call verifyResetCode
  // Navigate to Step 3
}

// Step 3: New Password
function ResetPassword({ email, code, onSuccess }) {
  // Display password inputs
  // Call resetPasswordWithCode
  // Redirect to login
}
```

---

## Email Template Features

- 📧 Clean, professional design
- 📱 Mobile responsive
- 🔐 Highlights verification code
- ⏱️ Shows expiration time
- 📋 Clear step-by-step instructions
- ⚠️ Security warning
- 💡 Tips section

---

## Development vs Production

| Aspect | Dev | Production |
|--------|-----|-----------|
| Email | Ethereal (auto) | Gmail OAuth or SMTP |
| Test Code | Returned in response | Not returned |
| Preview URL | Yes | No |
| Logging | Detailed | Minimal |
| HTTPS | Not required | Required |

---

## Useful Links

- [Nodemailer Docs](https://nodemailer.com/)
- [Gmail OAuth Guide](https://developers.google.com/gmail/imap/xoauth2-protocol)
- [Ethereal Email Testing](https://ethereal.email/)
- [bcrypt Security](https://github.com/kelektiv/node.bcrypt.js)

---

## Support Resources

1. **Complete Documentation**: `PASSWORD_RESET_IMPLEMENTATION.md`
2. **Testing Guide**: `TESTING_PASSWORD_RESET.md`
3. **Email Preview**: `EMAIL_TEMPLATE_PREVIEW.html`
4. **Server Logs**: Check console output for errors
5. **Database**: Inspect MongoDB PasswordReset collection

---

## Version Info

- **Node.js**: 18+
- **MongoDB**: 4.0+
- **Express**: 5.x
- **Nodemailer**: 6.9+
- **bcrypt**: 6.0+

---

**Last Updated**: 2024
**Status**: ✅ Production Ready
