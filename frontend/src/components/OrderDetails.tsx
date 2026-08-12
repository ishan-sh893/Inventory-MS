import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getOrder } from '../lib/api';
import { ChevronLeft } from 'lucide-react';
import { Button } from './ui/button';
import { formatCurrency } from '../utils/formatCurrency';

export default function OrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getOrder(id)
      .then((res: any) => setOrder(res))
      .catch((err: any) => setError(err.message || 'Failed to load order'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-6">Loading...</div>;
  if (error) return <div className="p-6 text-red-600 dark:text-red-400">{error}</div>;
  if (!order) return <div className="p-6">Order not found</div>;

  return (
    <div className="space-y-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={() => navigate(-1)} className="flex items-center gap-2">
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>
          <h1 className="text-2xl font-bold">Order Details</h1>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-4">
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Order ID</p>
            <p className="font-medium">{order._id}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Status</p>
            <p className="font-medium capitalize">{order.status}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Created</p>
            <p className="font-medium">{new Date(order.createdAt || order.orderDate).toLocaleString()}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Total</p>
            <p className="font-medium">{formatCurrency(order.totalAmount)}</p>
          </div>
        </div>

        <div className="mb-4">
          <h4 className="text-sm font-semibold">Notes</h4>
          <p className="text-sm text-slate-600 dark:text-slate-400">{order.notes || '—'}</p>
        </div>

        <div>
          <h4 className="text-sm font-semibold mb-2">Items</h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead>
                <tr className="text-left text-xs text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                  <th className="px-4 py-2">Product</th>
                  <th className="px-4 py-2">Qty</th>
                  <th className="px-4 py-2">Unit Price</th>
                  <th className="px-4 py-2">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(order.items || []).map((it: any, i: number) => (
                  <tr key={i}>
                    <td className="px-4 py-3 text-sm">{it.product?.name || it.productName || 'Unnamed'}</td>
                    <td className="px-4 py-3 text-sm">{it.quantity}</td>
                    <td className="px-4 py-3 text-sm">{formatCurrency(Number(it.price) || 0)}</td>
                    <td className="px-4 py-3 text-sm">{formatCurrency((Number(it.price) || 0) * (Number(it.quantity) || 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

