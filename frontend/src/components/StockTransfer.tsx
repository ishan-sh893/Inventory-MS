import { useState, useEffect } from 'react';
import { ArrowRightLeft, Search, Save, AlertCircle } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { useStore, Store } from '../contexts/StoreContext';
import axiosInstance from '../services/axios';

export function StockTransfer() {
  const { availableStores } = useStore();
  const [sourceStore, setSourceStore] = useState<string>('');
  const [destStore, setDestStore] = useState<string>('');
  const [productId, setProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

  // Fetch products from source store
  useEffect(() => {
    if (sourceStore) {
      axiosInstance.get('/products', { params: { storeId: sourceStore } })
        .then(res => setProducts(res.data.products || res.data))
        .catch(err => console.error(err));
    } else {
      setProducts([]);
    }
  }, [sourceStore]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      await axiosInstance.post('/stores/transfer-stock', {
        fromStoreId: sourceStore,
        toStoreId: destStore,
        productId,
        quantity: Number(quantity)
      });
      setMessage({ type: 'success', text: 'Stock transferred successfully!' });
      setQuantity('');
      setProductId('');
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to transfer stock' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <ArrowRightLeft className="size-6 text-primary" />
          Stock Transfer
        </h1>
        <p className="text-muted-foreground mt-1">Safely move inventory between different store branches</p>
      </div>

      <div className="bg-card rounded-xl border border-border p-6 shadow-sm dark:bg-slate-900/50">
        <form onSubmit={handleTransfer} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Source Store (From)</label>
              <select 
                className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:border-slate-700"
                value={sourceStore}
                onChange={e => setSourceStore(e.target.value)}
                required
              >
                <option value="">Select source store...</option>
                {availableStores.map((s: Store) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Destination Store (To)</label>
              <select 
                className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:border-slate-700"
                value={destStore}
                onChange={e => setDestStore(e.target.value)}
                required
              >
                <option value="">Select destination store...</option>
                {availableStores.filter((s: Store) => s._id !== sourceStore).map((s: Store) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Select Product to Transfer</label>
            <select 
              className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:border-slate-700"
              value={productId}
              onChange={e => setProductId(e.target.value)}
              required
              disabled={!sourceStore || products.length === 0}
            >
              <option value="">
                {!sourceStore ? 'Please select a source store first...' : 
                 products.length === 0 ? 'No products available in this store' : 
                 'Select a product...'}
              </option>
              {products.map((p: any) => (
                <option key={p._id} value={p._id}>{p.name} (Stock: {p.stockQuantity})</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Transfer Quantity</label>
            <Input 
              type="number" 
              min="1" 
              placeholder="Enter quantity..." 
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
              required
            />
          </div>

          {message && (
            <div className={`p-4 rounded-md flex items-start gap-3 ${message.type === 'error' ? 'bg-destructive/10 text-destructive border border-destructive/20' : 'bg-green-50 text-green-700 border border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800'}`}>
              <AlertCircle className="size-5 shrink-0" />
              <p className="text-sm font-medium">{message.text}</p>
            </div>
          )}

          <div className="pt-4 border-t border-border flex justify-end">
            <Button type="submit" disabled={loading || !sourceStore || !destStore || !productId || !quantity}>
              {loading ? 'Processing Transfer...' : 'Complete Transfer'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
