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
  const { isAuthenticated } = useAuth();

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
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
