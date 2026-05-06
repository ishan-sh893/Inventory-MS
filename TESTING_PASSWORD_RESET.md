# Password Reset System - Testing Guide

## Quick Start Testing

### 1. Test in Development Mode (Without Email)

No email configuration needed! The system uses Ethereal test accounts automatically.

#### Test with cURL

```bash
# Step 1: Request password reset (get test code)
curl -X POST http://localhost:5000/api/password-reset/request \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}' | json_pp

# Example response:
# {
#   "message": "If an account exists...",
#   "success": true,
#   "testCode": "123456",
#   "previewUrl": "https://preview.ethereal.email/..."
# }

# Copy the testCode and previewUrl for next steps
# Open previewUrl in browser to see the rendered email

# Step 2: Verify code
curl -X POST http://localhost:5000/api/password-reset/verify-code \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"123456"}' | json_pp

# Step 3: Reset password
curl -X POST http://localhost:5000/api/password-reset/reset \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"123456","newPassword":"NewPassword123"}' | json_pp

# Step 4: Try logging in with new password
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"NewPassword123"}' | json_pp
```

---

#### Test with Postman

1. **Create Postman Collection** with requests:

   **Request 1: Request Reset**
   - Method: `POST`
   - URL: `http://localhost:5000/api/password-reset/request`
   - Body (JSON):
     ```json
     {
       "email": "test@example.com"
     }
     ```
   - Send and save the `testCode` from response

   **Request 2: Verify Code**
   - Method: `POST`
   - URL: `http://localhost:5000/api/password-reset/verify-code`
   - Body (JSON):
     ```json
     {
       "email": "test@example.com",
       "code": "{{testCode}}"
     }
     ```

   **Request 3: Reset Password**
   - Method: `POST`
   - URL: `http://localhost:5000/api/password-reset/reset`
   - Body (JSON):
     ```json
     {
       "email": "test@example.com",
       "code": "{{testCode}}",
       "newPassword": "NewPassword123"
     }
     ```

---

### 2. Test Error Cases

#### Test 1: Invalid Email Format

```bash
curl -X POST http://localhost:5000/api/password-reset/request \
  -H "Content-Type: application/json" \
  -d '{"email":"invalid-email"}' | json_pp

# Expected: 400 Bad Request
# Message: "Please provide a valid email address"
```

#### Test 2: Non-existent User

```bash
curl -X POST http://localhost:5000/api/password-reset/request \
  -H "Content-Type: application/json" \
  -d '{"email":"nonexistent@example.com"}' | json_pp

# Expected: 200 OK (privacy measure - doesn't reveal if user exists)
# But no email is sent
```

#### Test 3: Invalid Verification Code

```bash
curl -X POST http://localhost:5000/api/password-reset/verify-code \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"000000"}' | json_pp

# Expected: 400 Bad Request
# Message: "Invalid verification code"
# Response includes remainingAttempts
```

#### Test 4: Code Not 6 Digits

```bash
curl -X POST http://localhost:5000/api/password-reset/verify-code \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"12345"}' | json_pp

# Expected: 400 Bad Request
# Message: "Verification code must be 6 digits"
```

#### Test 5: Expired Code (10+ minutes old)

```bash
# Wait 11 minutes after requesting code, then try to verify:
curl -X POST http://localhost:5000/api/password-reset/verify-code \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"123456"}' | json_pp

# Expected: 400 Bad Request
# Message: "Invalid or expired verification code"
```

#### Test 6: Too Many Attempts

```bash
# Try verifying wrong code 5+ times:
for i in {1..6}; do
  curl -X POST http://localhost:5000/api/password-reset/verify-code \
    -H "Content-Type: application/json" \
    -d '{"email":"test@example.com","code":"000000"}' | json_pp
  sleep 1
done

# Expected after 5 attempts: 429 Too Many Requests
# Message: "Too many failed attempts..."
```

#### Test 7: Weak Password

```bash
curl -X POST http://localhost:5000/api/password-reset/reset \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","code":"123456","newPassword":"123"}' | json_pp

# Expected: 400 Bad Request
# Message: "Password must be at least 6 characters long"
```

---

### 3. Test Email Configuration

#### Test Gmail OAuth2

1. **Configure `.env`:**
   ```env
   GOOGLE_OAUTH_CLIENT_ID=your-id.apps.googleusercontent.com
   GOOGLE_OAUTH_CLIENT_SECRET=your-secret
   GOOGLE_OAUTH_REFRESH_TOKEN=your-refresh-token
   GOOGLE_OAUTH_USER=your-email@gmail.com
   ```

2. **Test Email Sending:**
   ```bash
   # In server code (temporarily add to a test script):
   import { sendEmail, generatePasswordResetEmailHTML } from './src/services/emailService';
   
   const html = generatePasswordResetEmailHTML('123456');
   await sendEmail({
     to: 'recipient@example.com',
     subject: 'Test Password Reset',
     html: html,
   });
   ```

#### Test Standard SMTP

1. **Configure `.env`:**
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   SMTP_FROM=noreply@example.com
   ```

2. **Test Email Sending:**
   ```bash
   # Same test as above
   ```

#### Test Ethereal (Development)

Ethereal is automatic in development:

```bash
# Request reset - get preview URL
curl -X POST http://localhost:5000/api/password-reset/request \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}' | json_pp

# Check server logs for preview URL
# Output: "Test preview: https://preview.ethereal.email/..."

# Open that URL in browser to see rendered email
```

---

## Automated Testing (Jest/Supertest)

### Setup

```bash
npm test -- passwordReset
```

### Example Test File

```typescript
import request from 'supertest';
import app from '../src/index';
import PasswordReset from '../src/models/PasswordReset';
import User from '../src/models/User';

describe('Password Reset API', () => {
  let testUser: any;
  let testCode: string;

  beforeAll(async () => {
    // Create test user
    testUser = await User.create({
      name: 'Test User',
      email: 'test@example.com',
      passwordHash: 'hashed_password',
      role: 'staff',
    });
  });

  afterAll(async () => {
    await PasswordReset.deleteMany({});
    await User.deleteMany({});
  });

  describe('POST /api/password-reset/request', () => {
    it('should generate and send verification code', async () => {
      const response = await request(app)
        .post('/api/password-reset/request')
        .send({ email: testUser.email });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.testCode).toBeDefined();

      testCode = response.body.testCode;
    });

    it('should reject invalid email', async () => {
      const response = await request(app)
        .post('/api/password-reset/request')
        .send({ email: 'invalid' });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/password-reset/verify-code', () => {
    it('should verify correct code', async () => {
      const response = await request(app)
        .post('/api/password-reset/verify-code')
        .send({
          email: testUser.email,
          code: testCode,
        });

      expect(response.status).toBe(200);
      expect(response.body.verified).toBe(true);
    });

    it('should reject invalid code', async () => {
      const response = await request(app)
        .post('/api/password-reset/verify-code')
        .send({
          email: testUser.email,
          code: '000000',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/password-reset/reset', () => {
    it('should reset password successfully', async () => {
      const newPassword = 'NewPassword123';

      const response = await request(app)
        .post('/api/password-reset/reset')
        .send({
          email: testUser.email,
          code: testCode,
          newPassword,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify user can login with new password
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: newPassword,
        });

      expect(loginResponse.status).toBe(200);
    });
  });
});
```

---

## Frontend Component Testing

### Test with React Testing Library

```typescript
import { render, screen, userEvent } from '@testing-library/react';
import { ForgotPassword } from '../components/ForgotPassword';
import * as api from '../lib/api';

jest.mock('../lib/api');

describe('ForgotPassword Component', () => {
  it('should display error for invalid email', async () => {
    render(<ForgotPassword onSwitchToLogin={() => {}} onSwitchToResetPassword={() => {}} />);

    const input = screen.getByPlaceholderText('Enter your email');
    const button = screen.getByText(/send/i);

    await userEvent.type(input, 'invalid');
    await userEvent.click(button);

    const error = await screen.findByText(/valid email/i);
    expect(error).toBeInTheDocument();
  });

  it('should send reset request on form submit', async () => {
    (api.requestPasswordReset as jest.Mock).mockResolvedValue({
      success: true,
      testCode: '123456',
    });

    render(<ForgotPassword onSwitchToLogin={() => {}} onSwitchToResetPassword={() => {}} />);

    const input = screen.getByPlaceholderText('Enter your email');
    const button = screen.getByText(/send/i);

    await userEvent.type(input, 'test@example.com');
    await userEvent.click(button);

    expect(api.requestPasswordReset).toHaveBeenCalledWith({
      email: 'test@example.com',
    });
  });
});
```

---

## Manual Frontend Testing

### Test Flow in Browser

1. **Start Development Server:**
   ```bash
   cd frontend
   npm run dev
   
   # In another terminal
   cd server
   npm run dev
   ```

2. **Test Forgot Password Flow:**
   - Click "Forgot Password"
   - Enter email: `test@example.com`
   - Copy verification code from page
   - Enter code in reset form
   - Enter new password
   - Submit

3. **Test Email Preview:**
   - Check browser console for `previewUrl`
   - Open URL to see rendered email

---

## Database Inspection

### Check PasswordReset Records

```bash
# Connect to MongoDB
mongosh

# Switch to inventory_ms database
use inventory_ms

# View all password reset records
db.passwordresets.find()

# View specific user's records
db.passwordresets.find({ email: "test@example.com" })

# Check expiry
db.passwordresets.find({ expiresAt: { $gt: new Date() } })
```

---

## Performance Testing

### Load Test (k6)

```javascript
import http from 'k6/http';
import { check } from 'k6';

export let options = {
  vus: 10,
  duration: '30s',
};

export default function () {
  let payload = JSON.stringify({
    email: `user${__VU}@example.com`,
  });

  let params = {
    headers: { 'Content-Type': 'application/json' },
  };

  let response = http.post(
    'http://localhost:5000/api/password-reset/request',
    payload,
    params
  );

  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
}
```

Run test:
```bash
k6 run load-test.js
```

---

## Security Testing

### Test Attempt Limiting

```bash
# Try verifying wrong code 6 times
for i in {1..6}; do
  echo "Attempt $i:"
  curl -s -X POST http://localhost:5000/api/password-reset/verify-code \
    -H "Content-Type: application/json" \
    -d '{"email":"test@example.com","code":"000000"}' | jq .message
done

# Should get "Too many failed attempts" on attempt 6
```

### Test Code Expiration

```bash
# Request reset
CODE=$(curl -s -X POST http://localhost:5000/api/password-reset/request \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}' | jq -r .testCode)

# Wait 11 minutes
sleep 660

# Try to verify - should fail
curl -X POST http://localhost:5000/api/password-reset/verify-code \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"test@example.com\",\"code\":\"$CODE\"}" | jq .
```

---

## Debugging Tips

### Enable Detailed Logging

Add to `passwordResetController.ts`:

```typescript
console.log('[DEBUG] Request body:', req.body);
console.log('[DEBUG] Generated code:', rawCode);
console.log('[DEBUG] Hashed code:', hashedCode);
```

### Check Server Logs

```bash
# Watch for password reset logs
npm run dev | grep -i "password\|reset\|email"
```

### Browser DevTools

1. **Network Tab:**
   - Monitor API requests
   - Check response status and data

2. **Application Storage:**
   - Check localStorage for tokens
   - Verify cookies are set

3. **Console:**
   - Look for API errors
   - Check debug logs

---

## Checklist

- [ ] Request reset endpoint works
- [ ] Verification code sent via email
- [ ] Code verification endpoint works
- [ ] Invalid codes rejected
- [ ] Attempt limiting enforced
- [ ] Code expiration works (10 minutes)
- [ ] Password reset endpoint works
- [ ] New password is hashed
- [ ] User can login with new password
- [ ] Email template renders correctly
- [ ] Error messages are clear
- [ ] Security measures in place

---

## Support

For issues during testing:
1. Check server logs for errors
2. Verify `.env` configuration
3. Check MongoDB connection
4. Verify Nodemailer setup
5. Review API response details
