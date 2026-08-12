import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, AlertTriangle, PackageX, CheckCircle2 } from 'lucide-react';
import { useNotificationSummary } from '../hooks/useNotificationSummary';
import { Card } from './ui/card';
import { formatCurrency } from '../utils/formatCurrency';
import { cn } from './ui/utils';

const formatRelativeTime = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) return 'Just now';
  
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours} hr ago`;
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return `1 day ago`;
  if (diffInDays < 30) return `${diffInDays} days ago`;
  
  return date.toLocaleDateString();
};

export function Notifications() {
  const { data: summary, loading, error } = useNotificationSummary();
  const [readIds, setReadIds] = useState<Set<string>>(new Set());

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-64 text-destructive">
        Error loading notifications: {error}
      </div>
    );
  }

  const hasLowStock = summary?.lowStockItems && summary.lowStockItems.length > 0;
  const hasPendingOrders = summary?.pendingOrderItems && summary.pendingOrderItems.length > 0;
  const hasNotifications = hasLowStock || hasPendingOrders;

  if (!hasNotifications) {
    return (
      <div className="container mx-auto p-4 max-w-2xl mt-8">
        <h1 className="text-2xl font-bold mb-6 tracking-tight">Notifications</h1>
        <div className="bg-card rounded-2xl border border-border flex flex-col items-center justify-center p-16 text-center shadow-sm">
          <div className="bg-muted p-4 rounded-full mb-4">
            <CheckCircle2 className="h-8 w-8 text-muted-foreground" />
          </div>
          <h2 className="text-lg font-semibold mb-1">You're all caught up!</h2>
          <p className="text-sm text-muted-foreground">There are no new alerts or pending tasks.</p>
        </div>
      </div>
    );
  }

  const handleMarkRead = (id: string) => {
    setReadIds(prev => {
      const newSet = new Set(prev);
      newSet.add(id);
      return newSet;
    });
  };

  return (
    <div className="container mx-auto p-4 sm:p-6 max-w-2xl mt-4">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
        {readIds.size > 0 && (
          <span className="text-sm text-muted-foreground font-medium bg-muted px-2.5 py-1 rounded-full">
            {readIds.size} read
          </span>
        )}
      </div>

      <Card className="border-border/60 shadow-sm overflow-hidden">
        <div className="flex flex-col divide-y divide-border/40">
          {summary.pendingOrderItems?.map((order) => {
            const isRead = readIds.has(order.id);
            const shortId = order.orderId.slice(-6).toUpperCase();
            
            return (
              <Link 
                key={order.id} 
                to={`/orders/${order.id}`}
                onClick={() => handleMarkRead(order.id)}
                className={cn(
                  "relative flex items-start gap-4 p-4 hover:bg-muted/40 transition-colors group",
                  !isRead ? "bg-blue-50 dark:bg-blue-900/50 dark:bg-blue-900/10" : ""
                )}
              >
                {!isRead && (
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-r-full" />
                )}
                <div className={cn(
                  "mt-1 p-2.5 rounded-full shrink-0 shadow-sm",
                  !isRead ? "bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 dark:bg-blue-900/40 dark:text-blue-400" : "bg-muted text-muted-foreground border border-border/50 shadow-none"
                )}>
                  <Clock className="size-4" />
                </div>
                
                <div className="flex-1 min-w-0 pt-0.5">
                  <p className="text-[15px] text-foreground leading-snug mb-1">
                    New order <span className="font-semibold">#{shortId}</span> is pending
                  </p>
                  <p className="text-[13.5px] text-muted-foreground mb-1.5">
                    {order.itemsCount} item{order.itemsCount !== 1 ? 's' : ''} <span className="opacity-50 mx-1">•</span> {formatCurrency(order.totalAmount)}
                  </p>
                  <p className="text-[12px] font-medium text-muted-foreground/60 group-hover:text-muted-foreground transition-colors">
                    {formatRelativeTime(order.date)}
                  </p>
                </div>
                
                {!isRead && (
                  <div className="shrink-0 mt-3 mr-1">
                    <div className="size-2.5 rounded-full bg-blue-500 shadow-sm" />
                  </div>
                )}
              </Link>
            );
          })}

          {summary.lowStockItems?.map((item) => {
            const isRead = readIds.has(item.id);
            const isCritical = item.stock <= 0;
            
            return (
              <Link 
                key={item.id} 
                to={`/products`}
                onClick={() => handleMarkRead(item.id)}
                className={cn(
                  "relative flex items-start gap-4 p-4 hover:bg-muted/40 transition-colors group",
                  !isRead ? (isCritical ? "bg-red-50 dark:bg-red-900/50 dark:bg-red-900/10" : "bg-amber-50 dark:bg-amber-900/50 dark:bg-amber-900/10") : ""
                )}
              >
                {!isRead && (
                  <div className={cn(
                    "absolute left-0 top-0 bottom-0 w-1 rounded-r-full",
                    isCritical ? "bg-red-500" : "bg-amber-500"
                  )} />
                )}
                <div className={cn(
                  "mt-1 p-2.5 rounded-full shrink-0 shadow-sm",
                  !isRead 
                    ? (isCritical ? "bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 dark:bg-red-900/40 dark:text-red-400" : "bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 dark:bg-amber-900/40 dark:text-amber-400")
                    : "bg-muted text-muted-foreground border border-border/50 shadow-none"
                )}>
                  {isCritical ? <PackageX className="size-4" /> : <AlertTriangle className="size-4" />}
                </div>
                
                <div className="flex-1 min-w-0 pt-0.5">
                  <p className="text-[15px] text-foreground leading-snug mb-1">
                    <span className="font-semibold">{item.name}</span> is {isCritical ? 'out of stock' : 'running low'}
                  </p>
                  <p className="text-[13.5px] text-muted-foreground mb-1.5">
                    {item.stock} remaining <span className="opacity-50 mx-1">•</span> threshold: {item.threshold}
                  </p>
                  <p className="text-[12px] font-medium text-muted-foreground/60 group-hover:text-muted-foreground transition-colors">
                    Stock Alert
                  </p>
                </div>

                {!isRead && (
                  <div className="shrink-0 mt-3 mr-1">
                    <div className={cn("size-2.5 rounded-full shadow-sm", isCritical ? "bg-red-500" : "bg-amber-500")} />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
