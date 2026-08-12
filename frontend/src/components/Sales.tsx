import { useState, useMemo } from 'react';
import { Plus, Search, ChevronLeft, ChevronRight, X, ShoppingCart, Pencil, Trash2, RotateCcw, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { createSale, getSales, getSaleReturns, createSaleReturn, updateSaleReturnStatus, deleteSaleReturn, getProducts } from '../lib/api';
import { useSales } from '../hooks/useSales';
import { useSalesReturns } from '../hooks/useSalesReturns';
import { useProducts } from '../hooks/useProducts';
import { toast } from 'sonner';
import { formatCurrency } from '../utils/formatCurrency';
import { DataTablePagination } from './ui/data-table-pagination';
import { ProductSelectionModal, SelectedProduct } from './ui/ProductSelectionModal';

const returnReasons = ['Defective', 'Wrong Item', 'Customer Request', 'Other'];

export function Sales() {
  const [activeTab, setActiveTab] = useState<'records' | 'returns'>('records');
  
  // Sales Records
  const { data: sales, loading: salesLoading, page: salesPage, setPage: setSalesPage, limit: salesLimit, setLimit: setSalesLimit, total: salesTotal, search: salesSearch, setSearch: setSalesSearch, refetch: refetchSales } = useSales();
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const { data: products } = useProducts();

  // Demo/sample data for Sales/Returns when backend has no data
  const SAMPLE_SALES = [
    { _id: 'SAL-3001', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(), product: { name: 'Wireless Mouse - Pro Series' }, quantity: 3, unitPrice: 7.5, totalPrice: 22.5, customer: 'Aman Sharma' },
    { _id: 'SAL-3002', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 9).toISOString(), product: { name: 'LED Monitor 24-inch' }, quantity: 2, unitPrice: 119.99, totalPrice: 239.98, customer: 'Sofia Mehta' },
    { _id: 'SAL-3003', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 27).toISOString(), product: { name: 'Ergo Office Chair - Mesh' }, quantity: 1, unitPrice: 249.0, totalPrice: 249.0, customer: 'Rajiv Kumar' },
  ];

  const SAMPLE_SALE_RETURNS = [
    { _id: 'SRET-4001', returnDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(), product: { name: 'Wireless Mouse - Pro Series' }, returnQty: 1, refundAmount: 7.5, reason: 'Wrong Item', status: 'Approved' },
  ];
  
  // Sale Returns
  const { data: returns, loading: returnsLoading, page: returnsPage, setPage: setReturnsPage, limit: returnsLimit, setLimit: setReturnsLimit, total: returnsTotal, search: returnsSearch, setSearch: setReturnsSearch, refetch: refetchReturns } = useSalesReturns();
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  
  // Sale Form State
  const [saleItems, setSaleItems] = useState<SelectedProduct[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Return Form State
  const [selectedSaleForReturn, setSelectedSaleForReturn] = useState<any>(null);
  const [returnForm, setReturnForm] = useState({ returnQty: 1, reason: 'Defective', notes: '' });

  const handleSaleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saleItems.length === 0) {
      toast.error('Add at least one product');
      return;
    }
    setSubmitting(true);
    try {
      await Promise.all(saleItems.map(item => 
        createSale({
          product: String(item.product._id || item.product.id),
          quantity: item.quantity,
          unitPrice: item.product.price,
          customer: customerName,
          totalPrice: item.quantity * item.product.price
        })
      ));
      toast.success('Sales recorded!');
      setIsSaleModalOpen(false);
      refetchSales();
      setSaleItems([]);
      setCustomerName('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to record sales');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSaleForReturn) return;
    setSubmitting(true);
    try {
      await createSaleReturn({
        sale: selectedSaleForReturn._id,
        returnQty: returnForm.returnQty,
        reason: returnForm.reason,
        notes: returnForm.notes
      });
      toast.success('Return request submitted!');
      setIsReturnModalOpen(false);
      refetchReturns();
      refetchSales(); // Stock might have changed
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id: string, status: string) => {
    try {
      await updateSaleReturnStatus(id, status);
      toast.success(`Return ${status.toLowerCase()}`);
      refetchReturns();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteReturn = async (id: string) => {
    if (!confirm('Are you sure you want to delete this return record?')) return;
    try {
      await deleteSaleReturn(id);
      toast.success('Return deleted');
      refetchReturns();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-8 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-gray-900/40 p-4 rounded-2xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            <ShoppingCart className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Sales Management</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Manage customer sales and returns</p>
          </div>
        </div>
        <button
          onClick={() => setIsSaleModalOpen(true)}
          className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg transition-all duration-200 hover:opacity-90 hover:scale-105 active:scale-95 flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #10b981, #059669)', width: 'fit-content' }}
        >
          <Plus className="w-4 h-4" />
          Record Sale
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-700 space-x-6">
        <button 
          onClick={() => setActiveTab('records')}
          className={`pb-3 font-semibold text-sm transition-colors relative ${activeTab === 'records' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-300'}`}
        >
          Sales Records
          {activeTab === 'records' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 rounded-t-full" />}
        </button>
        <button 
          onClick={() => setActiveTab('returns')}
          className={`pb-3 font-semibold text-sm transition-colors relative ${activeTab === 'returns' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-300'}`}
        >
          Sales Returns
          {activeTab === 'returns' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 rounded-t-full" />}
        </button>
      </div>

      {activeTab === 'records' ? (
        <div className="space-y-6">
          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
            <input 
              value={salesSearch} 
              onChange={e => setSalesSearch(e.target.value)} 
              placeholder="Search sales..." 
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 transition-all shadow-sm" 
            />
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto p-4">
              <table className="w-full min-w-[720px]">
                <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date</th>
                    <th className="w-[20%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Product</th>
                    <th className="w-[10%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Qty</th>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Price</th>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Total</th>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Customer</th>
                    <th className="w-[10%] px-4 py-4 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                  </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(sales.length ? sales : SAMPLE_SALES).map((sale: any) => (
                  <tr key={sale._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 transition-colors group">
                    <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-400">{new Date(sale.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-4 text-[15px] font-semibold text-slate-800 dark:text-slate-200">{sale.product?.name || <span className="text-slate-500 dark:text-slate-400">—</span>}</td>
                    <td className="px-4 py-4 text-sm">{sale.quantity}</td>
                    <td className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">{formatCurrency(sale.unitPrice)}</td>
                    <td className="px-4 py-4 text-[15px] font-bold text-slate-800 dark:text-slate-200">{formatCurrency(sale.totalPrice)}</td>
                    <td className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">{sale.customer || '—'}</td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => { setSelectedSaleForReturn(sale); setReturnForm({ returnQty: 1, reason: 'Defective', notes: '' }); setIsReturnModalOpen(true); }}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:bg-emerald-900/30 rounded-lg transition-all"
                          title="Return Item"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {sales.length === 0 && !salesLoading && SAMPLE_SALES.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-16">
                      <div className="flex flex-col items-center gap-3">
                        <ShoppingCart className="w-12 h-12 text-slate-600 dark:text-slate-300" />
                        <div className="text-lg font-semibold text-slate-700 dark:text-slate-300">No sales recorded</div>
                        <div className="text-sm text-slate-500 dark:text-slate-400 max-w-xl text-center">You haven't recorded any sales yet. Use the button above to register customer sales and populate sales reports and charts.</div>
                        <button onClick={() => setIsSaleModalOpen(true)} className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">
                          <Plus className="w-4 h-4" /> Record First Sale
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
            {sales.length > 0 && !salesLoading && (
              <DataTablePagination
                page={salesPage}
                setPage={setSalesPage}
                limit={salesLimit}
                setLimit={setSalesLimit}
                total={salesTotal}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="relative max-w-sm w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
              <input 
                value={returnsSearch} 
                onChange={e => setReturnsSearch(e.target.value)} 
                placeholder="Search returns..." 
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 transition-all shadow-sm" 
              />
            </div>
            <div>
              <button onClick={() => { setSelectedSaleForReturn(null); setReturnForm({ returnQty: 1, reason: 'Defective', notes: '' }); setIsReturnModalOpen(true); }} className="ml-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600">
                <Plus className="w-4 h-4" /> New Return
              </button>
            </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto p-4">
              <table className="w-full min-w-[720px]">
                <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date</th>
                    <th className="w-[20%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Product</th>
                    <th className="w-[10%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Qty</th>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Refund</th>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Reason</th>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Status</th>
                    <th className="w-[10%] px-4 py-4 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                  </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(returns.length ? returns : SAMPLE_SALE_RETURNS).map((ret: any) => (
                  <tr key={ret._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 transition-colors group">
                    <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-400">{new Date(ret.returnDate).toLocaleDateString()}</td>
                    <td className="px-4 py-4 text-[15px] font-semibold text-slate-800 dark:text-slate-200">{ret.product?.name || <span className="text-slate-500 dark:text-slate-400">—</span>}</td>
                    <td className="px-4 py-4 text-sm">{ret.returnQty}</td>
                    <td className="px-4 py-4 text-[15px] font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(ret.refundAmount)}</td>
                    <td className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">{ret.reason}</td>
                    <td className="px-4 py-4 text-sm">
                      <span className={`px-2 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase ${
                        ret.status === 'Approved' ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300' :
                        ret.status === 'Rejected' ? 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300' :
                        'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                      }`}>
                        {ret.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {ret.status === 'Pending' && (
                          <>
                            <button onClick={() => handleStatusUpdate(ret._id, 'Approved')} className="p-2 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:bg-emerald-900/30 rounded-lg transition-all" title="Approve">
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleStatusUpdate(ret._id, 'Rejected')} className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded-lg transition-all" title="Reject">
                              <XCircle className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDeleteReturn(ret._id)} className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded-lg transition-all" title="Delete">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {returns.length === 0 && !returnsLoading && SAMPLE_SALE_RETURNS.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-16 text-center text-slate-500 dark:text-slate-400">No returns found.</td></tr>
                )}
              </tbody>
            </table>
            </div>
            {returns.length > 0 && !returnsLoading && (
              <DataTablePagination
                page={returnsPage}
                setPage={setReturnsPage}
                limit={returnsLimit}
                setLimit={setReturnsLimit}
                total={returnsTotal}
              />
            )}
          </div>
        </div>
      )}

      {/* Sale Modal */}
      {isSaleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center px-6 py-4 border-b">
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Record New Sale</h2>
              <button onClick={() => setIsSaleModalOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 dark:bg-slate-800 rounded-full transition-colors"><X className="w-5 h-5 text-gray-400 dark:text-slate-400" /></button>
            </div>
            <form onSubmit={handleSaleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Customer Name (Optional)</label>
                <input 
                  type="text" 
                  value={customerName} 
                  onChange={e => setCustomerName(e.target.value)}
                  className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  placeholder="Enter customer name..."
                />
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Line Items *</label>
                  <button 
                    type="button" 
                    onClick={() => setIsProductModalOpen(true)}
                    className="text-xs font-semibold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50 dark:text-emerald-400 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Products
                  </button>
                </div>

                {saleItems.length > 0 ? (
                  <div className="border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
                    <ul className="divide-y divide-gray-100 dark:divide-slate-800/50 max-h-60 overflow-y-auto">
                      {saleItems.map((item, idx) => {
                        const pid = String(item.product._id || item.product.id);
                        return (
                          <li key={pid} className="p-3 bg-gray-50/50 dark:bg-slate-900/20 flex justify-between items-center group">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{item.product.name}</p>
                              <p className="text-xs text-gray-500 dark:text-slate-400">Qty: {item.quantity} × {formatCurrency(item.product.price)}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-bold text-gray-900 dark:text-gray-100">{formatCurrency(item.quantity * item.product.price)}</span>
                              <button 
                                type="button" 
                                onClick={() => setSaleItems(items => items.filter((_, i) => i !== idx))}
                                className="text-gray-400 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-200 dark:border-slate-700 rounded-xl p-8 text-center bg-gray-50/50 dark:bg-slate-900/20">
                    <ShoppingCart className="w-8 h-8 text-gray-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500 dark:text-slate-400">No products added</p>
                    <button type="button" onClick={() => setIsProductModalOpen(true)} className="text-sm text-emerald-600 hover:underline mt-1 font-medium">Select products to sell</button>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <div className="flex justify-between items-center mb-4 p-3 bg-emerald-50 dark:bg-emerald-900/30 rounded-lg">
                  <span className="text-emerald-700 dark:text-emerald-300 font-medium">Total Amount:</span>
                  <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(saleItems.reduce((acc, item) => acc + (item.quantity * item.product.price), 0))}
                  </span>
                </div>
                <button 
                  type="submit" 
                  disabled={submitting || saleItems.length === 0}
                  className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold hover:bg-emerald-700 transform active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {submitting ? 'Processing...' : 'Complete Sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {isReturnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center px-6 py-4 border-b">
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Record Sales Return</h2>
              <button onClick={() => setIsReturnModalOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 dark:bg-slate-800 rounded-full transition-colors"><X className="w-5 h-5 text-gray-400 dark:text-slate-400" /></button>
            </div>
            <form onSubmit={handleReturnSubmit} className="p-6 space-y-4">
              {!selectedSaleForReturn && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Select Sale *</label>
                  <select
                    className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={selectedSaleForReturn?._id || ''}
                    onChange={(e) => {
                      const s = sales.find((x: any) => x._id === e.target.value);
                      setSelectedSaleForReturn(s || null);
                      setReturnForm({ returnQty: 1, reason: 'Defective', notes: '' });
                    }}
                  >
                    <option value="">Choose a sale</option>
                    {sales.map((s: any) => (
                      <option key={s._id} value={s._id}>{s.product?.name} — {new Date(s.createdAt).toLocaleDateString()} (Qty: {s.quantity})</option>
                    ))}
                  </select>
                </div>
              )}

              {selectedSaleForReturn && (
                <>
                <div className="bg-amber-50 dark:bg-amber-900/30 p-3 rounded-lg border border-amber-100 dark:border-amber-800/50 text-xs">
                  <p><strong>Original Sale:</strong> {selectedSaleForReturn._id}</p>
                  <p><strong>Product:</strong> {selectedSaleForReturn.product?.name}</p>
                  <p><strong>Original Qty:</strong> {selectedSaleForReturn.quantity}</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Return Quantity * (Max: {selectedSaleForReturn.quantity})</label>
                  <input 
                    type="number" 
                    min="1"
                    max={selectedSaleForReturn.quantity}
                    value={returnForm.returnQty} 
                    onChange={e => setReturnForm(f => ({ ...f, returnQty: parseInt(e.target.value) || 0 }))}
                    className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Reason *</label>
                  <select 
                    value={returnForm.reason} 
                    onChange={e => setReturnForm(f => ({ ...f, reason: e.target.value }))}
                    className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  >
                    {returnReasons.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Notes (Optional)</label>
                  <textarea 
                    value={returnForm.notes} 
                    onChange={e => setReturnForm(f => ({ ...f, notes: e.target.value }))}
                    className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none h-20 text-sm"
                    placeholder="Additional details..."
                  />
                </div>

                <div className="pt-2">
                  <div className="flex justify-between items-center mb-4 p-3 bg-green-50 dark:bg-green-900/30 rounded-lg">
                    <span className="text-green-700 dark:text-green-300 font-medium">Refund Amount:</span>
                    <span className="text-xl font-bold text-green-700 dark:text-green-300">{formatCurrency(returnForm.returnQty * selectedSaleForReturn.unitPrice)}</span>
                  </div>
                  <button 
                    type="submit" 
                    disabled={submitting}
                    className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transform active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {submitting ? 'Processing...' : 'Submit Return'}
                  </button>
                </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}
      {/* Product Selection Modal */}
      <ProductSelectionModal 
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onConfirm={(selected) => {
          setSaleItems(prev => {
            const newItems = [...prev];
            selected.forEach(s => {
              const sid = String(s.product._id || s.product.id);
              const existingIndex = newItems.findIndex(i => String(i.product._id || i.product.id) === sid);
              if (existingIndex >= 0) {
                newItems[existingIndex].quantity += s.quantity;
              } else {
                newItems.push(s);
              }
            });
            return newItems;
          });
        }}
        context="sales"
      />
    </div>
  );
}

