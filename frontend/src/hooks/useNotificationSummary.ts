import { useEffect, useState } from 'react';
import { getNotificationSummary } from '../lib/api';

interface Summary {
  lowStockCount: number;
  pendingOrdersCount: number;
  outOfStockCount?: number;
  totalCount?: number;
  lowStockItems?: Array<{ id: string; name: string; stock: number; threshold: number }>;
  pendingOrderItems?: Array<{ id: string; orderId: string; customerName: string; date: string; productSummary: string; totalAmount: number; itemsCount: number }>;
}

export function useNotificationSummary() {
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    getNotificationSummary()
      .then((res) => {
        if (!mounted) return;
        setData({
          lowStockCount: res.lowStockCount || 0,
          pendingOrdersCount: res.pendingOrdersCount || 0,
          outOfStockCount: res.outOfStockCount || 0,
          totalCount: res.totalCount || 0,
          lowStockItems: res.lowStockItems || [],
          pendingOrderItems: res.pendingOrderItems || [],
        });
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || 'Failed to load notifications');
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  return { data, loading, error };
}
