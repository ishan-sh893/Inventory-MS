import { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/formatCurrency';
import { Plus, Search, RotateCcw, CheckCircle2, XCircle, Trash2, History, Undo2, Archive } from 'lucide-react';
import {
  createPurchase,
  createPurchaseReturn,
  updatePurchaseReturnStatus,
  deletePurchaseReturn,
  getProducts,
  getSuppliers,
} from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { usePurchases } from '../hooks/usePurchases';
import { usePurchaseReturns } from '../hooks/usePurchaseReturns';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from './ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { DataTablePagination } from './ui/data-table-pagination';
import { ProductSelectionModal, SelectedProduct } from './ui/ProductSelectionModal';

const returnReasons = ['Defective', 'Wrong Item', 'Overstock', 'Supplier Error', 'Other'];

function isMongoObjectId(id: unknown): id is string {
  return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
}

const PURCHASE_MODAL_CATALOG_LIMIT = 500;

export function Purchases() {
  const [activeTab, setActiveTab] = useState('records');
  const { token } = useAuth();

  // Purchase Records
  const { data: purchases, loading: purchasesLoading, search: purchasesSearch, setSearch: setPurchasesSearch, page: purchasesPage, setPage: setPurchasesPage, limit: purchasesLimit, setLimit: setPurchasesLimit, total: purchasesTotal, refetch: refetchPurchases } = usePurchases();
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [catalogSuppliers, setCatalogSuppliers] = useState<any[]>([]);

  useEffect(() => {
    if (!isPurchaseModalOpen) return;
    getProducts(1, PURCHASE_MODAL_CATALOG_LIMIT, '')
      .then((res) => {
        const rows = res?.data;
        if (Array.isArray(rows)) setCatalogProducts(rows);
      })
      .catch(() => setCatalogProducts([]));
    getSuppliers(1, PURCHASE_MODAL_CATALOG_LIMIT, '')
      .then((res) => {
        const rows = res?.data;
        if (Array.isArray(rows)) setCatalogSuppliers(rows);
      })
      .catch(() => setCatalogSuppliers([]));
  }, [isPurchaseModalOpen, token]);

  // Demo/sample data used when backend has no records
  const SAMPLE_PURCHASES = [
    { _id: 'PUR-1001', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString(), supplier: { name: 'Himalayan Traders Pvt. Ltd.' }, product: { name: 'LED Monitor 24-inch' }, quantity: 12, totalCost: 1438.8 },
    { _id: 'PUR-1002', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 21).toISOString(), supplier: { name: 'Everest Wholesale Suppliers' }, product: { name: 'Wireless Mouse - Pro Series' }, quantity: 150, totalCost: 1125.0 },
    { _id: 'PUR-1003', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 35).toISOString(), supplier: { name: 'Office Essentials Co.' }, product: { name: 'Ergo Office Chair - Mesh' }, quantity: 20, totalCost: 4980.0 },
  ];

  const SAMPLE_PURCHASE_RETURNS = [
    { _id: 'PRET-2001', returnDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(), supplier: { name: 'Himalayan Traders Pvt. Ltd.' }, product: { name: 'LED Monitor 24-inch' }, returnQty: 1, status: 'Pending' },
    { _id: 'PRET-2002', returnDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 15).toISOString(), supplier: { name: 'Everest Wholesale Suppliers' }, product: { name: 'Wireless Mouse - Pro Series' }, returnQty: 4, status: 'Approved' },
  ];

  // Purchase Returns
  const { data: returns, loading: returnsLoading, search: returnsSearch, setSearch: setReturnsSearch, page: returnsPage, setPage: setReturnsPage, limit: returnsLimit, setLimit: setReturnsLimit, total: returnsTotal, refetch: refetchReturns } = usePurchaseReturns();
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  /** Controlled value for "pick purchase" Select (always a string — avoids Radix uncontrolled→controlled warnings). */
  const [returnPickerValue, setReturnPickerValue] = useState('');

  // Form States
  const [purchaseItems, setPurchaseItems] = useState<SelectedProduct[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [selectedPurchaseForReturn, setSelectedPurchaseForReturn] = useState<any>(null);
  const [returnForm, setReturnForm] = useState({ returnQty: 1, reason: 'Defective', notes: '' });
  const [submitting, setSubmitting] = useState(false);

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error('Please select a supplier.');
      return;
    }
    if (purchaseItems.length === 0) {
      toast.error('Please add at least one product.');
      return;
    }
    setSubmitting(true);
    try {
      await Promise.all(purchaseItems.map(item => {
        const cost = item.product.costPrice || item.product.price;
        return createPurchase({
          product: String(item.product._id || item.product.id),
          supplier: supplierId,
          quantity: item.quantity,
          costPrice: cost,
          totalCost: item.quantity * cost,
          ...(invoiceNo.trim() ? { invoiceNo: invoiceNo.trim() } : {}),
        });
      }));
      toast.success('Purchases recorded!');
      setIsPurchaseModalOpen(false);
      setPurchaseItems([]);
      setSupplierId('');
      setInvoiceNo('');
      refetchPurchases();
    } catch (err: any) {
      toast.error(err.message || 'Failed to record purchases');
    } finally {
      setSubmitting(false);
    }
  };

  const [returnFormErrors, setReturnFormErrors] = useState<Record<string, string>>({});

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!selectedPurchaseForReturn) {
      errors.purchase = 'Please select a purchase to return';
    } else if (!isMongoObjectId(selectedPurchaseForReturn._id)) {
      errors.purchase = 'This row is demo data. Record a real purchase first, then create a return from that row.';
    }
    if (!returnForm.returnQty || returnForm.returnQty <= 0) {
      errors.returnQty = 'Return quantity must be at least 1';
    }
    if (selectedPurchaseForReturn && returnForm.returnQty > selectedPurchaseForReturn.quantity) {
      errors.returnQty = `Cannot exceed purchased quantity (${selectedPurchaseForReturn.quantity})`;
    }
    if (!returnForm.reason) {
      errors.reason = 'Please select a reason for the return';
    }

    if (Object.keys(errors).length > 0) {
      setReturnFormErrors(errors);
      return;
    }

    setReturnFormErrors({});
    setSubmitting(true);
    try {
      await createPurchaseReturn({
        purchase: selectedPurchaseForReturn._id,
        returnQty: returnForm.returnQty,
        reason: returnForm.reason,
        notes: returnForm.notes
      });
      toast.success('Purchase return submitted!');
      setIsReturnModalOpen(false);
      setSelectedPurchaseForReturn(null);
      refetchReturns();
      refetchPurchases();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id: string, status: string) => {
    try {
      await updatePurchaseReturnStatus(id, status);
      toast.success(`Return ${status.toLowerCase()}`);
      refetchReturns();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteReturn = async (id: string) => {
    if (!confirm('Delete this return record?')) return;
    try {
      await deletePurchaseReturn(id);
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
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0" style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            <Archive className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Purchases</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Manage incoming stock and supplier returns</p>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-[400px] grid-cols-2">
          <TabsTrigger value="records" className="flex items-center gap-2">
            <History className="w-4 h-4" /> Purchase Records
          </TabsTrigger>
          <TabsTrigger value="returns" className="flex items-center gap-2">
            <Undo2 className="w-4 h-4" /> Purchase Returns
          </TabsTrigger>
        </TabsList>

        <TabsContent value="records" className="space-y-6 pt-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="relative max-w-sm w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
              <input
                value={purchasesSearch}
                onChange={e => setPurchasesSearch(e.target.value)}
                placeholder="Search purchases..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 transition-all shadow-sm"
              />
            </div>
            <button
              onClick={() => {
                setPurchaseItems([]);
                setSupplierId('');
                setInvoiceNo('');
                setIsPurchaseModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg transition-all duration-200 hover:opacity-90 hover:scale-105 active:scale-95 flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)', width: 'fit-content' }}
            >
              <Plus className="w-4 h-4" />
              Record Purchase
            </button>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto p-4">
              <table className="w-full min-w-[720px]">
                <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date</th>
                    <th className="w-[20%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Supplier</th>
                    <th className="w-[25%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Product</th>
                    <th className="w-[10%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Qty</th>
                    <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Cost</th>
                    <th className="w-[15%] px-4 py-4 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {purchasesLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-1/2"></div></td>
                          <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-1/4"></div></td>
                          <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-1/3"></div></td>
                          <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-12"></div></td>
                          <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-16"></div></td>
                          <td className="px-4 py-4 ml-auto"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-8 ml-auto"></div></td>
                        </tr>
                      ))
                    ) : (
                      (purchases.length ? purchases : SAMPLE_PURCHASES).map((p: any) => (
                        <tr key={p._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 transition-colors group">
                          <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-400">{new Date(p.createdAt).toLocaleDateString()}</td>
                          <td className="px-4 py-4 text-[15px] font-semibold text-slate-800 dark:text-slate-200">{p.supplier?.name || <span className="text-slate-500 dark:text-slate-400">—</span>}</td>
                          <td className="px-4 py-4 text-[15px] font-semibold text-slate-800 dark:text-slate-200">{p.product?.name || <span className="text-slate-500 dark:text-slate-400">—</span>}</td>
                          <td className="px-4 py-4 text-[15px] text-slate-700 dark:text-slate-300">{p.quantity}</td>
                          <td className="px-4 py-4 text-[15px] font-bold text-slate-800 dark:text-slate-200">{formatCurrency(p.totalCost)}</td>
                          <td className="px-4 py-4 text-right">
                            {isMongoObjectId(p._id) ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setReturnPickerValue('');
                                  setSelectedPurchaseForReturn(p);
                                  setReturnForm({ returnQty: 1, reason: 'Defective', notes: '' });
                                  setIsReturnModalOpen(true);
                                }}
                                className="text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:bg-emerald-900/30 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Return Items"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      ))
                    )}
                </tbody>
              </table>
            </div>
            {purchases.length > 0 && !purchasesLoading && (
              <DataTablePagination
                page={purchasesPage}
                setPage={setPurchasesPage}
                limit={purchasesLimit}
                setLimit={setPurchasesLimit}
                total={purchasesTotal}
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="returns" className="space-y-6 pt-6">
          <div className="flex justify-between items-center mb-6">
              <div className="relative max-w-md w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  value={returnsSearch} 
                  onChange={e => setReturnsSearch(e.target.value)} 
                  placeholder="Search purchase returns..." 
                  className="pl-10"
                />
              </div>
              <div>
                <button
                  onClick={() => {
                    setSelectedPurchaseForReturn(null);
                    setReturnPickerValue('');
                    setReturnForm({ returnQty: 1, reason: 'Defective', notes: '' });
                    setIsReturnModalOpen(true);
                  }}
                  className="ml-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600"
                >
                  <Plus className="w-4 h-4" /> New Return
                </button>
              </div>
            </div>

          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-slate-900/50 border-b">
                  <tr>
                    <th className="px-4 py-4 text-left text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Date</th>
                    <th className="px-4 py-4 text-left text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Supplier</th>
                    <th className="px-4 py-4 text-left text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Product</th>
                    <th className="px-4 py-4 text-left text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Qty</th>
                    <th className="px-4 py-4 text-left text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-4 text-right text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {returnsLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={6} className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-full"></div></td>
                      </tr>
                    ))
                  ) : (
                    (returns.length ? returns : SAMPLE_PURCHASE_RETURNS).map((ret: any) => (
                      <tr key={ret._id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 transition-colors">
                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-slate-300">{new Date(ret.returnDate).toLocaleDateString()}</td>
                        <td className="px-4 py-4 text-sm text-gray-900 dark:text-gray-100">{ret.supplier?.name}</td>
                        <td className="px-4 py-4 text-sm font-medium text-gray-900 dark:text-gray-100">{ret.product?.name}</td>
                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-slate-300">{ret.returnQty}</td>
                        <td className="px-4 py-4">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            ret.status === 'Approved' ? 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300' : 
                            ret.status === 'Rejected' ? 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300' : 
                            'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                          }`}>
                            {ret.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex justify-end gap-1">
                            {ret.status === 'Pending' && isMongoObjectId(ret._id) && (
                              <>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  onClick={() => handleStatusUpdate(ret._id, 'Approved')} 
                                  className="text-green-600 dark:text-green-400 hover:bg-green-50 dark:bg-green-900/30"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  onClick={() => handleStatusUpdate(ret._id, 'Rejected')} 
                                  className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30"
                                >
                                  <XCircle className="w-4 h-4" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  onClick={() => handleDeleteReturn(ret._id)} 
                                  className="text-gray-400 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-700 dark:bg-slate-800"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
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
        </TabsContent>
      </Tabs>

      {/* Record Purchase Modal */}
      <Dialog
        open={isPurchaseModalOpen}
        onOpenChange={(open) => {
          setIsPurchaseModalOpen(open);
          if (!open) {
            setPurchaseItems([]);
            setSupplierId('');
            setInvoiceNo('');
          }
        }}
      >
        <DialogContent aria-describedby={undefined} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">Record New Purchase</DialogTitle>
            <DialogDescription className="sr-only">
              Choose supplier and product, then enter quantity and unit cost to record stock received.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePurchaseSubmit} className="space-y-6 pt-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="supplier" className="text-left block">Supplier <span className="text-destructive">*</span></Label>
                <Select
                  value={supplierId}
                  onValueChange={setSupplierId}
                >
                  <SelectTrigger className="bg-white dark:bg-gray-900">
                    <SelectValue placeholder="Select Supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalogSuppliers.map((s: any) => {
                      const sid = s._id || s.id;
                      return sid ? (
                        <SelectItem key={String(sid)} value={String(sid)}>
                          {s.name}
                        </SelectItem>
                      ) : null;
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label className="text-left block">Line Items <span className="text-destructive">*</span></Label>
                  <button 
                    type="button" 
                    onClick={() => setIsProductModalOpen(true)}
                    className="text-xs font-semibold text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/30 dark:hover:bg-green-900/50 dark:text-green-400 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Products
                  </button>
                </div>

                {purchaseItems.length > 0 ? (
                  <div className="border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
                    <ul className="divide-y divide-gray-100 dark:divide-slate-800/50 max-h-60 overflow-y-auto">
                      {purchaseItems.map((item, idx) => {
                        const pid = String(item.product._id || item.product.id);
                        const cost = item.product.costPrice || item.product.price;
                        return (
                          <li key={pid} className="p-3 bg-gray-50/50 dark:bg-slate-900/20 flex justify-between items-center group">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{item.product.name}</p>
                              <p className="text-xs text-gray-500 dark:text-slate-400">Qty: {item.quantity} × {formatCurrency(cost)}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-bold text-gray-900 dark:text-gray-100">{formatCurrency(item.quantity * cost)}</span>
                              <button 
                                type="button" 
                                onClick={() => setPurchaseItems(items => items.filter((_, i) => i !== idx))}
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
                    <Archive className="w-8 h-8 text-gray-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500 dark:text-slate-400">No products added</p>
                    <button type="button" onClick={() => setIsProductModalOpen(true)} className="text-sm text-green-600 hover:underline mt-1 font-medium">Select products to purchase</button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="invoice" className="text-left block">Invoice Number</Label>
                <Input 
                  id="invoice"
                  value={invoiceNo} 
                  onChange={e => setInvoiceNo(e.target.value)} 
                  placeholder="Optional"
                />
              </div>

              <div className="bg-green-50 dark:bg-green-900/30 rounded-xl p-4 flex justify-between items-center border border-green-100 dark:border-green-800/50">
                <div className="text-sm text-green-700 dark:text-green-300 font-medium">Total Cost</div>
                <div className="text-2xl font-bold text-green-800 dark:text-green-200">
                  {formatCurrency(purchaseItems.reduce((acc, item) => {
                    const cost = item.product.costPrice || item.product.price;
                    return acc + (item.quantity * cost);
                  }, 0))}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsPurchaseModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting || purchaseItems.length === 0} className="bg-green-600 hover:bg-green-700">
                {submitting ? 'Recording...' : 'Complete Purchase'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Return Modal */}
      <Dialog
        open={isReturnModalOpen}
        onOpenChange={(open) => {
          setIsReturnModalOpen(open);
          if (!open) {
            setReturnFormErrors({});
            setSelectedPurchaseForReturn(null);
            setReturnPickerValue('');
          }
        }}
      >
        <DialogContent aria-describedby={undefined} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">Process Purchase Return</DialogTitle>
            <DialogDescription className="sr-only">
              Select a purchase, return quantity, and reason. Pending returns can be approved or rejected by an admin.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReturnSubmit} className="space-y-6 pt-4">
            <div className="space-y-4">
              {!selectedPurchaseForReturn && (
                <div className="space-y-2">
                  <Label htmlFor="selectPurchase" className="text-left block">Select Purchase to Return <span className="text-destructive">*</span></Label>
                  <Select
                    value={returnPickerValue}
                    onValueChange={(v: string) => {
                      setReturnPickerValue(v);
                      const p = purchases.find((x: any) => String(x._id) === v);
                      setSelectedPurchaseForReturn(p || null);
                      setReturnForm({ returnQty: 1, reason: 'Defective', notes: '' });
                      setReturnFormErrors({});
                    }}
                  >
                    <SelectTrigger className={`bg-white dark:bg-gray-900 ${returnFormErrors.purchase ? 'border-red-500 ring-1 ring-red-500' : ''}`}>
                      <SelectValue placeholder="Choose a purchase" />
                    </SelectTrigger>
                    <SelectContent>
                      {purchases.map((p: any) => {
                        const pid = p._id != null ? String(p._id) : '';
                        return pid ? (
                          <SelectItem key={pid} value={pid}>
                            {p.product?.name} — {p.supplier?.name} (Qty: {p.quantity})
                          </SelectItem>
                        ) : null;
                      })}
                    </SelectContent>
                  </Select>
                  {returnFormErrors.purchase && <p className="text-xs text-red-500 dark:text-red-400 mt-1">{returnFormErrors.purchase}</p>}
                  {purchases.length === 0 && <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">No purchases found. Record a purchase first.</p>}
                </div>
              )}

              {selectedPurchaseForReturn && (
                <div className="space-y-4">
                  <div className="bg-red-50 dark:bg-red-900/30 p-4 rounded-xl border border-red-100 dark:border-red-800/50 text-sm space-y-1">
                    <p className="text-red-800 dark:text-red-200 font-semibold">{selectedPurchaseForReturn.product?.name}</p>
                    <p className="text-red-600 dark:text-red-400">Supplier: {selectedPurchaseForReturn.supplier?.name}</p>
                    <p className="text-red-700 dark:text-red-300 text-xs mt-2 uppercase tracking-tight font-bold">Purchased Qty: {selectedPurchaseForReturn.quantity}</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="returnQty" className="text-left block">Return Quantity <span className="text-destructive">*</span></Label>
                    <Input 
                      id="returnQty"
                      type="number" 
                      min="1" 
                      max={selectedPurchaseForReturn.quantity} 
                      value={returnForm.returnQty} 
                      onChange={e => { setReturnForm(f => ({ ...f, returnQty: parseInt(e.target.value) || 0 })); setReturnFormErrors(prev => { const { returnQty, ...rest } = prev; return rest; }); }}
                      required 
                      className={returnFormErrors.returnQty ? 'border-red-500 ring-1 ring-red-500' : ''}
                    />
                    {returnFormErrors.returnQty && <p className="text-xs text-red-500 dark:text-red-400 mt-1">{returnFormErrors.returnQty}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reason" className="text-left block">Reason for Return <span className="text-destructive">*</span></Label>
                    <Select value={returnForm.reason} onValueChange={(v: string) => { setReturnForm(f => ({ ...f, reason: v })); setReturnFormErrors(prev => { const { reason, ...rest } = prev; return rest; }); }}>
                      <SelectTrigger className={`bg-white dark:bg-gray-900 ${returnFormErrors.reason ? 'border-red-500 ring-1 ring-red-500' : ''}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {returnReasons.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {returnFormErrors.reason && <p className="text-xs text-red-500 dark:text-red-400 mt-1">{returnFormErrors.reason}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="returnNotes" className="text-left block">Return Notes</Label>
                    <Textarea 
                      id="returnNotes"
                      value={returnForm.notes} 
                      onChange={e => setReturnForm(f => ({ ...f, notes: e.target.value }))} 
                      placeholder="Provide details about why items are being returned..."
                      rows={3}
                    />
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsReturnModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting || !selectedPurchaseForReturn} variant="destructive">
                {submitting ? 'Processing...' : 'Confirm Return'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Product Selection Modal */}
      <ProductSelectionModal 
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onConfirm={(selected) => {
          setPurchaseItems(prev => {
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
        context="purchase"
      />
    </div>
  );
}

