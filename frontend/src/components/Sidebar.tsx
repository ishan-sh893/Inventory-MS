import {
  Home,
  Package,
  Grid,
  ShoppingCart,
  Truck,
  Users,
  User,
  LogOut,
  TrendingUp,
  Archive,
  BarChart3,
  ScrollText,
  BookMarked,
  X,
  CreditCard,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/button';
import { cn } from './ui/utils';

interface SidebarProps {
  onLogout: () => void;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
}

export function Sidebar({ onLogout, mobileOpen = false, onMobileOpenChange }: SidebarProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const menuItems = [
    { path: '/dashboard', label: 'Dashboard', icon: Home },
    { path: '/products', label: 'Products', icon: Package },
    { path: '/categories', label: 'Categories', icon: Grid },
    { path: '/orders', label: 'Orders', icon: ShoppingCart },
    { path: '/purchases', label: 'Purchases', icon: Archive },
    { path: '/sales', label: 'Sales', icon: TrendingUp },
    { path: '/suppliers', label: 'Suppliers', icon: Truck },
    { path: '/inventory-report', label: 'Inventory Report', icon: BarChart3 },
    { path: '/activity-logs', label: 'Activity log', icon: ScrollText, role: 'admin' },
    { path: '/stock-ledger', label: 'Stock ledger', icon: BookMarked, role: 'admin' },
    { path: '/users', label: 'Users', icon: Users, role: 'admin' },
    { path: '/billing', label: 'Billing & Plan', icon: CreditCard },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  const filteredItems = menuItems.filter((item) => !item.role || item.role === user?.role);

  const handleLogout = () => {
    onLogout();
    navigate('/');
    onMobileOpenChange?.(false);
  };

  const closeMobile = () => onMobileOpenChange?.(false);

  const asideClass = cn(
    'flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground',
    'fixed inset-y-0 left-0 z-50 transition-transform duration-300 ease-out lg:static lg:translate-x-0',
    mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full lg:translate-x-0',
  );

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm transition-opacity lg:hidden"
          aria-label="Close menu"
          onClick={closeMobile}
        />
      )}

      <aside className={asideClass}>
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4 lg:h-16">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <BarChart3 className="size-[18px]" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight">Inventory</p>
              <p className="truncate text-xs text-muted-foreground">Management</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 lg:hidden"
            onClick={closeMobile}
            aria-label="Close navigation"
          >
            <X className="size-4" />
          </Button>
        </div>

        {user && (
          <div className="mx-3 mt-4 rounded-lg border border-sidebar-border bg-sidebar-accent/50 px-3 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary/15 text-xs font-semibold text-sidebar-primary">
                {user.name ? user.name[0].toUpperCase() : 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user.name || 'User'}</p>
                <p className="truncate text-xs capitalize text-muted-foreground">{user.role || 'staff'}</p>
              </div>
            </div>
          </div>
        )}

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Menu</p>
          {filteredItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={closeMobile}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                  )
                }
              >
                <Icon className="size-[18px] shrink-0 opacity-90" strokeWidth={2} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="size-[18px] shrink-0" strokeWidth={2} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
