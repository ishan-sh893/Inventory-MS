import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface RouteGuardProps {
  children: ReactNode;
}

/**
 * Redirects to /login if not authenticated.
 * Used for protected routes like /dashboard.
 */
export function ProtectedRoute({ children }: RouteGuardProps) {
  const { isAuthenticated, isLoading } = useAuth();

  // While auth is loading, show loading spinner
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50/50 dark:bg-gray-900/10">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-t-[#5A67D8] border-[#5A67D8]/20 rounded-full animate-spin mb-4"></div>
          <p className="text-gray-500 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

/**
 * Redirects to /dashboard if already authenticated.
 * Used for public routes like /login and /signup.
 */
export function PublicRoute({ children }: RouteGuardProps) {
  const { isAuthenticated, isLoading } = useAuth();

  // While auth is loading, show loading spinner
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50/50 dark:bg-gray-900/10">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-t-[#5A67D8] border-[#5A67D8]/20 rounded-full animate-spin mb-4"></div>
          <p className="text-gray-500 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
