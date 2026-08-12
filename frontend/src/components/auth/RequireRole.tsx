import type { ReactElement } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

type RequireRoleProps = {
  roles: string | string[];
  children: ReactElement;
};

/**
 * Client-side guard aligned with server `requireRole` — always enforce permissions on the API.
 */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const allowed = Array.isArray(roles) ? roles : [roles];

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
  if (!user || !allowed.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
