import React, { useState, useEffect } from 'react';
import { CreditCard, CheckCircle, Loader2, Crown, Zap, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import axiosInstance from '../services/axios';

export const Billing: React.FC = () => {
  const [currentPlan, setCurrentPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [initiatingPlan, setInitiatingPlan] = useState<string | null>(null);

  useEffect(() => {
    fetchSubscription();
  }, []);

  const fetchSubscription = async () => {
    try {
      const { data } = await axiosInstance.get('/billing/status');
      setCurrentPlan(data.subscription);
    } catch (error) {
      console.error('Failed to fetch subscription', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * KPG-2 ePayment Flow:
   * 1. Call our backend /api/billing/initiate-khalti (via axiosInstance with auto-auth)
   * 2. Backend calls Khalti's initiate API with the secret key
   * 3. Backend returns payment_url
   * 4. We redirect the user to that payment_url
   * 5. After payment, Khalti redirects user back to our /billing/khalti-callback
   * 6. KhaltiCallback component handles verification
   */
  const handleKhaltiPayment = async (planName: string, priceInPaisa: number) => {
    try {
      setInitiatingPlan(planName);
      
      // Save the plan name so KhaltiCallback can read it after redirect
      localStorage.setItem('khalti_pending_plan', planName);

      const reqPayload = { plan: planName, amount: priceInPaisa };
      console.log('[Billing] Initiating Khalti payment, request payload:', reqPayload);
      const { data } = await axiosInstance.post('/billing/initiate-khalti', reqPayload);

      if (data.payment_url) {
        toast.success('Redirecting to Khalti payment...');
        // Redirect user to Khalti's payment page
        window.location.href = data.payment_url;
      } else {
        toast.error(data.message || 'Failed to initiate payment');
        console.error('Initiate error:', data);
        setInitiatingPlan(null);
      }
    } catch (error: any) {
      console.error('Payment initiation error:', error);
      toast.error(error.response?.data?.message || 'Failed to connect to payment server');
      setInitiatingPlan(null);
    }
  };

  const plans = [
    {
      name: 'Free',
      price: 0,
      icon: <Zap className="w-8 h-8 text-gray-500 dark:text-slate-400" />,
      features: ['Basic Inventory', 'Up to 50 Products', 'Community Support'],
      active: currentPlan?.plan === 'Free',
      color: 'gray'
    },
    {
      name: 'Pro',
      price: 1500, // Rs. 1500
      icon: <Crown className="w-8 h-8 text-indigo-500 dark:text-indigo-400" />,
      features: ['Unlimited Products', 'Advanced Reporting', 'Priority Support', 'Export CSV'],
      active: currentPlan?.plan === 'Pro',
      color: 'indigo',
      popular: true
    },
    {
      name: 'Business',
      price: 3000, // Rs. 3000
      icon: <Building2 className="w-8 h-8 text-purple-500 dark:text-purple-400" />,
      features: ['All Pro Features', 'Multi-user Access', 'API Access', 'Dedicated Account Manager', 'Custom Reports'],
      active: currentPlan?.plan === 'Business',
      color: 'purple'
    }
  ];

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center space-y-3">
          <Loader2 className="w-8 h-8 text-indigo-600 dark:text-indigo-400 animate-spin" />
          <p className="text-gray-500 dark:text-slate-400">Loading subscription details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 flex items-center">
          <CreditCard className="w-8 h-8 mr-3 text-indigo-600 dark:text-indigo-400" />
          Billing & Subscription
        </h1>
        <p className="mt-2 text-gray-600 dark:text-slate-400">Manage your current subscription and payment methods.</p>
      </div>

      {/* Current Plan Card */}
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-100 p-6 mb-10">
        <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-slate-200">Current Plan</h2>
        {currentPlan ? (
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg border border-indigo-100 dark:border-indigo-800/50">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{currentPlan.plan} Plan</span>
                {currentPlan.status === 'active' && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200">
                    Active
                  </span>
                )}
                {currentPlan.status === 'expired' && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200">
                    Expired
                  </span>
                )}
              </div>
              {currentPlan.plan !== 'Free' && (
                <p className="text-sm text-gray-600 dark:text-slate-400 mt-1">
                  Valid until: <span className="font-medium text-gray-900 dark:text-gray-100">{new Date(currentPlan.endDate).toLocaleDateString()}</span>
                </p>
              )}
              {currentPlan.paymentMethod === 'khalti' && currentPlan.transactionId && (
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                  Transaction ID: {currentPlan.transactionId}
                </p>
              )}
            </div>
            {currentPlan.plan !== 'Free' && (
              <div className="mt-4 md:mt-0">
                <button
                  onClick={() => {
                    const planDetails = plans.find(p => p.name === currentPlan.plan);
                    if (planDetails) handleKhaltiPayment(currentPlan.plan, planDetails.price * 100);
                  }}
                  disabled={initiatingPlan !== null}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {initiatingPlan === currentPlan.plan ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Redirecting...
                    </>
                  ) : (
                    'Renew Plan'
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-500 dark:text-slate-400 italic">No subscription record found.</p>
        )}
      </div>

      {/* Upgrade Plans */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-center text-gray-900 dark:text-gray-100 mb-2">Upgrade Your Plan</h2>
        <p className="text-center text-gray-600 dark:text-slate-400 mb-8">Choose the right plan for your business needs.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`bg-white dark:bg-gray-900 rounded-2xl shadow-sm border p-8 flex flex-col relative ${
              plan.active ? 'border-indigo-500 ring-2 ring-indigo-500 ring-opacity-50' : 'border-gray-200 dark:border-gray-700 hover:border-indigo-300'
            } transition-all duration-200`}
          >
            {plan.active && (
              <div className="absolute top-0 right-0 bg-indigo-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-xl">
                CURRENT
              </div>
            )}
            {plan.popular && !plan.active && (
              <div className="absolute top-0 right-0 bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-xl">
                POPULAR
              </div>
            )}

            <div className="mb-4">{plan.icon}</div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">{plan.name}</h3>
            <div className="mb-6">
              <span className="text-4xl font-extrabold text-gray-900 dark:text-gray-100">Rs. {plan.price}</span>
              <span className="text-gray-500 dark:text-slate-400 font-medium">/month</span>
            </div>

            <ul className="mb-8 space-y-4 flex-1">
              {plan.features.map((feature, i) => (
                <li key={i} className="flex items-start">
                  <CheckCircle className="w-5 h-5 text-green-500 dark:text-green-400 mr-3 shrink-0" />
                  <span className="text-gray-700 dark:text-slate-300">{feature}</span>
                </li>
              ))}
            </ul>

            {plan.active ? (
              <button
                disabled
                className="w-full py-3 px-4 rounded-lg font-bold text-sm text-center bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-400 cursor-not-allowed"
              >
                Current Plan
              </button>
            ) : plan.price === 0 ? (
              <button
                disabled
                className="w-full py-3 px-4 rounded-lg font-bold text-sm text-center bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-slate-200 cursor-not-allowed"
              >
                Free Plan
              </button>
            ) : (
              <button
                onClick={() => handleKhaltiPayment(plan.name, plan.price * 100)}
                disabled={initiatingPlan !== null}
                className="w-full py-3 px-4 rounded-lg font-bold text-sm text-center transition-colors bg-indigo-600 hover:bg-indigo-700 text-white shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {initiatingPlan === plan.name ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Redirecting to Khalti...
                  </>
                ) : (
                  'Pay with Khalti'
                )}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Test Mode Info */}
      {/* <div className="mt-10 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-xl p-5">
        <h3 className="font-semibold text-amber-800 dark:text-amber-200 mb-2">🧪 Test Mode Active</h3>
        <p className="text-sm text-amber-700 dark:text-amber-300 mb-2">
          Khalti payments are running in sandbox mode. Use these test credentials:
        </p>
        <div className="grid sm:grid-cols-3 gap-3 text-sm">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-3 border border-amber-100 dark:border-amber-800/50">
            <span className="font-medium text-gray-700 dark:text-slate-300">Khalti ID:</span>
            <span className="ml-2 font-mono text-gray-900 dark:text-gray-100">9800000000</span>
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-lg p-3 border border-amber-100 dark:border-amber-800/50">
            <span className="font-medium text-gray-700 dark:text-slate-300">MPIN:</span>
            <span className="ml-2 font-mono text-gray-900 dark:text-gray-100">1111</span>
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-lg p-3 border border-amber-100 dark:border-amber-800/50">
            <span className="font-medium text-gray-700 dark:text-slate-300">OTP:</span>
            <span className="ml-2 font-mono text-gray-900 dark:text-gray-100">987654</span>
          </div>
        </div>
      </div> */}
    </div>
  );
};

