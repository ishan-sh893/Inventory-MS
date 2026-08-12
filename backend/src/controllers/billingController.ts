import { Request, Response } from 'express';
import axios from 'axios';
import Subscription from '../models/Subscription';
import mongoose from 'mongoose';

// Utility to determine the correct Khalti base URL
// Sandbox: https://dev.khalti.com/api/v2  (per Khalti docs, NOT a.khalti.com which is deprecated)
// Production: https://khalti.com/api/v2
const getKhaltiBaseUrl = (key: string) => {
  // Use sandbox if any of the following is true:
  // 1. Key explicitly contains 'test_secret_key_' (KPG-2 test key format)
  // 2. Key is a 32-character hex string (legacy test key format)
  // 3. NODE_ENV === 'development'
  const isNewTestKey = typeof key === 'string' && key.includes('test_secret_key_');
  const isLegacyHex = typeof key === 'string' && /^[0-9a-f]{32}$/i.test(key);
  const isDevEnv = process.env.NODE_ENV === 'development';

  if (isNewTestKey || isLegacyHex || isDevEnv) {
    return 'https://dev.khalti.com/api/v2';
  }

  // Production Khalti URL
  return 'https://khalti.com/api/v2';
};

/**
 * Step 1: Initiate payment on the backend (server-to-server).
 * Frontend calls this, backend calls Khalti's initiate API,
 * then returns the payment_url for the frontend to redirect.
 */
export const initiateKhaltiPayment = async (req: Request, res: Response) => {
  try {
    const { plan, amount } = req.body;
    const userId = (req as any).user.userId;

    if (!plan || amount === undefined || amount === null) {
      return res.status(400).json({ message: 'Missing plan or amount' });
    }

    // Validate amount: Khalti expects integer amount in paisa
    const numericAmount = Number(amount);
    if (!Number.isInteger(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Invalid amount. Amount must be an integer representing paisa.' });
    }

    // Generate a unique purchase order ID
    const purchaseOrderId = `SUB_${userId}_${Date.now()}`;

    // The return_url is where Khalti redirects the user after payment.
    // Prefer the request Origin header when available (helps when frontend uses dynamic dev port),
    // otherwise fall back to configured CLIENT_ORIGIN or a sensible default.
    const reqOrigin = (req.headers.origin as string) || undefined;
    const clientOrigin = reqOrigin || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
    const returnUrl = `${clientOrigin.replace(/\/$/, '')}/billing/khalti-callback`;

    // Normalize phone to local 10-digit format (Nepal) to avoid double-prefix issues
    const normalizePhone = (p: any) => {
      if (!p) return null;
      const s = String(p).replace(/[^0-9]/g, '');
      // If number contains country code +977 or 977 prefix, take the last 10 digits
      if (s.length > 10) return s.slice(-10);
      return s;
    };

    // Prefer user's phone normalized; fallback to sandbox test number
    const userPhoneNormalized = normalizePhone((req as any).user?.phone);
    const isSandbox = (() => {
      const k = process.env.KHALTI_SECRET_KEY || '';
      return k.includes('test_secret_key_') || /^[0-9a-f]{32}$/i.test(k) || process.env.NODE_ENV === 'development';
    })();

    const payload = {
      return_url: returnUrl,
      website_url: clientOrigin,
      amount: numericAmount, // Amount in PAISA (e.g., 150000 = Rs. 1500)
      purchase_order_id: purchaseOrderId,
      purchase_order_name: `${plan} Plan Subscription`,
      customer_info: {
        name: (req as any).user.name || 'Customer',
        email: (req as any).user.email || '',
        // Use normalized phone (10 digits). Prefix with country code '977' for Khalti wallet prefill.
        phone: (userPhoneNormalized ? `977${userPhoneNormalized}` : (isSandbox ? '9779800000000' : ''))
      },
      // Store plan info in merchant_extra so we can retrieve it on callback
      merchant_extra: plan
    };

    console.log('[Khalti Initiate] Sending payload:', JSON.stringify(payload, null, 2));
    
    // Explicitly check for secret key as requested
    const secretKey = process.env.KHALTI_SECRET_KEY;
    console.log('[Khalti Debug] KHALTI_SECRET_KEY exists:', !!secretKey);

    if (!secretKey) {
      console.error('[Khalti Error] Missing KHALTI_SECRET_KEY in backend .env');
      return res.status(500).json({ message: 'Server configuration error. Payment gateway key is missing.' });
    }

    // --- API KEY NOTES ---
    // Sandbox keys from test-admin.khalti.com are 32-char hex strings (e.g. 09375a9b...)
    // This IS the valid sandbox format — Khalti's own docs use this format in their curl examples.
    // Production keys from admin.khalti.com use the 'live_secret_key_XXXX' prefix format.
    console.log(`[Khalti Debug] Key format: ${secretKey.length === 32 ? 'sandbox hex (valid)' : secretKey.startsWith('live_secret_key_') ? 'production live_secret_key (valid)' : 'unknown format'}`);
    console.log(`[Khalti Debug] NODE_ENV: ${process.env.NODE_ENV}`);

    const KHALTI_BASE_URL = getKhaltiBaseUrl(secretKey);
    console.log(`[Khalti Initiate] Using Endpoint: ${KHALTI_BASE_URL}/epayment/initiate/`);

    // --- RETRY MECHANISM ---
    let response: any;
    let retries = 0;
    const maxRetries = 2;

    while (retries <= maxRetries) {
      try {
        response = await axios.post(
          `${KHALTI_BASE_URL}/epayment/initiate/`,
          payload,
          {
            headers: {
              'Authorization': `Key ${secretKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 10000 // 10 second timeout
          }
        );
        break; // Success, exit retry loop
      } catch (error: any) {
        const status = error.response?.status;
        // Do NOT retry on 401 (Auth) or 400 (Bad Request) errors
        if (status === 401 || status === 400 || retries === maxRetries) {
          throw error;
        }
        console.warn(`[Khalti Initiate] Attempt ${retries + 1} failed. Retrying...`);
        retries++;
        await new Promise(resolve => setTimeout(resolve, 1000 * retries)); // Exponential backoff
      }
    }

    console.log('[Khalti Initiate] Success response:', response.data);

    // Return the payment_url and pidx to the frontend
    return res.json({
      success: true,
      payment_url: response.data.payment_url,
      pidx: response.data.pidx,
      expires_at: response.data.expires_at,
      expires_in: response.data.expires_in
    });

  } catch (error: any) {
    // Log the full error so we can see exactly what Khalti returned
    console.error('[Khalti Initiate] ❌ Request failed.');
    if (error.response) {
      console.error('[Khalti Initiate] HTTP Status:', error.response.status);
      console.error('[Khalti Initiate] Khalti Response Body:', JSON.stringify(error.response.data, null, 2));
      // Common 400 reasons from Khalti:
      //   { "amount": ["A valid integer is required."] }  → amount sent as string
      //   { "return_url": ["Enter a valid URL."] }        → URL is localhost (rejected by production)
      //   { "detail": "Invalid token.", "status_code": 401 } → wrong/legacy API key
      //   { "non_field_errors": [...] }                   → wrong endpoint or domain
    } else {
      console.error('[Khalti Initiate] Network/Timeout Error:', error.message);
      // If you see ENOTFOUND or ECONNREFUSED, the BASE URL is wrong (e.g. still pointing to a.khalti.com)
    }

    const status = error.response?.status || 500;
    // Build a descriptive error for the frontend
    const khaltiError = error.response?.data;
    const errorMessage =
      khaltiError?.detail ||
      khaltiError?.message ||
      (khaltiError ? JSON.stringify(khaltiError) : 'Failed to initiate Khalti payment');
    
    return res.status(status).json({
      message: errorMessage,
      khalti_error: khaltiError || null,
      network_error: !error.response ? error.message : undefined
    });
  }
};

/**
 * Step 2: Verify/Lookup payment after Khalti redirects back.
 * Frontend sends the pidx from the callback URL params.
 * Backend calls Khalti's lookup API to verify the payment.
 */
export const verifyKhaltiPayment = async (req: Request, res: Response) => {
  try {
    const { pidx, plan } = req.body;
    console.log('[Khalti Lookup] verifyKhaltiPayment called with body:', JSON.stringify(req.body));
    const userId = (req as any).user.userId;

    if (!pidx) {
      return res.status(400).json({ message: 'Missing pidx parameter' });
    }

    console.log('[Khalti Lookup] Verifying pidx:', pidx);

    // Call Khalti's lookup/verification API
    const secretKey = process.env.KHALTI_SECRET_KEY;
    if (!secretKey) throw new Error('Missing Khalti Secret Key');
    
    const KHALTI_BASE_URL = getKhaltiBaseUrl(secretKey);
    const response = await axios.post(
      `${KHALTI_BASE_URL}/epayment/lookup/`,
      { pidx },
      {
        headers: {
          'Authorization': `Key ${secretKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('[Khalti Lookup] Khalti lookup response:', JSON.stringify(response.data, null, 2));

    const { status, total_amount, transaction_id, purchase_order_id } = response.data;

    // Check if payment was completed
    if (status === 'Completed') {
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(startDate.getDate() + 30); // 30 days validity

      // Determine plan from request body or from purchase_order_name
      const subscriptionPlan = plan || 'Pro';

      // Find or create subscription
      const subscription = await Subscription.findOneAndUpdate({ ...((req as any).storeFilter || {}),  user: userId },
        {
          plan: subscriptionPlan,
          status: 'active',
          startDate,
          endDate,
          paymentMethod: 'khalti',
          transactionId: transaction_id || pidx,
          amount: total_amount / 100 // Convert from paisa to rupees
        },
        { upsert: true, new: true }
      );

      console.log('[Khalti Lookup] Subscription activated:', subscription);

      return res.json({
        success: true,
        message: 'Payment verified and subscription activated successfully',
        subscription
      });
    }

    if (status === 'Pending') {
      return res.status(202).json({
        success: false,
        message: 'Payment is still pending. Please wait and try again.',
        status
      });
    }

    if (status === 'User canceled') {
      return res.status(400).json({
        success: false,
        message: 'Payment was canceled by the user.',
        status
      });
    }

    // Any other status (Expired, Refunded, etc.)
    return res.status(400).json({
      success: false,
      message: `Payment verification failed. Status: ${status}`,
      details: response.data
    });

  } catch (error: any) {
    console.error('[Khalti Lookup] Error:', error.response?.data || error.message);
    return res.status(500).json({
      message: 'Server error during payment verification',
      error: error.response?.data || error.message
    });
  }
};

/**
 * Get current subscription status for the logged-in user.
 */
export const getSubscriptionStatus = async (req: Request, res: Response) => {
  try {
    if (!(req as any).user || !(req as any).user.userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    const userId = (req as any).user.userId;
    console.log('[Billing] getSubscriptionStatus called for user:', userId, 'storeFilter:', JSON.stringify((req as any).storeFilter || {}));
    let subscription = await Subscription.findOne({ ...((req as any).storeFilter || {}),  user: userId });

    if (!subscription) {
      // Create a default Free subscription
      subscription = await Subscription.create({
        user: userId,
        plan: 'Free',
        status: 'active',
        startDate: new Date(),
        endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 10)) // Arbitrary far future
      });
    }

    // Auto-check expiration for paid plans
    if (subscription.plan !== 'Free' && subscription.endDate < new Date()) {
      subscription.plan = 'Free';
      subscription.status = 'expired';
      await subscription.save();
    }

    return res.json({ subscription });
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};
