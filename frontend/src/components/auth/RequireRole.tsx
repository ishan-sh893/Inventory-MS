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
  const { user, isAuthenticated } = useAuth();
  const allowed = Array.isArray(roles) ? roles : [roles];

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!user || !allowed.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
