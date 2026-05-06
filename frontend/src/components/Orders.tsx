import { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/formatCurrency';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, ChevronLeft, ChevronRight, ClipboardList, Trash2, ShoppingCart, Edit3 } from 'lucide-react';
import { createOrder, updateOrderStatus, getProducts, updateOrder, deleteOrder } from '../lib/api';
import { useOrders } from '../hooks/useOrders';
import { toast } from 'sonner';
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

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  processing: 'bg-blue-100 text-blue-800 border-blue-200',
  shipped: 'bg-purple-100 text-purple-800 border-purple-200',
  delivered: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-red-100 text-red-800 border-red-200',
};

const STATUS_OPTIONS = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

export function Orders() {
  const navigate = useNavigate();
  const { data: orders, loading, error, page, setPage, total, search, setSearch, refetch, setData, prependItem, updateItemById, removeItemById } = useOrders() as any;
  const [modalOpen, setModalOpen] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [items, setItems] = useState<{ product: string; productName: string; quantity: number; price: number }[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const totalPages = Math.ceil(total / 10);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<any>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editItems, setEditItems] = useState<{ product: string; productName: string; quantity: number; price: number }[]>([]);

  const editTotal = editItems.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.price) || 0), 0);

  const orderTotal = items.reduce((sum, item) => sum + item.quantity * item.price, 0);

  const getOrderItemSummary = (order: any) => {
    const orderItems = Array.isArray(order?.items) ? order.items : [];
    const totalQuantity = orderItems.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 0), 0);
    const lineCount = orderItems.length;

    if (totalQuantity <= 0) return '0 items';

    const quantityLabel = `${totalQuantity} ${totalQuantity === 1 ? 'item' : 'items'}`;
    return lineCount > 1 ? `${quantityLabel} • ${lineCount} lines` : quantityLabel;
  };

  const getOrderItemNames = (order: any) => {
    const orderItems = Array.isArray(order?.items) ? order.items : [];

    return orderItems
      .map((item: any) => {
        const productName = item?.product?.name || item?.productName || 'Unnamed product';
        const quantity = Number(item?.quantity) || 0;
        return quantity > 1 ? `${productName} ×${quantity}` : productName;
      })
      .filter(Boolean)
      .join(', ');
  };

  const { token } = useAuth();

  useEffect(() => {
    if (modalOpen || editModalOpen) {
      setProducts([]);
      getProducts(1, 100).then(res => setProducts(res.data || res)).catch(() => {});
    }
  }, [modalOpen, editModalOpen, token]);

  const addLineItem = () => {
    setItems([...items, { product: '', productName: '', quantity: 1, price: 0 }]);
  };

  const removeLineItem = (idx: number) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  const updateItem = (idx: number, field: string, value: any) => {
    setItems(items.map((item, i) => {
      if (i !== idx) return item;
      if (field === 'product') {
        const normalizedValue = String(value);
        const p = products.find((pr: any) => String(pr._id || pr.id) === normalizedValue);
        return {
          ...item,
          product: normalizedValue,
          productName: p?.name || '',
          price: Number(p?.price) || 0,
        };
      }
      return { ...item, [field]: value };
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) { toast.error('Add at least one line item'); return; }
    if (items.some(i => !i.product)) { toast.error('Please select a product for all items'); return; }
    setSubmitting(true);
    try {
      // Optimistic UI: add a temporary order to the list
      const tempId = `temp-${Date.now()}`;
      const optimisticOrder: any = {
        _id: tempId,
        items: JSON.parse(JSON.stringify(items)),
        notes: notes || '',
        totalAmount: items.reduce((s, it) => s + (it.quantity * it.price), 0),
        status: 'pending',
        orderDate: new Date().toISOString(),
      };
      try { if (typeof prependItem === 'function') prependItem(optimisticOrder); } catch (e) { }

      const result = await createOrder({ items, notes: notes || undefined });
      // replace optimistic item with server result
      try { if (typeof updateItemById === 'function') updateItemById(tempId, result); } catch (e) { }

      toast.success('Order created successfully!');
      setModalOpen(false);
      setItems([]);
      setNotes('');
      refetch();
    } catch (err: any) {
      // rollback optimistic insert
      try { if (typeof removeItemById === 'function') removeItemById(tempId); } catch (e) { }
      toast.error(err.message || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    // optimistic update: set locally, then call API; refetch on failure
    try {
      if (typeof updateItemById === 'function') updateItemById(orderId, { status: newStatus });
      await updateOrderStatus(orderId, newStatus);
      toast.success(`Status updated to ${newStatus}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status');
      refetch();
    }
  };

  const openEdit = (order: any) => {
    setEditingOrder(order);
    setEditNotes(order.notes || '');
    setEditStatus(order.status || 'pending');
    // initialize editable items
    const initial = (order.items || []).map((it: any) => {
      const prodId = it?.product?._id || it?.product || (it?.product?._id);
      return {
        product: prodId ? String(prodId) : '',
        productName: it?.product?.name || it?.productName || '',
        quantity: Number(it?.quantity) || 1,
        price: Number(it?.price) || 0,
      };
    });
    setEditItems(initial);
    setEditModalOpen(true);
  };

  const handleUpdateOrder = async () => {
    if (!editingOrder) return;
    setEditSubmitting(true);
    try {
      await updateOrder(editingOrder._id || editingOrder.id, { notes: editNotes, status: editStatus, items: editItems });
      toast.success('Order updated');
      setEditModalOpen(false);
      setEditingOrder(null);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update order');
    } finally {
      setEditSubmitting(false);
    }
  };

  const addEditItem = () => setEditItems([...editItems, { product: '', productName: '', quantity: 1, price: 0 }]);
  const removeEditItem = (idx: number) => setEditItems(editItems.filter((_, i) => i !== idx));
  const updateEditItem = (idx: number, field: string, value: any) => {
    setEditItems(editItems.map((it, i) => {
      if (i !== idx) return it;
      if (field === 'product') {
        const normalizedValue = String(value);
        const p = products.find((pr: any) => String(pr._id || pr.id) === normalizedValue);
        return {
          ...it,
          product: normalizedValue,
          productName: p?.name || '',
          price: Number(p?.price) || 0,
        };
      }
      return { ...it, [field]: value };
    }));
  };

  const handleDeleteOrder = async (orderId: string) => {
    const ok = window.confirm('Delete this order? This action cannot be undone.');
    if (!ok) return;
    let removedItem: any = null;
    try {
      if (typeof removeItemById === 'function') {
        removedItem = removeItemById(orderId);
      }
      await deleteOrder(orderId);
      toast.success('Order deleted');
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete order');
      if (removedItem && typeof prependItem === 'function') {
        try { prependItem(removedItem); } catch (e) { }
      }
      refetch();
    }
  };

  return (
    <div className="space-y-8 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/40 p-4 rounded-2xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}>
            <ShoppingCart className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Orders</h1>
            <p className="text-sm text-gray-500 mt-0.5">Manage customer orders and fulfillment</p>
          </div>
        </div>
        <button
          onClick={() => { setModalOpen(true); if (items.length === 0) addLineItem(); }}
          className="flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-white text-sm font-semibold shadow-md transition-all duration-200 hover:shadow-lg active:scale-95 flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', width: 'fit-content' }}
        >
          <Plus className="w-4 h-4" />
          New Order
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search orders..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 transition-all shadow-sm"
        />
      </div>

      {error && <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">{error}</div>}

      <div className="bg-white rounded-2xl shadow-lg border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[720px]">
            <thead className="bg-slate-50/50 border-b border-slate-100">
              <tr>
                <th className="w-[14%] px-4 py-3 text-left text-[12px] font-semibold text-slate-600 uppercase tracking-wide">Date</th>
                <th className="w-[36%] px-4 py-3 text-left text-[12px] font-semibold text-slate-600 uppercase tracking-wide">Items</th>
                <th className="w-[12%] px-4 py-3 text-left text-[12px] font-semibold text-slate-600 uppercase tracking-wide">Total</th>
                <th className="w-[20%] px-4 py-3 text-left text-[12px] font-semibold text-slate-600 uppercase tracking-wide">Notes</th>
                <th className="w-[10%] px-4 py-3 text-right text-[12px] font-semibold text-slate-600 uppercase tracking-wide">Status</th>
                <th className="w-[8%] px-4 py-3 text-right text-[12px] font-semibold text-slate-600 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 bg-white">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded w-1/2"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded w-3/4"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded w-1/4"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded w-1/3"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded w-1/4 ml-auto"></div></td>
                  </tr>
                ))
              ) : orders.length > 0 ? (
                orders.map((order: any) => (
                  <tr key={order._id || order.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-4 py-4 text-sm text-slate-700">{new Date(order.orderDate || order.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-4 align-top">
                      <div className="text-[15px] text-slate-800 font-semibold">{getOrderItemSummary(order)}</div>
                      <div className="text-xs text-slate-500 mt-1 max-w-[420px] truncate" title={getOrderItemNames(order)}>
                        <button
                          onClick={() => navigate(`/orders/${order._id || order.id}`)}
                          className="text-left w-full text-xs text-slate-700 hover:underline block text-ellipsis overflow-hidden whitespace-nowrap"
                          aria-label={`View details for order ${order._id || order.id}`}
                        >
                          {getOrderItemNames(order) || 'No item names available'}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[15px] font-bold text-slate-800">{formatCurrency(order.totalAmount)}</td>
                    <td className="px-4 py-4 text-sm text-slate-600 max-w-[260px] truncate">{order.notes || <span className="text-slate-300">No notes</span>}</td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end">
                        <Select
                          value={order.status}
                          onValueChange={(v: string) => handleStatusChange(order._id || order.id, v)}
                        >
                          <SelectTrigger className={`w-[120px] h-9 text-[12px] font-semibold uppercase tracking-wider shadow-sm ${STATUS_COLORS[order.status] || ''}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map(s => (
                              <SelectItem key={s} value={s} className="text-[12px] font-semibold uppercase tracking-wider">
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => navigate(`/orders/${order._id || order.id}`)} title="View order" aria-label={`View order ${order._id || order.id}`} className="hover:bg-slate-100 rounded-md p-2">
                          <ClipboardList className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => openEdit(order)} title="Edit order" aria-label={`Edit order ${order._id || order.id}`} className="hover:bg-slate-100 rounded-md p-2">
                          <Edit3 className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleDeleteOrder(order._id || order.id)} title="Delete order" aria-label={`Delete order ${order._id || order.id}`} className="hover:bg-slate-100 rounded-md p-2">
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                      <ClipboardList className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-gray-500 font-medium">No orders found</p>
                    <p className="text-gray-400 text-sm">Create your first order to get started.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50/50">
            <span className="text-sm text-muted-foreground">Showing <span className="font-semibold text-foreground">{Math.min(orders.length, 10)}</span> of <span className="font-semibold text-foreground">{total}</span> records</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-2xl max-h-[90vh] flex flex-col p-6" style={{ maxWidth: '820px' }}>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gray-900">Create New Order</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-6">
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-amber-50/50 p-4 rounded-xl border border-amber-100">
                <Label className="text-sm font-semibold text-amber-900 uppercase tracking-wider">Line Items</Label>
                <button 
                  type="button"
                  onClick={() => addLineItem()} 
                  className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold shadow-md transition-all duration-200 hover:opacity-90 active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', width: 'fit-content' }}
                >
                  <Plus className="w-4 h-4" /> Add Item
                </button>
              </div>
              
              <div className="space-y-3">
                {items.length > 0 ? items.map((item, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row gap-3 p-4 bg-gray-50 border rounded-lg relative group shadow-sm">
                    <div className="flex-1 space-y-2">
                      <Label className="text-xs text-muted-foreground">Product</Label>
                      <Select value={item.product} onValueChange={(v: string) => updateItem(idx, 'product', v)}>
                        <SelectTrigger className="bg-white">
                          <SelectValue placeholder="Select Product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((p: any) => {
                            const productId = String(p._id || p.id);
                            return (
                              <SelectItem key={productId} value={productId}>
                                {p.name}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                      {item.productName && (
                        <p className="text-xs text-slate-500">Selected: {item.productName}</p>
                      )}
                    </div>
                    <div className="w-full sm:w-24 space-y-2">
                      <Label className="text-xs text-muted-foreground">Quantity</Label>
                      <Input 
                        type="number" 
                        min={1} 
                        value={item.quantity} 
                        onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)} 
                        className="bg-white"
                      />
                    </div>
                    <div className="w-full sm:w-32 space-y-2">
                      <Label className="text-xs text-muted-foreground">Unit Price (Rs.)</Label>
                      <Input 
                        type="number" 
                        step="0.01" 
                        value={item.price} 
                        onChange={e => updateItem(idx, 'price', parseFloat(e.target.value) || 0)} 
                        className="bg-white"
                      />
                    </div>
                    {items.length > 1 && (
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => removeLineItem(idx)}
                        className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-white border shadow-sm opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive hover:text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                )) : (
                  <div className="py-8 text-center border-2 border-dashed rounded-xl bg-gray-50">
                    <p className="text-sm text-muted-foreground">No items added yet.</p>
                    <Button type="button" variant="link" onClick={addLineItem} className="mt-1">Add your first item</Button>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea 
                id="notes" 
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
                rows={3} 
                placeholder="Shipping instructions or internal notes..." 
              />
            </div>

            <div className="bg-primary/5 rounded-xl p-4 flex justify-between items-center border border-primary/10 shadow-sm">
              <div className="text-sm text-muted-foreground font-medium">Order Total Amount</div>
              <div className="text-2xl font-bold text-primary">{formatCurrency(orderTotal)}</div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Creating Order...' : 'Confirm Order'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-2xl max-h-[80vh] flex flex-col" style={{ maxWidth: '700px' }}>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gray-900">Edit Order</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-4 pt-2">
            <div>
              <h4 className="text-sm font-semibold">Items</h4>
              <div className="mt-2 space-y-3">
                {editItems.length > 0 ? editItems.map((item, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row gap-3 p-3 bg-gray-50 border rounded-md relative">
                    <div className="flex-1 space-y-2">
                      <Label className="text-xs text-muted-foreground">Product</Label>
                      <Select value={item.product} onValueChange={(v: string) => updateEditItem(idx, 'product', v)}>
                        <SelectTrigger className="bg-white">
                          <SelectValue placeholder="Select Product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((p: any) => {
                            const productId = String(p._id || p.id);
                            return <SelectItem key={productId} value={productId}>{p.name}</SelectItem>;
                          })}
                        </SelectContent>
                      </Select>
                      {item.productName && <p className="text-xs text-slate-500">Selected: {item.productName}</p>}
                    </div>
                    <div className="w-full sm:w-24 space-y-2">
                      <Label className="text-xs text-muted-foreground">Quantity</Label>
                      <Input type="number" min={1} value={item.quantity} onChange={e => updateEditItem(idx, 'quantity', parseInt(e.target.value) || 1)} />
                    </div>
                    <div className="w-full sm:w-32 space-y-2">
                      <Label className="text-xs text-muted-foreground">Unit Price (Rs.)</Label>
                      <Input type="number" step="0.01" value={item.price} onChange={e => updateEditItem(idx, 'price', parseFloat(e.target.value) || 0)} />
                    </div>
                    {editItems.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => removeEditItem(idx)} className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-white border shadow-sm text-destructive">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                )) : (
                  <div className="py-6 text-center border-2 border-dashed rounded-md bg-gray-50">No items in this order.</div>
                )}

                <div className="flex justify-end">
                  <Button type="button" onClick={addEditItem} className="px-3 py-1">Add Item</Button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={editNotes} onChange={e => setEditNotes(e.target.value)} rows={3} />
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={editStatus} onValueChange={(v: string) => setEditStatus(v)}>
                <SelectTrigger className="bg-white w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="bg-primary/5 rounded-xl p-4 flex justify-between items-center border border-primary/10">
              <div className="text-sm text-muted-foreground font-medium">Order Total Amount</div>
              <div className="text-2xl font-bold text-primary">{formatCurrency(editTotal)}</div>
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button variant="outline" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <div className="flex gap-2">
              <Button variant="destructive" onClick={() => handleDeleteOrder(editingOrder?._id || editingOrder?.id)} disabled={!editingOrder}>Delete</Button>
              <Button onClick={handleUpdateOrder} disabled={editSubmitting}>{editSubmitting ? 'Saving...' : 'Save'}</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
