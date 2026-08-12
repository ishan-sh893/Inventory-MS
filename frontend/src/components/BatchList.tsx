import { useState, useEffect } from 'react';
import { getProductBatches } from '../lib/api';
import { Package, Calendar, History } from 'lucide-react';
import { formatCurrency } from '../utils/formatCurrency';

interface Batch {
  _id: string;
  quantity: number;
  remainingQuantity: number;
  purchasePrice: number;
  purchaseDate: string;
  expiryDate?: string;
}

export function BatchList({ productId, productName }: { productId: string; productName: string }) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getProductBatches(productId)
      .then(res => setBatches(res))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) return <div className="p-8 text-center animate-pulse text-slate-500 dark:text-slate-400">Loading batches...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">{productName}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">Inventory breakdown by FIFO batches</p>
        </div>
        <div className="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold uppercase tracking-wider">
          {batches.length} Batches
        </div>
      </div>

      {batches.length === 0 ? (
        <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-8 text-center border border-dashed border-slate-200 dark:border-slate-700">
          <Package className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">No active batches found</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">New stock will create batches automatically.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {batches.map((batch) => (
            <div key={batch._id} className="bg-white dark:bg-gray-900 border border-slate-100 dark:border-slate-800 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow group">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                      Purchased: {new Date(batch.purchaseDate).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-tight">Remaining</span>
                      <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{batch.remainingQuantity} <span className="text-xs text-slate-500 dark:text-slate-400">/ {batch.quantity}</span></span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-tight">Cost per Unit</span>
                      <span className="text-lg font-bold text-slate-800 dark:text-slate-200">{formatCurrency(batch.purchasePrice)}</span>
                    </div>
                  </div>
                </div>
                {batch.expiryDate && (
                   <div className="px-2 py-1 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-lg text-[10px] font-bold">
                     Exp: {new Date(batch.expiryDate).toLocaleDateString()}
                   </div>
                )}
              </div>
              
              <div className="mt-4 w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${(batch.remainingQuantity / batch.quantity) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

