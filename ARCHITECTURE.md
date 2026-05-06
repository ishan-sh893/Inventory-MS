# System Architecture

## 🏗️ Password Reset System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              USER INTERFACE                                  │
│                          React Frontend (Browser)                            │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                    ┌───────────────┼───────────────┐
                    │               │               │
              Step 1: Request    Step 2: Verify   Step 3: Reset
              (Email entry)      (Code entry)   (Password entry)
                    │               │               │
                    └───────────────┼───────────────┘
                                    │
          ┌─────────────────────────▼─────────────────────────┐
          │        API Calls with Fetch/Axios                 │
          │  (frontend/src/lib/api.ts - UPDATED)             │
          └─────────────────────────┬─────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        │                           │                           │
        │ POST /api/password-reset/ │ POST /verify-code         │ POST /reset
        │                           │                           │
        ▼                           ▼                           ▼
    
┌──────────────────────────────────────────────────────────────────────────────┐
│                         EXPRESS.JS BACKEND                                   │
│                      (server/src/index.ts)                                   │
└──────────────────────────────────────────────────────────────────────────────┘
                                    │
                ┌───────────────────┼───────────────────┐
                │                   │                   │
                ▼                   ▼                   ▼
        
    ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
    │   /password-     │  │   /password-     │  │   /password-     │
    │    reset/        │  │    reset/        │  │    reset/        │
    │   request        │  │   verify-code    │  │    reset         │
    │                  │  │                  │  │                  │
    └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘
             │                     │                     │
             ▼                     ▼                     ▼
             
    ┌──────────────────────────────────────────────────────────┐
    │    Controllers Layer                                      │
    │    (server/src/controllers/passwordResetController.ts)   │
    │                                                          │
    │  • requestPasswordReset()                               │
    │  • verifyResetCode()                                    │
    │  • resetPasswordWithCode()                              │
    │  • Helper functions                                     │
    └──────────────┬───────────────┬────────────┬─────────────┘
                   │               │            │
        ┌──────────┴┐   ┌──────────┴┐  ┌───────┴─────────┐
        │           │   │           │  │                 │
        ▼           ▼   ▼           ▼  ▼                 ▼
        
    Hash Code  Generate  Validate  Hash      Update      Delete
    (SHA256)   Code      Expiry    Password  User        Record
    (Random)             (10 min)  (bcrypt)  Model       from DB
                                   
                └───────────────────┼───────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        │                           │                           │
        ▼                           ▼                           ▼
        
    ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
    │  Models Layer    │  │  Services Layer  │  │  Database Layer  │
    │                  │  │                  │  │                  │
    │ • User.ts        │  │ • emailService   │  │ • MongoDB        │
    │ • PasswordReset  │  │   - Generate     │  │   Collections:   │
    │   (NEW)          │  │     HTML email   │  │   - users        │
    │                  │  │   - Send email   │  │   - passwordreset│
    │                  │  │   - Support 3    │  │   - activitylogs │
    │                  │  │     email methods│  │   - etc          │
    │                  │  │                  │  │                  │
    └──────────────────┘  └──────────────────┘  └──────────────────┘
```

---

## 📧 Email Sending Flow

```
┌─ Email Configuration ─┐
│                       │
│ Gmail OAuth2 ────┐   │
│ Standard SMTP ──┤   │
│ Ethereal (dev) ─┼───┤
│                 │   │
└─────────────────┘   │
                      │
                      ▼
           ┌──────────────────────────┐
           │  EmailService.ts         │
           │  initializeTransporter() │
           └────────────┬─────────────┘
                        │
                        ▼
           ┌──────────────────────────┐
           │ generatePasswordReset    │
           │   EmailHTML()            │
           │                          │
           │ Returns: HTML string     │
           │ with 6-digit code        │
           └────────────┬─────────────┘
                        │
                        ▼
           ┌──────────────────────────┐
           │ sendEmail()              │
           │                          │
           │ Parameters:              │
           │ • to: email address      │
           │ • subject: text          │
           │ • html: template         │
           └────────────┬─────────────┘
                        │
                        ▼
           ┌──────────────────────────┐
           │ Nodemailer               │
           │ transponder.sendMail()   │
           │                          │
           │ Sends via:               │
           │ • Gmail SMTP (port 465)  │
           │ • Custom SMTP            │
           │ • Ethereal (test)        │
           └────────────┬─────────────┘
                        │
                        ▼
           ┌──────────────────────────┐
           │ Email Delivered          │
           │                          │
           │ User receives:           │
           │ • 6-digit code           │
           │ • Professional template  │
           │ • Instructions           │
           │ • Expiry info            │
           └──────────────────────────┘
```

---

## 🔄 Password Reset Flow Sequence

```
Step 1: REQUEST PASSWORD RESET
────────────────────────────────

User                Frontend              Backend              Database
  │                   │                     │                    │
  ├─ Enter email ────>│                     │                    │
  │                   ├─ POST /request ────>│                    │
  │                   │                     ├─ Find user ───────>│
  │                   │                     │<─ User found ──────┤
  │                   │                     │                    │
  │                   │                     ├─ Generate code     │
  │                   │                     ├─ Hash code         │
  │                   │                     ├─ Set 10-min expiry │
  │                   │                     │                    │
  │                   │                     ├─ Save ────────────>│
  │                   │                     │<─ Saved ───────────┤
  │                   │                     │                    │
  │                   │                     ├─ Send email        │
  │                   │                     │  (Nodemailer)      │
  │                   │                     │                    │
  │                   │<─ Response ────────<│                    │
  │                   │  {testCode: "..."}  │                    │
  │                   │                     │                    │
  │<─ Msg + code ─────┤                     │                    │
  │                   │                     │                    │


Step 2: VERIFY CODE
────────────────────

User                Frontend              Backend              Database
  │                   │                     │                    │
  ├─ Enter code ─────>│                     │                    │
  │                   ├─ POST /verify ────>│                    │
  │                   │                     ├─ Hash code         │
  │                   │                     ├─ Find record ─────>│
  │                   │                     │<─ Record found ────┤
  │                   │                     │                    │
  │                   │                     ├─ Check expiry      │
  │                   │                     ├─ Check attempts    │
  │                   │                     ├─ Compare hashes    │
  │                   │                     │                    │
  │                   │                     ├─ Reset attempts ──>│
  │                   │                     │                    │
  │                   │<─ Response ────────<│                    │
  │                   │  {verified: true}   │                    │
  │                   │                     │                    │
  │<─ Success msg ────┤                     │                    │
  │                   │                     │                    │


Step 3: RESET PASSWORD
────────────────────────

User                Frontend              Backend              Database
  │                   │                     │                    │
  ├─ New password ───>│                     │                    │
  │                   ├─ POST /reset ─────>│                    │
  │                   │                     ├─ Verify code again │
  │                   │                     ├─ Validate password │
  │                   │                     ├─ Hash password     │
  │                   │                     │  (bcrypt)          │
  │                   │                     │                    │
  │                   │                     ├─ Update user ─────>│
  │                   │                     │   password         │
  │                   │                     │<─ Updated ─────────┤
  │                   │                     │                    │
  │                   │                     ├─ Delete reset ────>│
  │                   │                     │   record           │
  │                   │                     │<─ Deleted ─────────┤
  │                   │                     │                    │
  │                   │<─ Response ────────<│                    │
  │                   │  {success: true}    │                    │
  │                   │                     │                    │
  │<─ Success msg ────┤                     │                    │
  │   (redirect)      │                     │                    │
  │                   │                     │                    │
```

---

## 🛡️ Security Layers

```
┌────────────────────────────────────────────────────────────────┐
│ LAYER 1: INPUT VALIDATION                                      │
│ • Email format validation (regex)                              │
│ • Code format validation (must be 6 digits)                    │
│ • Password length validation (minimum 6 chars)                 │
│ • Request method validation (POST only)                        │
└────────────────────────────────────────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────────────┐
│ LAYER 2: CODE GENERATION & STORAGE                             │
│ • Random 6-digit code (1 in 1 million)                        │
│ • SHA256 hashing before storage                                │
│ • Never stored or transmitted plaintext                        │
│ • Hashed values verified against hash                          │
└────────────────────────────────────────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────────────┐
│ LAYER 3: EXPIRATION & TIME-BASED SECURITY                      │
│ • 10-minute validity period                                    │
│ • Timestamps stored and checked                                │
│ • TTL index auto-deletes expired records                       │
│ • Checked on every verification                                │
└────────────────────────────────────────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────────────┐
│ LAYER 4: ATTEMPT LIMITING                                      │
│ • Maximum 5 failed verification attempts                       │
│ • Counter incremented on each failure                          │
│ • User blocked after 5 attempts                                │
│ • Must request new code                                        │
│ • Counter resets on successful verification                    │
└────────────────────────────────────────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────────────┐
│ LAYER 5: PASSWORD SECURITY                                     │
│ • bcrypt hashing (10 salt rounds)                              │
│ • Minimum 6 character requirement                              │
│ • Hash verified before storage                                 │
│ • Original password cleared                                    │
│ • Old password not compared                                    │
└────────────────────────────────────────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────────────┐
│ LAYER 6: PRIVACY & ERROR HANDLING                              │
│ • Generic error messages                                       │
│ • No email enumeration (doesn't reveal if user exists)        │
│ • Timing attack prevention (same response time)                │
│ • Detailed server logging (not exposed to user)                │
└────────────────────────────────────────────────────────────────┘
```

---

## 📊 Data Flow Diagram

```
                    CLIENT (Browser)
                          │
                          ▼
                    React Components
                          │
            ┌─────────────┼─────────────┐
            │             │             │
            ▼             ▼             ▼
        Forgot       Verify       Reset
        Password     Code         Password
            │             │             │
            └─────────────┼─────────────┘
                          │
                          ▼
            Axios Instance (frontend/src/services/axios.ts)
                          │
                          ▼
            API Client (frontend/src/lib/api.ts)
            • requestPasswordReset()
            • verifyResetCode()
            • resetPasswordWithCode()
                          │
                          ▼
                    HTTP REST API
            /api/password-reset/request
            /api/password-reset/verify-code
            /api/password-reset/reset
                          │
            ┌─────────────┼─────────────┐
            │             │             │
            ▼             ▼             ▼
        
    Controllers     Services         Models
        │               │              │
        ├─────────┬──────┴──────┬──────┤
        │         │             │      │
        ▼         ▼             ▼      ▼
    
    Password  Email       User       Password
    Reset     Service     Model      Reset
    Logic                           Model
        │         │             │      │
        └────┬────┴────┬────────┴──┬───┘
             │         │          │
             ▼         ▼          ▼
        
    MongoDB Database
    
    Collections:
    • users
    • passwordresets
    
    Indexes:
    • email
    • expiresAt (TTL)
    • createdAt
```

---

## 🔌 Integration Points

```
Frontend Components          Backend Services         External Services
─────────────────────      ─────────────────         ──────────────────

ForgotPassword.tsx ────────> POST /request ──────────> Nodemailer
  ↓                           ↓                         ↓
  │                    Generate code              Gmail OAuth2
  │                    Hash with SHA256           SMTP Server
  │                    Set 10-min expiry          Ethereal (dev)
  │
  ├──────────────────────────────────────────────> MongoDB
  │                                                 • Save code
  │                                                 • Save expiry
  │                                                 • Set email
  │
  │
ResetPassword.tsx ────────> POST /verify-code ───────> MongoDB
  ↓                           ↓                         ↓
  │                    Find reset record          Check hash
  │                    Verify expiry              Check expiry
  │                    Check attempts            Update attempts
  │
  │
ResetPassword.tsx ────────> POST /reset ───────────> MongoDB & bcrypt
  ↓                           ↓                        ↓
  │                    Hash new password          • Find user
  │                    Update user                • Update password
  │                    Delete reset record        • Delete reset record
```

---

## 🗄️ Database Indexes

```
Collection: passwordresets

Index 1: { email: 1 }
Purpose: Quick lookup by email
Query: Find by email, find latest for email

Index 2: { expiresAt: 1 }, { expireAfterSeconds: 0 }
Purpose: Auto-delete expired records
Type: TTL Index
Behavior: Automatically removes documents when expiresAt < now

Index 3: { createdAt: 1 }
Purpose: Track when reset was requested
Query: Find recent reset requests

Compound Index: { email: 1, expiresAt: 1 }
Purpose: Find non-expired resets for a user
Query: Find active resets by email
```

---

## 🧪 Testing Architecture

```
Unit Tests
├─ Code generation (randomness, format)
├─ Code hashing (SHA256)
├─ Password hashing (bcrypt)
├─ Expiry validation
└─ Attempt limiting

Integration Tests
├─ Full password reset flow
├─ Error cases (10+)
├─ Email sending
├─ Database operations
└─ API responses

Frontend Tests
├─ Component rendering
├─ Form submission
├─ Error display
├─ API calls
└─ Navigation

E2E Tests
├─ Browser flow
├─ Email preview
├─ Database changes
├─ User login
└─ Security measures
```

---

## 📈 Performance Considerations

```
Request                     Time               Optimization
─────────────────────      ───────────────     ──────────────────

Generate code              < 1ms              No optimization needed
Hash code (SHA256)         < 1ms              Fast hash algorithm
Send email                 100-500ms          Async operation
Find user in DB            < 10ms             Indexed on _id
Find reset record          < 5ms              Indexed on email
Update user password       < 10ms             Single document update
Verify bcrypt hash         100-200ms          Slow (intentional)

Total request time         200-800ms          Acceptable for user

Database operations        All indexed         Fast queries
Memory usage              < 1MB per request   Minimal
Connection pooling        Mongoose default    Efficient
```

---

## 🚀 Deployment Architecture

```
Production Environment
├─ HTTPS/TLS (port 443)
├─ MongoDB Atlas (cloud)
├─ Gmail OAuth2 (email)
├─ Environment variables (.env)
├─ Logging & monitoring
├─ Rate limiting middleware
├─ CORS configuration
├─ Security headers
└─ Error tracking

Development Environment
├─ HTTP (port 5000)
├─ Local MongoDB
├─ Ethereal (email testing)
├─ .env with test config
├─ Detailed logging
├─ Test data seeding
└─ Hot reload (nodemon)
```

---

End of Architecture Documentation
