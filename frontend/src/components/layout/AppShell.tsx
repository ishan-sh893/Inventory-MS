import { useEffect, useState, type ReactNode } from 'react';
import { Sidebar } from '../Sidebar';
import { AppTopNav } from './AppTopNav';
import { useAuth } from '../../contexts/AuthContext';
import { getLowStockProducts } from '../../lib/api';

export interface AppShellProps {
  children: ReactNode;
  onLogout: () => void;
  /** When set, skips fetching alert count for the notification bell */
  notificationCount?: number;
}

export function AppShell({ children, onLogout, notificationCount: notificationCountProp }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { token, authVersion } = useAuth();
  const [fetchedAlertCount, setFetchedAlertCount] = useState(0);

  useEffect(() => {
    if (notificationCountProp != null) return;
    let cancelled = false;
    getLowStockProducts(1, 1)
      .then((s) => {
        if (cancelled) return;
        const low = typeof s.total === 'number' ? s.total : 0;
        setFetchedAlertCount(Math.min(99, low));
      })
      .catch(() => {
        if (!cancelled) setFetchedAlertCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [token, authVersion, notificationCountProp]);

  const notificationCount = notificationCountProp ?? fetchedAlertCount;

  return (
    <div className="flex min-h-screen bg-background text-foreground antialiased">
      <Sidebar
        onLogout={onLogout}
        mobileOpen={mobileNavOpen}
        onMobileOpenChange={setMobileNavOpen}
      />
      <div className="flex min-w-0 flex-1 flex-col pt-14 sm:pt-16 lg:ml-64">
        <AppTopNav
          onMenuClick={() => setMobileNavOpen(true)}
          onLogout={onLogout}
          notificationCount={notificationCount}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
