import { useState } from 'react';
import { Mail, ArrowLeft, Loader2, Copy, Check } from 'lucide-react';
import { forgotPassword } from '../lib/api';

interface ForgotPasswordProps {
  onSwitchToLogin: () => void;
  onSwitchToResetPassword: (token?: string) => void;
}

export function ForgotPassword({ onSwitchToLogin, onSwitchToResetPassword }: ForgotPasswordProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [testCode, setTestCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    if (testCode) {
      navigator.clipboard.writeText(testCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setSuccess(false);
    
    try {
      const response = await forgotPassword({ email });
      setSuccess(true);
      // For testing purposes without SMTP, the backend reveals the token in the response:
      if (response.testCode) {
        setTestCode(response.testCode);
        // Auto-navigate to the reset screen when running locally with test code
        setTimeout(() => onSwitchToResetPassword(response.testCode), 800);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to send reset link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-40 h-40 bg-yellow-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      <div className="absolute top-1/3 right-1/4 w-40 h-40 bg-green-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      <div className="absolute bottom-1/4 left-1/3 w-40 h-40 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 relative z-10" role="dialog" aria-modal="true" aria-label="Forgot password panel">
        
        <button 
          onClick={onSwitchToLogin}
          className="mb-6 flex items-center text-sm font-semibold text-gray-500 hover:text-gray-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
          aria-label="Back to login"
        >
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to login
        </button>

        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center mr-3">
              <span className="text-white font-bold text-lg">I</span>
            </div>
            <span className="text-2xl font-bold text-gray-800">Inventory MS</span>
          </div>
              <h1 className="text-xl font-bold text-gray-900 mb-2">Reset Password</h1>
              <p className="text-gray-600 text-sm">Enter your email to receive a 6-digit verification code via email</p>
        </div>

        {error && <div className="mb-6 p-3 bg-red-50 text-red-600 rounded-lg text-sm font-medium text-center border border-red-100">{error}</div>}
        
        {success ? (
          <div className="text-center space-y-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Reset code sent</h3>
            <p className="text-gray-500 text-sm">
              We sent a 6-digit verification code to <strong>{email}</strong>. Enter that code on the reset screen to continue.
            </p>

            {testCode && (
              <div className="mt-8 p-6 bg-gray-100 border-2 border-gray-300 rounded-2xl text-left shadow-lg">
                <div className="flex justify-between items-center mb-4">
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-widest">Developer Preview Token</p>
                  <button 
                    onClick={copyToClipboard}
                    className="p-2 hover:bg-white rounded-md transition-colors text-gray-400 hover:text-blue-600 border border-transparent hover:border-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    title="Copy token"
                    aria-label={copied ? 'Token copied' : 'Copy test token'}
                  >
                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <code className="block p-4 bg-white text-gray-800 rounded-xl text-xs break-all shadow-sm font-mono mb-6 border border-gray-200 leading-relaxed">
                  {testCode}
                </code>
                <button
                  onClick={() => onSwitchToResetPassword(testCode || undefined)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold transition-all shadow-md hover:shadow-lg active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  aria-label="Proceed to reset password screen"
                >
                  Proceed to Reset Screen
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Your email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  aria-label="Email address"
                  className="w-full pl-10 pr-3 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-800"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-500 hover:bg-green-600 text-white py-3 rounded-lg font-semibold transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
              aria-label="Send reset link"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
