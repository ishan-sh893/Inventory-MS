Server setup and SMTP configuration
=================================

**Requirements**
- **Node:** v18 or newer recommended.
- **MongoDB:** a running instance or hosted URI available.

**Quick Start**
- **1:** Copy `.env.example` to `.env` in the [server](server) folder and update values.
- **2:** Install dependencies and run in development:

```bash
cd server
npm install
npm run dev
```

- **Build & start (production):**

```bash
cd server
npm run build
npm start
```

**Environment variables**
- **MONGO_URI:** MongoDB connection string.
- **PORT:** Port the server listens on (default: `3000`).
- **JWT_SECRET:** Secret used to sign JWT tokens.
- **SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / SMTP_FROM:** SMTP configuration used to send emails.

**SMTP (Gmail) — send verification codes**
- The server reads `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` from environment variables.
- For Gmail, enable 2-Step Verification on the account and create an App Password (select "Mail"):
  - Visit https://myaccount.google.com/security
  - Under "Signing in to Google" enable 2-Step Verification
  - Create an App Password and copy it into `SMTP_PASS` in your `.env`.

Example `.env` SMTP entries (Gmail):

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your_app_password_here
SMTP_FROM="InventoryMS <no-reply@yourdomain.com>"
```

**Development alternatives**
- Use Mailtrap (https://mailtrap.io/) to capture emails in development instead of sending real emails.
- Some local helpers may return a `testCode` for convenience — remove or disable that behavior before deploying to production.

**Useful npm scripts**
- **dev:** runs nodemon for local development (`npm run dev`).
- **build:** compiles TypeScript (`npm run build`).
- **start:** runs the compiled app (`npm start`).
- **test:** runs the test suite (`npm test`).
- **lint:** runs ESLint (`npm run lint`).
- **backfill:inventory:** runs the backfill script (`npm run backfill:inventory`).

**Seeding & scripts**
- Seed and helper scripts exist at the repository root and in `server/scripts/` (for example `seedStoreData.js`, `seedStoreUser.js`, and various TypeScript scripts). Run them with `node` or via the provided npm scripts when available.

**Security notes**
- Never commit `.env` to source control. Ensure `.gitignore` contains `.env`.
- Use strong, unique secrets for `JWT_SECRET` and secure your database credentials.

If you'd like, I can also add example `.env.example` entries, or update this README to include common troubleshooting tips.
