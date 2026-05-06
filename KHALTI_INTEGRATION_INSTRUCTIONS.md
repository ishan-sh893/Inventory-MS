# Khalti ePayment (KPG-2) Integration Guide

## Architecture: Server-Initiated Redirect Flow

> **IMPORTANT:** This integration uses Khalti ePayment KPG-2 — a **redirect-based flow**, NOT the old popup widget (`khalti-checkout-web`). Your KPG-2 keys are incompatible with the old widget.

### Flow Diagram

```
User clicks "Pay with Khalti"
        ↓
Frontend → POST /api/billing/initiate-khalti (your backend)
        ↓
Backend → POST https://dev.khalti.com/api/v2/epayment/initiate/ (Khalti API)
        ↓
Backend returns { payment_url, pidx } to Frontend
        ↓
Frontend redirects user → payment_url (Khalti's payment page)
        ↓
User completes payment on Khalti
        ↓
Khalti redirects user → /billing/khalti-callback?pidx=xxx&status=Completed...
        ↓
KhaltiCallback.tsx reads URL params → POST /api/billing/verify-khalti
        ↓
Backend → POST https://dev.khalti.com/api/v2/epayment/lookup/ (verify with pidx)
        ↓
If status=Completed → Activate subscription (30 days) → Show success
```

---

## Files Modified/Created

### Backend
| File | Purpose |
|------|---------|
| `server/.env` | `KHALTI_SECRET_KEY` for API auth |
| `server/src/controllers/billingController.ts` | `initiateKhaltiPayment`, `verifyKhaltiPayment`, `getSubscriptionStatus` |
| `server/src/routes/billing.ts` | Routes: `POST /initiate-khalti`, `POST /verify-khalti`, `GET /status` |
| `server/src/models/Subscription.ts` | MongoDB schema for subscriptions |
| `server/src/middleware/checkSubscription.ts` | Auto-expire and downgrade middleware |
| `server/src/middleware/checkLimits.ts` | Free plan 50-product limit enforcement |

### Frontend
| File | Purpose |
|------|---------|
| `frontend/src/components/Billing.tsx` | Pricing page with "Pay with Khalti" buttons |
| `frontend/src/components/KhaltiCallback.tsx` | Handles redirect from Khalti after payment |
| `frontend/src/App.tsx` | Route `/billing/khalti-callback` added |

---

## Environment Variables

### `server/.env`
```env
KHALTI_SECRET_KEY=09375a9b9cd54c40900a65ef973d5818
CLIENT_ORIGIN=http://localhost:3000
```

### `frontend/.env`
```env
VITE_API_URL=http://localhost:5000/api
```

> **Note:** KPG-2 does NOT need a public key on the frontend. All Khalti API calls happen server-to-server using the secret key.

---

## How to Test (Sandbox)

1. Start both servers (`npm run dev` in `frontend/` and `server/`)
2. Log in and navigate to **Billing** page
3. Click **"Pay with Khalti"** on Pro or Business plan
4. You'll be redirected to Khalti's test payment page
5. Use these test credentials:
   - **Khalti ID:** `9800000000` (or 9800000001-9800000005)
   - **MPIN:** `1111`
   - **OTP:** `987654`
6. Complete payment → Khalti redirects back to your app
7. KhaltiCallback page verifies payment → subscription activates

---

## Security

- **Frontend NEVER touches the secret key** — all Khalti API calls are server-to-server
- **Payment is always verified via backend lookup** — frontend success params are not trusted
- **Transaction IDs are stored** in the Subscription model for audit trails
- **Expired subscriptions auto-downgrade** to Free via `checkSubscription` middleware
