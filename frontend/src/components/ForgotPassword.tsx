import { useState } from 'react';
import { Mail, ArrowLeft, Loader2 } from 'lucide-react';
import { requestPasswordReset } from '../lib/api';

interface ForgotPasswordProps {
  onSwitchToLogin: () => void;
  onSwitchToResetPassword: () => void;
}

export function ForgotPassword({ onSwitchToLogin, onSwitchToResetPassword }: ForgotPasswordProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setSuccess(false);
    
    try {
      const response = await requestPasswordReset({ email });
      if (response.success) {
        setSuccess(true);
        // Code is sent via email only - user will receive it and enter it manually
        // Automatically proceed to verification screen after 2 seconds
        setTimeout(() => {
          onSwitchToResetPassword();
        }, 2000);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to send reset code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-40 h-40 bg-yellow-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      <div className="absolute top-1/3 right-1/4 w-40 h-40 bg-green-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      <div className="absolute bottom-1/4 left-1/3 w-40 h-40 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-8 relative z-10" role="dialog" aria-modal="true" aria-label="Forgot password panel">
        
        <button 
          onClick={onSwitchToLogin}
          className="mb-6 flex items-center text-sm font-semibold text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
          aria-label="Back to login"
        >
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to login
        </button>

        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center mr-3">
              <span className="text-white font-bold text-lg">I</span>
            </div>
            <span className="text-2xl font-bold text-gray-800 dark:text-slate-200">Inventory MS</span>
          </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">Reset Password</h1>
              <p className="text-gray-600 dark:text-slate-400 text-sm">Enter your email to receive a 6-digit verification code via email</p>
        </div>

        {error && <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg text-sm font-medium text-center border border-red-100 dark:border-red-800/50">{error}</div>}
        
        {success ? (
          <div className="text-center space-y-6">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-green-600 dark:text-green-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Check your email</h3>
            <p className="text-gray-500 dark:text-slate-400 text-sm">
              We sent a 6-digit verification code to <strong>{email}</strong>. 
              <br />
              <br />
              Check your inbox (and spam folder) and enter the code on the next screen.
            </p>
            <div className="text-xs text-gray-400 dark:text-slate-400 mt-4">
              Redirecting in 2 seconds...
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-slate-400 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your-email@example.com"
                  required
                  aria-label="Email address"
                  className="w-full pl-10 pr-3 py-3 rounded-lg border border-gray-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-900 text-gray-800 dark:text-slate-200"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white py-3 rounded-lg font-semibold transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              aria-label="Send verification code"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Code'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

