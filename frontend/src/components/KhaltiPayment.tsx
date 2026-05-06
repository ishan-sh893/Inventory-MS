/**
 * KhaltiPayment.tsx is DEPRECATED.
 * 
 * The khalti-checkout-web widget (old popup approach) is NOT compatible
 * with KPG-2 ePayment keys. The new flow uses server-initiated redirects:
 * 
 * 1. Frontend calls backend /api/billing/initiate-khalti
 * 2. Backend calls Khalti's API and returns payment_url
 * 3. User is redirected to Khalti's payment page
 * 4. After payment, Khalti redirects back to /billing/khalti-callback
 * 5. KhaltiCallback.tsx handles verification via /api/billing/verify-khalti
 * 
 * See: Billing.tsx and KhaltiCallback.tsx for the current implementation.
 */

export {};
