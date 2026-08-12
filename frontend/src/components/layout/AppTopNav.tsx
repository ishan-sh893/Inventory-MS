import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, User, AlertTriangle, Clock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { cn } from '../ui/utils';
import { useNotificationSummary } from '../../hooks/useNotificationSummary';
import { formatCurrency } from '../../utils/formatCurrency';
import { ThemeToggle } from '../ThemeToggle';

export interface AppTopNavProps {
  onMenuClick: () => void;
  onLogout: () => void;
  notificationCount?: number;
}

const formatRelativeTimeShort = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) return 'Just now';
  
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return `1d ago`;
  if (diffInDays < 30) return `${diffInDays}d ago`;
  
  return date.toLocaleDateString();
};

export function AppTopNav({ onMenuClick, onLogout }: AppTopNavProps) {
  const { user } = useAuth();
  const { data: summary } = useNotificationSummary();
  const [readIds, setReadIds] = useState<Set<string>>(new Set());

  const unreadLowStock = summary?.lowStockItems?.filter(i => !readIds.has(i.id)).length || 0;
  const unreadOrders = summary?.pendingOrderItems?.filter(o => !readIds.has(o.id)).length || 0;
  const unreadTotal = unreadLowStock + unreadOrders;

  const initials =
    user?.name
      ?.split(/\s+/)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';

  const markAsRead = (id: string) => {
    setReadIds(prev => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const markAllAsRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const next = new Set(readIds);
    summary?.lowStockItems?.forEach(i => next.add(i.id));
    summary?.pendingOrderItems?.forEach(o => next.add(o.id));
    setReadIds(next);
  };

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card/80 px-3 backdrop-blur-md sm:h-16 sm:gap-4 sm:px-6',
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </Button>

      {/* Logo in Top Nav */}
      <div className="flex items-center gap-3 ml-2 lg:ml-0">
        <div className="flex size-8 sm:size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4 sm:size-[18px]"
          >
            <path d="M3 3v18h18" />
            <path d="m19 9-5 5-4-4-3 3" />
          </svg>
        </div>
        <div className="hidden sm:block min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight leading-tight">Inventory</p>
          <p className="truncate text-xs text-muted-foreground leading-tight">Management</p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-end gap-1 sm:gap-2">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Notifications"
            >
              <Bell className="size-5" />
              {unreadTotal > 0 && (
                <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground shadow-sm">
                  {unreadTotal > 9 ? '9+' : unreadTotal}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[360px] p-0 overflow-hidden rounded-xl border border-border/80 shadow-lg">
            <div className="flex items-center justify-between p-3.5 border-b border-border bg-muted/20">
              <span className="text-[15px] font-bold text-foreground">Notifications</span>
              {unreadTotal > 0 && (
                <button 
                  onClick={markAllAsRead} 
                  className="text-[12px] font-semibold text-primary hover:text-primary/80 transition-colors"
                >
                  Mark all as read
                </button>
              )}
            </div>
            
            <div className="max-h-[400px] overflow-y-auto overflow-x-hidden flex flex-col bg-background">
              {/* Low Stock Section */}
              <div className="py-2">
                <div className="px-4 py-1.5 flex items-center gap-2 text-[12px] font-bold text-foreground uppercase tracking-wider">
                  <AlertTriangle className="size-3.5 text-amber-500 dark:text-amber-400" />
                  Low Stock Alerts
                </div>
                <div className="flex flex-col">
                  {summary?.lowStockItems?.length ? (
                    summary.lowStockItems.map(item => {
                       const isRead = readIds.has(item.id);
                       return (
                         <DropdownMenuItem asChild key={item.id} className="p-0 cursor-pointer focus:bg-transparent rounded-none">
                            <Link 
                              to="/products"
                              onClick={() => markAsRead(item.id)}
                              className={cn(
                                "flex items-start gap-3 p-3.5 hover:bg-muted/60 transition-colors",
                                !isRead ? "bg-amber-50 dark:bg-amber-900/50 dark:bg-amber-900/10" : ""
                              )}
                            >
                               <div className={cn("mt-0.5 shrink-0", !isRead ? "text-amber-500 dark:text-amber-400" : "text-muted-foreground")}>
                                 <AlertTriangle className="size-4" />
                               </div>
                               <div className="flex-1 min-w-0">
                                 <p className="text-[14px] leading-snug text-foreground mb-0.5">
                                   <span className="font-semibold">{item.name}</span> is running low
                                 </p>
                                 <p className="text-[13px] text-muted-foreground mb-1">
                                   Only {item.stock} unit{item.stock !== 1 ? 's' : ''} left
                                 </p>
                                 <p className="text-[11px] font-medium text-muted-foreground/70 flex items-center justify-between">
                                   Just now
                                   {!isRead && <span className="size-2 rounded-full bg-amber-500 shrink-0 ml-2" />}
                                 </p>
                               </div>
                            </Link>
                         </DropdownMenuItem>
                       );
                    })
                  ) : (
                    <div className="px-10 py-3 text-[13px] text-muted-foreground font-medium">
                      No low stock issues 🎉
                    </div>
                  )}
                </div>
              </div>

              <div className="h-1.5 bg-muted/30 border-y border-border/40" />

              {/* Pending Orders Section */}
              <div className="py-2">
                <div className="px-4 py-1.5 flex items-center gap-2 text-[12px] font-bold text-foreground uppercase tracking-wider">
                  <Clock className="size-3.5 text-blue-500 dark:text-blue-400" />
                  Pending Orders
                </div>
                <div className="flex flex-col">
                  {summary?.pendingOrderItems?.length ? (
                    summary.pendingOrderItems.map(order => {
                       const isRead = readIds.has(order.id);
                       const shortId = order.orderId.slice(-6).toUpperCase();
                       return (
                         <DropdownMenuItem asChild key={order.id} className="p-0 cursor-pointer focus:bg-transparent rounded-none">
                            <Link 
                              to={`/orders/${order.id}`}
                              onClick={() => markAsRead(order.id)}
                              className={cn(
                                "flex items-start gap-3 p-3.5 hover:bg-muted/60 transition-colors",
                                !isRead ? "bg-blue-50 dark:bg-blue-900/50 dark:bg-blue-900/10" : ""
                              )}
                            >
                               <div className={cn("mt-0.5 shrink-0", !isRead ? "text-blue-500 dark:text-blue-400" : "text-muted-foreground")}>
                                 <Clock className="size-4" />
                               </div>
                               <div className="flex-1 min-w-0">
                                 <p className="text-[14px] leading-snug text-foreground mb-0.5">
                                   Order <span className="font-semibold">#{shortId}</span> is pending
                                 </p>
                                 <p className="text-[13px] text-muted-foreground mb-1">
                                   {order.itemsCount} item{order.itemsCount !== 1 ? 's' : ''} • {formatCurrency(order.totalAmount)}
                                 </p>
                                 <p className="text-[11px] font-medium text-muted-foreground/70 flex items-center justify-between">
                                   {formatRelativeTimeShort(order.date)}
                                   {!isRead && <span className="size-2 rounded-full bg-blue-500 shrink-0 ml-2" />}
                                 </p>
                               </div>
                            </Link>
                         </DropdownMenuItem>
                       );
                    })
                  ) : (
                    <div className="px-10 py-3 text-[13px] text-muted-foreground font-medium">
                      No pending orders
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-2 border-t border-border bg-muted/10">
              <Button variant="ghost" className="w-full text-[13px] h-9 font-medium hover:bg-muted/50" asChild>
                <Link to="/notifications">View All Notifications</Link>
              </Button>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="h-9 gap-2 rounded-full pl-1 pr-2 sm:h-10 sm:pr-3"
              aria-label="Account menu"
            >
              <Avatar className="size-8 border border-border">
                <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-[120px] truncate text-sm font-medium text-foreground md:inline">
                {user?.name || 'Account'}
              </span>
              <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-0.5">
                <span className="text-sm font-medium">{user?.name || 'User'}</span>
                <span className="text-xs font-normal capitalize text-muted-foreground">
                  {user?.role || 'staff'}
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/profile" className="cursor-pointer">
                <User className="mr-2 size-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer text-destructive focus:text-destructive"
              onSelect={() => onLogout()}
            >
              <LogOut className="mr-2 size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

