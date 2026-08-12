import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Search, ChevronLeft, ChevronRight, Package, Pencil, Trash2, History, Settings2 } from 'lucide-react';
import { createProduct, updateProduct, deleteProduct, getCategories, getSuppliers, getStores } from '../lib/api';
import { BatchList } from './BatchList';
import { AdjustmentModal } from './AdjustmentModal';
import { useProducts } from '../hooks/useProducts';
import { toast } from 'sonner';
import { formatCurrency } from '../utils/formatCurrency';
import { DataTablePagination } from './ui/data-table-pagination';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import {
  Dialog,
  DialogContent,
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

const emptyForm = { name: '', sku: '', description: '', price: 0, costPrice: 0, stockQuantity: 0, lowStockThreshold: 10, category: '', supplier: '', image: '', storeId: '' };

export function Products() {
  const { data: products, loading, error, page, setPage, limit, setLimit, total, search, setSearch, refetch } = useProducts();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [form, setForm] = useState({ ...emptyForm });
  const [submitting, setSubmitting] = useState(false);
  const [stores, setStores] = useState<any[]>([]);
  const [viewBatchId, setViewBatchId] = useState<string | null>(null);
  const [viewBatchName, setViewBatchName] = useState('');
  const [adjustmentProduct, setAdjustmentProduct] = useState<any>(null);
  
  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [bulkStoreId, setBulkStoreId] = useState('');
  const [bulkAssigning, setBulkAssigning] = useState(false);

  const totalPages = Math.ceil(total / 10);

  const { token, user } = useAuth();

  useEffect(() => {
    if (modalOpen || bulkAssignOpen) {
      if (modalOpen) {
        setCategories([]);
        setSuppliers([]);
        getCategories(1, 100).then(res => setCategories(res.data || res)).catch(() => {});
        getSuppliers(1, 100).then(res => setSuppliers(res.data || res)).catch(() => {});
      }
      setStores([]);
      getStores().then((res: any) => setStores(Array.isArray(res) ? res : res.data || [])).catch(() => {});
    }
  }, [modalOpen, bulkAssignOpen, token]);

  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const urlStoreId = searchParams.get('storeId');

  const openCreate = () => { 
    setEditId(null); 
    setForm({ ...emptyForm, storeId: urlStoreId || '' }); 
    setModalOpen(true); 
  };
  const openEdit = (p: any) => {
    setEditId(p._id || p.id);
    setForm({
      name: p.name, sku: p.sku, description: p.description || '', price: p.price,
      costPrice: p.costPrice || 0, stockQuantity: p.stockQuantity, lowStockThreshold: p.lowStockThreshold || 10,
      category: p.category?._id || p.category || '', supplier: p.supplier?._id || p.supplier || '', image: p.image || '',
      storeId: p.storeId?._id || p.storeId || ''
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.category?.trim() || !form.supplier?.trim()) {
      toast.error('Please select both a category and a supplier.');
      return;
    }
    setSubmitting(true);
    try {
      if (editId) {
        await updateProduct(editId, form);
        toast.success('Product updated!');
      } else {
        await createProduct(form);
        toast.success('Product created!');
      }
      setModalOpen(false);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this product?')) return;
    try {
      await deleteProduct(id);
      toast.success('Deleted');
      refetch();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allIds = new Set(selectedIds);
      products.forEach((p: any) => allIds.add(p._id || p.id));
      setSelectedIds(allIds);
    } else {
      const newIds = new Set(selectedIds);
      products.forEach((p: any) => newIds.delete(p._id || p.id));
      setSelectedIds(newIds);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    const newIds = new Set(selectedIds);
    if (checked) {
      newIds.add(id);
    } else {
      newIds.delete(id);
    }
    setSelectedIds(newIds);
  };

  const handleBulkAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkStoreId) {
      toast.error('Please select a store first.');
      return;
    }
    setBulkAssigning(true);
    try {
      const finalStoreId = bulkStoreId === 'unassigned' ? '' : bulkStoreId;
      const promises = Array.from(selectedIds).map(id => updateProduct(id, { storeId: finalStoreId }));
      await Promise.all(promises);
      toast.success(`Successfully assigned ${selectedIds.size} products!`);
      setSelectedIds(new Set());
      setBulkAssignOpen(false);
      refetch();
    } catch (err: any) {
      toast.error('Failed to assign some products');
    } finally {
      setBulkAssigning(false);
    }
  };

  const openAdjustment = (p: any) => {
    setAdjustmentProduct({
      id: p._id || p.id,
      name: p.name,
      stockQuantity: p.stockQuantity
    });
  };

  const stockBadge = (p: any) => {
    const qty = p.stockQuantity || 0;
    const threshold = p.lowStockThreshold || 10;
    if (qty <= 0) return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300">Out of Stock</span>;
    if (qty < threshold) return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">Low ({qty})</span>;
    return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300">{qty}</span>;
  };

  return (
    <div className="space-y-8 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-gray-900/40 p-4 rounded-2xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
            <Package className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Products</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Manage your inventory products and stock levels</p>
          </div>
        </div>
        {user?.role === 'admin' && (
          <div className="flex gap-2 flex-shrink-0">
            {selectedIds.size > 0 && (
              <button
                onClick={() => setBulkAssignOpen(true)}
                className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg transition-all duration-200 hover:opacity-90 hover:scale-105 active:scale-95"
                style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
              >
                <Package className="w-4 h-4" />
                Assign Selected ({selectedIds.size})
              </button>
            )}
            <button
              onClick={openCreate}
              className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg transition-all duration-200 hover:opacity-90 hover:scale-105 active:scale-95"
              style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-sm mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search products..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all shadow-sm"
        />
      </div>

      {error && <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">{error}</div>}

      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[720px]">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="w-[5%] px-4 py-4 text-left">
                  <input 
                    type="checkbox" 
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    onChange={handleSelectAll}
                    checked={products.length > 0 && products.every((p: any) => selectedIds.has(p._id || p.id))}
                  />
                </th>
                <th className="w-[25%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Name</th>
                <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">SKU</th>
                <th className="w-[20%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Category</th>
                <th className="w-[10%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Price</th>
                <th className="w-[10%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Stock</th>
                <th className="w-[15%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Store</th>
                <th className="w-[10%] px-4 py-4 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-4"><div className="h-4 w-4 bg-gray-100 dark:bg-slate-800 rounded"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-1/2"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-1/4"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-1/3"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-1/4"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-12"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-1/4"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-1/4 ml-auto"></div></td>
                  </tr>
                ))
              ) : products.length > 0 ? (
                products.map((p: any) => (
                    <tr key={p._id || p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 transition-colors group">
                    <td className="px-4 py-4">
                      <input 
                        type="checkbox" 
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        checked={selectedIds.has(p._id || p.id)}
                        onChange={(e) => handleSelectOne(p._id || p.id, e.target.checked)}
                      />
                    </td>
                    <td className="px-4 py-4 text-[15px] font-semibold text-slate-800 dark:text-slate-200">{p.name}</td>
                    <td className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400 font-mono">{p.sku}</td>
                    <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-400">{p.category?.name || <span className="text-gray-300 dark:text-slate-300">N/A</span>}</td>
                    <td className="px-4 py-4 text-[15px] font-bold text-slate-800 dark:text-slate-200">{formatCurrency(p.price)}</td>
                    <td className="px-4 py-4">{stockBadge(p)}</td>
                    <td className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">{p.storeId?.name || p.storeName || <span className="text-slate-600 dark:text-slate-300 italic text-xs">—</span>}</td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {user?.role === 'admin' ? (
                          <>
                            <Button variant="ghost" size="icon" title="View Batches" onClick={() => { setViewBatchId(p._id || p.id); setViewBatchName(p.name); }} className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:bg-amber-900/30 rounded-lg">
                              <History className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Adjust Stock" onClick={() => openAdjustment(p)} className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:bg-emerald-900/30 rounded-lg">
                              <Settings2 className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Edit Product" onClick={() => openEdit(p)} className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Delete Product" onClick={() => handleDelete(p._id || p.id)} className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded-lg">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => { setViewBatchId(p._id || p.id); setViewBatchName(p.name); }} className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:bg-amber-900/30 rounded-lg">
                              <History className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => openEdit(p)} className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                              <Pencil className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <div className="bg-gray-50 dark:bg-slate-900/50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Package className="w-8 h-8 text-gray-300 dark:text-slate-300" />
                    </div>
                    <p className="text-gray-500 dark:text-slate-400 font-medium">No products found</p>
                    <p className="text-gray-400 dark:text-slate-400 text-sm">Add a new product to get started.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && products.length > 0 && (
          <DataTablePagination
            page={page}
            setPage={setPage}
            limit={limit}
            setLimit={setLimit}
            total={total}
          />
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">{editId ? 'Edit Product' : 'Add New Product'}</DialogTitle>
            <p className="text-xs text-gray-500 mt-2">
              {categories.length > 0 && `${categories.length} categories available`} • {suppliers.length > 0 && `${suppliers.length} suppliers available`}
            </p>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6 pt-4">
            {/* Product Info Section */}
            <div className="space-y-4 pb-4 border-b border-gray-200 dark:border-slate-700">
              <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2 lg:col-span-2">
                  <Label htmlFor="name" className="text-left block">Product Name <span className="text-destructive">*</span></Label>
                  <Input id="name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required placeholder="Enter product name" />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="sku" className="text-left block">SKU <span className="text-destructive">*</span></Label>
                  <Input id="sku" value={form.sku} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))} required placeholder="Stock Keeping Unit" />
                </div>

                <div className="space-y-2 lg:col-span-2">
                  <Label htmlFor="description" className="text-left block">Description</Label>
                  <Textarea id="description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} placeholder="Additional product details..." />
                </div>
              </div>
            </div>

            {/* Pricing & Stock Section */}
            <div className="space-y-4 pb-4 border-b border-gray-200 dark:border-slate-700">
              <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">Pricing & Stock</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="price" className="text-left block">Unit Price (Rs.) <span className="text-destructive">*</span></Label>
                  <Input id="price" type="number" step="0.01" min={0} value={form.price} onChange={e => setForm(f => ({ ...f, price: parseFloat(e.target.value) || 0 }))} required />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="costPrice" className="text-left block">Cost Price (Rs.) <span className="text-destructive">*</span></Label>
                  <Input id="costPrice" type="number" step="0.01" min={0} value={form.costPrice} onChange={e => setForm(f => ({ ...f, costPrice: parseFloat(e.target.value) || 0 }))} required />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stockQuantity" className="text-left block">Initial Stock</Label>
                  <Input id="stockQuantity" type="number" min={0} value={form.stockQuantity} onChange={e => setForm(f => ({ ...f, stockQuantity: parseInt(e.target.value) || 0 }))} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lowStockThreshold" className="text-left block">Low Stock Alert Level</Label>
                  <Input id="lowStockThreshold" type="number" min={0} value={form.lowStockThreshold} onChange={e => setForm(f => ({ ...f, lowStockThreshold: parseInt(e.target.value) || 0 }))} />
                </div>
              </div>
            </div>

            {/* Category & Supplier Section */}
            <div className="space-y-4 pb-4 border-b border-gray-200 dark:border-slate-700">
              <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">Classification</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="category" className="text-left block">Category <span className="text-destructive">*</span></Label>
                  {categories.length === 0 ? (
                    <div className="text-sm text-gray-500 bg-gray-50 dark:bg-slate-900/50 p-3 rounded border border-gray-200 dark:border-slate-700">
                      Loading categories...
                    </div>
                  ) : (
                    <Select
                      value={form.category}
                      onValueChange={(v: string) => setForm(f => ({ ...f, category: v }))}
                    >
                      <SelectTrigger id="category" className="w-full">
                        <SelectValue placeholder={`Select from ${categories.length} categories`} />
                      </SelectTrigger>
                      <SelectContent className="max-h-80">
                        {categories.map((c: any) => (
                          <SelectItem key={c._id || c.id} value={c._id || c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="supplier" className="text-left block">Supplier <span className="text-destructive">*</span></Label>
                  {suppliers.length === 0 ? (
                    <div className="text-sm text-gray-500 bg-gray-50 dark:bg-slate-900/50 p-3 rounded border border-gray-200 dark:border-slate-700">
                      Loading suppliers...
                    </div>
                  ) : (
                    <Select
                      value={form.supplier}
                      onValueChange={(v: string) => setForm(f => ({ ...f, supplier: v }))}
                    >
                      <SelectTrigger id="supplier" className="w-full">
                        <SelectValue placeholder={`Select from ${suppliers.length} suppliers`} />
                      </SelectTrigger>
                      <SelectContent className="max-h-80">
                        {suppliers.map((s: any) => (
                          <SelectItem key={s._id || s.id} value={s._id || s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </div>

            {/* Store Section */}
            <div className="space-y-4">
              <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">Store Assignment</h3>
              <div className="space-y-2">
                <Label htmlFor="storeId" className="text-left block">Store <span className="text-destructive">*</span></Label>
                {stores.length === 0 ? (
                  <div className="text-sm text-gray-500 bg-gray-50 dark:bg-slate-900/50 p-3 rounded border border-gray-200 dark:border-slate-700">
                    Loading stores...
                  </div>
                ) : (
                  <Select
                    value={form.storeId}
                    onValueChange={(v: string) => setForm(f => ({ ...f, storeId: v }))}
                  >
                    <SelectTrigger id="storeId" className="w-full">
                      <SelectValue placeholder={`Select from ${stores.length} stores`} />
                    </SelectTrigger>
                    <SelectContent className="max-h-80">
                      {stores.map((s: any) => (
                        <SelectItem key={s._id} value={s._id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : editId ? 'Update Product' : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewBatchId} onOpenChange={(open) => !open && setViewBatchId(null)}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Inventory Batches</DialogTitle>
          </DialogHeader>
          {viewBatchId && <BatchList productId={viewBatchId} productName={viewBatchName} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewBatchId(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Assign Modal */}
      <Dialog open={bulkAssignOpen} onOpenChange={setBulkAssignOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Assign Products</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBulkAssign} className="space-y-6 pt-4">
            <div className="space-y-2">
              <Label htmlFor="bulkStoreId" className="text-left block">Target Store <span className="text-destructive">*</span></Label>
              <Select
                value={bulkStoreId}
                onValueChange={setBulkStoreId}
              >
                <SelectTrigger id="bulkStoreId">
                  <SelectValue placeholder="Select Store to Assign" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">-- Unassign from Store --</SelectItem>
                  {stores.map((s: any) => (
                    <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-sm text-slate-500">
              You are about to assign {selectedIds.size} product{selectedIds.size > 1 ? 's' : ''} to the selected store. This will move them from their current assignments.
            </p>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setBulkAssignOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={bulkAssigning || !bulkStoreId}>
                {bulkAssigning ? 'Assigning...' : 'Assign Products'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AdjustmentModal 
        isOpen={!!adjustmentProduct} 
        onClose={() => setAdjustmentProduct(null)} 
        product={adjustmentProduct} 
        onSuccess={refetch} 
      />
    </div>
  );
}

