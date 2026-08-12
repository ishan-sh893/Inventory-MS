import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useAuth } from './contexts/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { Dashboard } from './components/Dashboard';
import { Products } from './components/Products';
import { Categories } from './components/Categories';
import { Orders } from './components/Orders';
import OrderDetails from './components/OrderDetails';
import { Suppliers } from './components/Suppliers';
import { SupplierDetail } from './components/SupplierDetail';
import { Users } from './components/Users';
import { Purchases } from './components/Purchases';
import { Sales } from './components/Sales';
import { Profile } from './components/Profile';
import { Login } from './components/Login';
import { SignUp } from './components/SignUp';
import { ForgotPassword } from './components/ForgotPassword';
import { ResetPassword } from './components/ResetPassword';
import { InventoryReport } from './components/InventoryReport';
import { ActivityLogs } from './components/ActivityLogs';
import { StockLedger } from './components/StockLedger';
import { RequireRole } from './components/auth/RequireRole';
import { ProtectedRoute, PublicRoute } from './components/auth/RouteGuards';
import Chatbot from './components/Chatbot';
import { Notifications } from './components/Notifications';
import { Billing } from './components/Billing';
import { KhaltiCallback } from './components/KhaltiCallback';
import { Stores } from './components/Stores';
import { StoreDetail } from './components/StoreDetail';
import { useNavigate } from 'react-router-dom';

function AuthRoutes() {
  const { login } = useAuth();
  const navigate = useNavigate();

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login
              onLogin={login}
              onSwitchToSignup={() => navigate('/signup')}
              onSwitchToForgotPassword={() => navigate('/forgot-password')}
            />
          </PublicRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicRoute>
            <SignUp onSwitchToLogin={() => navigate('/login')} />
          </PublicRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicRoute>
            <ForgotPassword
              onSwitchToLogin={() => navigate('/login')}
              onSwitchToResetPassword={() => navigate('/reset-password')}
            />
          </PublicRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicRoute>
            <ResetPassword onSwitchToLogin={() => navigate('/login')} />
          </PublicRoute>
        }
      />
      <Route
        path="*"
        element={
          <ProtectedRoute>
            <AppRoutes />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

function AppRoutes() {
  const { logout } = useAuth();
  
  return (
    <AppShell onLogout={logout}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/products" element={<Products />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<OrderDetails />} />
        <Route path="/stores" element={<RequireRole roles={['admin', 'store']}><Stores /></RequireRole>} />
        <Route path="/stores/:id" element={<RequireRole roles={['admin', 'store']}><StoreDetail /></RequireRole>} />
        <Route path="/purchases" element={<RequireRole roles={['admin', 'store']}><Purchases /></RequireRole>} />
        <Route path="/sales" element={<RequireRole roles={['admin', 'store']}><Sales /></RequireRole>} />
        <Route path="/suppliers" element={<RequireRole roles={['admin', 'store']}><Suppliers /></RequireRole>} />
        <Route path="/suppliers/:id" element={<RequireRole roles={['admin', 'store']}><SupplierDetail /></RequireRole>} />
        <Route
          path="/users"
          element={
            <RequireRole roles="admin">
              <Users />
            </RequireRole>
          }
        />
        <Route
          path="/activity-logs"
          element={
            <RequireRole roles="admin">
              <ActivityLogs />
            </RequireRole>
          }
        />
        <Route
          path="/stock-ledger"
          element={
            <RequireRole roles="admin">
              <StockLedger />
            </RequireRole>
          }
        />
        <Route path="/profile" element={<Profile />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/billing" element={<RequireRole roles={['admin', 'store']}><Billing /></RequireRole>} />
        <Route path="/billing/khalti-callback" element={<RequireRole roles={['admin', 'store']}><KhaltiCallback /></RequireRole>} />
        <Route path="/inventory-report" element={<InventoryReport />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Router>
      <>
        <Routes>
          {/* Public routes */}
          <Route
            path="/login"
            element={
              <PublicRoute>
                <AuthWrapper component="login" />
              </PublicRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicRoute>
                <AuthWrapper component="signup" />
              </PublicRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicRoute>
                <AuthWrapper component="forgot-password" />
              </PublicRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicRoute>
                <AuthWrapper component="reset-password" />
              </PublicRoute>
            }
          />

          {/* Root redirect */}
          <Route 
            path="/" 
            element={
              isAuthenticated ? 
              <Navigate to="/dashboard" replace /> : 
              <Navigate to="/login" replace />
            } 
          />

          {/* Protected routes */}
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <AuthenticatedApp />
              </ProtectedRoute>
            }
          />
        </Routes>
        <Toaster position="top-right" richColors />
      </>
    </Router>
  );
}

function AuthWrapper({ component }: { component: 'login' | 'signup' | 'forgot-password' | 'reset-password' }) {
  const { login } = useAuth();
  const navigate = useNavigate();

  if (component === 'login') {
    return (
      <Login
        onLogin={login}
        onSwitchToSignup={() => navigate('/signup')}
        onSwitchToForgotPassword={() => navigate('/forgot-password')}
      />
    );
  }
  if (component === 'signup') {
    return <SignUp onSwitchToLogin={() => navigate('/login')} />;
  }
  if (component === 'forgot-password') {
    return (
      <ForgotPassword
        onSwitchToLogin={() => navigate('/login')}
        onSwitchToResetPassword={() => navigate('/reset-password')}
      />
    );
  }
  return <ResetPassword onSwitchToLogin={() => navigate('/login')} />;
}

function AuthenticatedApp() {
  const { logout } = useAuth();
  
  return (
    <>
      <AppShell onLogout={logout}>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetails />} />
          <Route path="/stores" element={<RequireRole roles={['admin', 'store']}><Stores /></RequireRole>} />
          <Route path="/stores/:id" element={<RequireRole roles={['admin', 'store']}><StoreDetail /></RequireRole>} />
          <Route path="/purchases" element={<RequireRole roles={['admin', 'store']}><Purchases /></RequireRole>} />
          <Route path="/sales" element={<RequireRole roles={['admin', 'store']}><Sales /></RequireRole>} />
          <Route path="/suppliers" element={<RequireRole roles={['admin', 'store']}><Suppliers /></RequireRole>} />
          <Route path="/suppliers/:id" element={<RequireRole roles={['admin', 'store']}><SupplierDetail /></RequireRole>} />
          <Route
            path="/users"
            element={
              <RequireRole roles="admin">
                <Users />
              </RequireRole>
            }
          />
          <Route
            path="/activity-logs"
            element={
              <RequireRole roles="admin">
                <ActivityLogs />
              </RequireRole>
            }
          />
          <Route
            path="/stock-ledger"
            element={
              <RequireRole roles="admin">
                <StockLedger />
              </RequireRole>
            }
          />
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/billing" element={<RequireRole roles={['admin', 'store']}><Billing /></RequireRole>} />
          <Route path="/billing/khalti-callback" element={<RequireRole roles={['admin', 'store']}><KhaltiCallback /></RequireRole>} />
          <Route path="/inventory-report" element={<InventoryReport />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AppShell>
      <Chatbot />
    </>
  );
}