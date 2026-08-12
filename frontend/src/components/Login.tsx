import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Loader2, User } from 'lucide-react';
import { Button } from './ui/button';
import { login } from '../lib/api';

interface LoginProps {
  onLogin: (token: string, options?: { user?: { id: string; name: string; email: string; role: string } }) => void;
  onSwitchToSignup: () => void;
  onSwitchToForgotPassword: () => void;
}

export function Login({ onLogin, onSwitchToSignup, onSwitchToForgotPassword }: LoginProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      console.log('Attempting login for:', email);
      const res = await login({ email, password }) as {
        token: string;
        user?: { id: string; name: string; email: string; role: string };
      };
      console.log('Login successful:', res.user?.email);
      // Server will set httpOnly refresh cookie; store access token in memory only
      onLogin(res.token, { user: res.user });
    } catch (err: any) {
      console.error('Login failed:', err);
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-40 h-40 bg-yellow-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      <div className="absolute top-1/3 right-1/4 w-40 h-40 bg-green-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      <div className="absolute bottom-1/4 left-1/3 w-40 h-40 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl opacity-80 animate-pulse"></div>
      
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-8 relative z-10">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center mr-3">
              <span className="text-white font-bold text-lg">I</span>
            </div>
            <span className="text-2xl font-bold text-gray-800 dark:text-slate-200">Inventory MS</span>
          </div>
          <h2 className="text-xl text-gray-600 dark:text-slate-400 font-medium">Good to see you again</h2>
        </div>

        {error && <div className="mb-4 text-sm text-red-600 dark:text-red-400 font-medium text-center bg-red-50 dark:bg-red-900/30 rounded-lg py-2 px-3">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Your email</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-slate-400 pointer-events-none" />
              <input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                autoComplete="email"
                required
                className="w-full pl-10 pr-3 py-3 rounded-lg border border-gray-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white dark:bg-gray-900 text-gray-800 dark:text-slate-200"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Your password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-slate-400 pointer-events-none" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
                className="w-full pl-10 pr-10 py-3 rounded-lg border border-gray-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white dark:bg-gray-900 text-gray-800 dark:text-slate-200"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:text-slate-400 focus:outline-none"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg font-semibold bg-green-500 hover:bg-green-600 text-white py-3 text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-md hover:shadow-lg"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Sign in'}
          </button>
        </form>

        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-center">
            <span className="text-gray-600 dark:text-slate-400 text-sm">Don't have an account?</span>
            <button
              onClick={onSwitchToSignup}
              style={{ backgroundColor: '#eab308', color: 'white', marginLeft: '8px', padding: '8px 16px', borderRadius: '8px', fontSize: '14px', fontWeight: '500', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
              className="hover:scale-105 transition-transform duration-200"
            >
              Sign up
            </button>
          </div>
          
          <div className="text-center">
            <button 
              type="button" 
              onClick={onSwitchToForgotPassword}
              className="px-4 py-2 text-blue-500 dark:text-blue-400 text-sm font-medium border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:bg-blue-900/30 hover:border-blue-300 hover:text-blue-600 dark:text-blue-400 transition-all duration-200"
            >
              Forgot password?
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

