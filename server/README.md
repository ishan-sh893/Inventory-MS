Server setup and SMTP configuration
=================================

Quick start
-----------

1. Copy `.env.example` to `.env` in the `server` folder and update values.

2. Install dependencies and run in development:

```bash
cd server
npm install
npm run dev
```

SMTP (Gmail) - send verification codes
--------------------------------------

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

Development alternatives
------------------------
- Use Mailtrap (https://mailtrap.io/) to capture emails in development instead of sending real emails.
- Keep the `testCode` response enabled for local testing, but remove it in production.

Security notes
--------------
- Never commit `.env` to source control. Add it to `.gitignore` if not already ignored.
- Use strong, unique secrets for `JWT_SECRET` and secure your database credentials.
