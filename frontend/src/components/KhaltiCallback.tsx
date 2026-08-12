import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import axiosInstance from '../services/axios';

/**
 * KhaltiCallback handles the redirect from Khalti after payment.
 * Khalti redirects to: /billing/khalti-callback?pidx=xxx&status=Completed&transaction_id=xxx&amount=xxx...
 * This component reads those params and verifies via our backend using axiosInstance (auto-auth).
 */
export const KhaltiCallback: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'failed' | 'canceled'>('loading');
  const [message, setMessage] = useState('Verifying your payment...');
  const [subscriptionDetails, setSubscriptionDetails] = useState<any>(null);

  useEffect(() => {
    const pidx = searchParams.get('pidx');
    const paymentStatus = searchParams.get('status');
    const purchaseOrderName = searchParams.get('purchase_order_name');

    console.log('[KhaltiCallback] Params:', {
      pidx, paymentStatus, purchaseOrderName
    });

    // If user canceled
    if (paymentStatus === 'User canceled') {
      setStatus('canceled');
      setMessage('You canceled the payment. No charges were made.');
      return;
    }

    // If no pidx, something went wrong
    if (!pidx) {
      setStatus('failed');
      setMessage('Invalid callback: Missing payment identifier (pidx).');
      return;
    }

    // Determine plan from purchase_order_name
    let plan = 'Pro'; // default
    if (purchaseOrderName) {
      if (purchaseOrderName.toLowerCase().includes('business')) plan = 'Business';
      else if (purchaseOrderName.toLowerCase().includes('pro')) plan = 'Pro';
    }

    // Also try to read from localStorage (set before redirect)
    const savedPlan = localStorage.getItem('khalti_pending_plan');
    if (savedPlan) {
      plan = savedPlan;
      localStorage.removeItem('khalti_pending_plan');
    }

    // Verify payment with backend
    verifyPayment(pidx, plan);
  }, [searchParams]);

  const verifyPayment = async (pidx: string, plan: string) => {
    try {
      const reqPayload = { pidx, plan };
      console.log('[KhaltiCallback] Sending verify request to backend:', reqPayload);
      const { data, status: httpStatus } = await axiosInstance.post('/billing/verify-khalti', reqPayload);

      if (data.success) {
        setStatus('success');
        setMessage('Payment verified successfully! Your subscription is now active.');
        setSubscriptionDetails(data.subscription);
        toast.success('Subscription activated!');
      } else {
        setStatus('failed');
        setMessage(data.message || 'Payment verification failed.');
        toast.error(data.message || 'Payment verification failed');
      }
    } catch (error: any) {
      console.error('[KhaltiCallback] Verify error:', error);
      console.error('[KhaltiCallback] Error response data:', error.response?.data);
      
      if (error.response?.status === 202) {
        // Pending — retry after 3 seconds
        setStatus('loading');
        setMessage('Payment is still being processed. Please wait a moment...');
        setTimeout(() => verifyPayment(pidx, plan), 3000);
        return;
      }

      setStatus('failed');
      setMessage(error.response?.data?.message || 'Server error during payment verification. Please contact support.');
      toast.error('Payment verification failed');
    }
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 p-8 text-center">
        {/* Status Icon */}
        <div className="mb-6">
          {status === 'loading' && (
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-indigo-50 dark:bg-indigo-900/30">
              <Loader2 className="w-10 h-10 text-indigo-600 dark:text-indigo-400 animate-spin" />
            </div>
          )}
          {status === 'success' && (
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-50 dark:bg-green-900/30">
              <CheckCircle className="w-10 h-10 text-green-600 dark:text-green-400" />
            </div>
          )}
          {status === 'failed' && (
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-50 dark:bg-red-900/30">
              <XCircle className="w-10 h-10 text-red-600 dark:text-red-400" />
            </div>
          )}
          {status === 'canceled' && (
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-yellow-50 dark:bg-yellow-900/30">
              <AlertCircle className="w-10 h-10 text-yellow-600 dark:text-yellow-400" />
            </div>
          )}
        </div>

        {/* Status Title */}
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
          {status === 'loading' && 'Processing Payment...'}
          {status === 'success' && 'Payment Successful!'}
          {status === 'failed' && 'Payment Failed'}
          {status === 'canceled' && 'Payment Canceled'}
        </h2>

        {/* Message */}
        <p className="text-gray-600 dark:text-slate-400 mb-6">{message}</p>

        {/* Subscription Details on Success */}
        {status === 'success' && subscriptionDetails && (
          <div className="bg-green-50 dark:bg-green-900/30 border border-green-100 dark:border-green-800/50 rounded-xl p-4 mb-6 text-left">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600 dark:text-slate-400">Plan:</span>
                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{subscriptionDetails.plan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600 dark:text-slate-400">Status:</span>
                <span className="text-sm font-semibold text-green-700 dark:text-green-300 capitalize">{subscriptionDetails.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600 dark:text-slate-400">Valid Until:</span>
                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {new Date(subscriptionDetails.endDate).toLocaleDateString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600 dark:text-slate-400">Amount:</span>
                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">Rs. {subscriptionDetails.amount}</span>
              </div>
            </div>
          </div>
        )}

        {/* Action Button */}
        <button
          onClick={() => navigate('/billing')}
          className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold transition-colors shadow-sm"
        >
          {status === 'success' ? 'Go to Billing' : 'Back to Billing'}
        </button>
      </div>
    </div>
  );
};

export default KhaltiCallback;

