import { useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye } from 'lucide-react';
import { createSupplier, updateSupplier, deleteSupplier } from '../lib/api';
import { useSuppliers } from '../hooks/useSuppliers';
import { toast } from 'sonner';
import { DataTablePagination } from './ui/data-table-pagination';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from './ui/dialog';

import { useNavigate } from 'react-router-dom';

const emptyForm = { name: '', contactPerson: '', phone: '', email: '', contactInfo: '', address: '', country: '' };

export function Suppliers() {
  const navigate = useNavigate();
  const { data: suppliers, loading, error, page, setPage, limit, setLimit, total, search, setSearch, refetch } = useSuppliers();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [submitting, setSubmitting] = useState(false);

  const openCreate = () => { setEditId(null); setForm({ ...emptyForm }); setModalOpen(true); };
  const openEdit = (s: any) => {
    setEditId(s._id || s.id);
    setForm({ 
      name: s.name || '', 
      contactPerson: s.contactPerson || '', 
      phone: s.phone || '', 
      email: s.email || '',
      contactInfo: s.contactInfo || '',
      address: s.address || '',
      country: s.country || ''
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editId) {
        await updateSupplier(editId, form);
        toast.success('Supplier updated!');
      } else {
        await createSupplier(form);
        toast.success('Supplier created!');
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
    if (!confirm('Delete this supplier?')) return;
    try {
      await deleteSupplier(id);
      toast.success('Deleted');
      refetch();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  // Stats calculated live from real purchase data returned by the API
  const totalPayables = Array.isArray(suppliers)
    ? suppliers.reduce((sum: number, s: any) => sum + (s.totalSpent || 0), 0)
    : 0;

  return (
    <div className="space-y-6 px-4 sm:px-6 lg:px-8 py-6 bg-gray-50/50 dark:bg-gray-900/10 min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Suppliers</h1>
        <button
          onClick={openCreate}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-white text-sm font-medium shadow-sm transition-all hover:opacity-90"
          style={{ backgroundColor: '#5A67D8' }}
        >
          <Plus className="w-4 h-4" />
          Add Supplier
        </button>
      </div>

      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium tracking-wide">Total Suppliers</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{total}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium tracking-wide">Active Suppliers</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{total}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium tracking-wide">Total Payables</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">Rs. {totalPayables.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium tracking-wide">Overdue</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">Rs. 0.00</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white dark:bg-gray-800 p-3 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search suppliers by name, contact, phone"
            className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-600 rounded-md text-sm outline-none focus:border-[#5A67D8] bg-transparent placeholder:text-gray-400"
          />
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select className="border border-gray-200 dark:border-gray-600 rounded-md py-2 px-8 text-sm outline-none bg-white dark:bg-gray-800 focus:border-[#5A67D8] appearance-none" style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23666%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.4-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.7rem top 50%', backgroundSize: '0.65rem auto' }}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button
            onClick={openCreate}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-md text-white text-sm font-medium shadow-sm transition-all hover:opacity-90 whitespace-nowrap"
            style={{ backgroundColor: '#5A67D8' }}
          >
            <Plus className="w-4 h-4" />
            Add Supplier
          </button>
        </div>
      </div>

      {error && <div className="p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 rounded-xl border border-red-100 dark:border-red-800/50">{error}</div>}

      {/* Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700 animate-pulse h-[180px]"></div>
          ))
        ) : suppliers.length > 0 ? (
          suppliers.map((s: any) => (
            <div key={s._id || s.id} className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col justify-between">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-[15px] font-bold text-gray-900 dark:text-gray-100">{s.name}</h3>
                  <p className="text-[13px] text-gray-500 mt-1">{s.contactPerson || s.contactInfo || '—'}</p>
                  <p className="text-[13px] text-gray-500 mt-0.5">{s.phone || '+977 987-456-1230'}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                  Active
                </span>
              </div>
              
              <div className="grid grid-cols-4 gap-2 mb-6 text-left">
                <div>
                  <p className="text-[11px] text-gray-400 dark:text-gray-400 mb-1">Total Purchases</p>
                  <p className="text-[13px] text-gray-800 dark:text-gray-200">{s.totalPurchases ?? 0}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400 dark:text-gray-400 mb-1">Total Spent</p>
                  <p className="text-[13px] text-gray-800 dark:text-gray-200">Rs. {(s.totalSpent || 0).toLocaleString(undefined, {minimumFractionDigits: 1, maximumFractionDigits: 1})}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400 dark:text-gray-400 mb-1">Outstanding</p>
                  <p className="text-[13px] text-gray-800 dark:text-gray-200">Rs. 0</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400 dark:text-gray-400 mb-1">Last Purchase</p>
                  <p className="text-[13px] text-gray-800 dark:text-gray-200">
                    {s.lastPurchaseDate ? new Date(s.lastPurchaseDate).toLocaleDateString() : '—'}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5">
                <button onClick={() => navigate(`/suppliers/${s._id || s.id}`)} className="flex items-center gap-1.5 px-4 py-1.5 rounded-md text-white text-[12px] font-medium shadow-sm hover:opacity-90 transition-colors" style={{ backgroundColor: '#5A67D8' }}>
                  <Eye className="w-3.5 h-3.5" /> View Details
                </button>
                <button onClick={() => openEdit(s)} className="flex items-center gap-1.5 px-4 py-1.5 rounded-md border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors bg-white dark:bg-gray-800">
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button onClick={() => handleDelete(s._id || s.id)} className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-red-600 text-white text-[12px] font-medium shadow-sm hover:bg-red-700 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-16 text-center bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
            <p className="text-gray-500 font-medium text-sm">No suppliers found</p>
          </div>
        )}
      </div>

      {!loading && suppliers.length > 0 && (
        <div className="pt-2">
          <DataTablePagination
            page={page}
            setPage={setPage}
            limit={limit}
            setLimit={setLimit}
            total={total}
          />
        </div>
      )}

      {/* Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-md p-0 overflow-hidden">
          <DialogHeader className="p-5 pb-0">
            <DialogTitle className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              {editId ? 'Edit Supplier' : 'New Supplier'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Supplier Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Acme Corporation"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                required
                className="rounded-md border-gray-200 dark:border-gray-700 focus-visible:ring-1 focus-visible:ring-[#5A67D8] focus-visible:border-[#5A67D8]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contactPerson" className="text-sm font-medium text-gray-700 dark:text-gray-300">Contact Person</Label>
                <Input
                  id="contactPerson"
                  placeholder="e.g. John Smith"
                  value={form.contactPerson || form.contactInfo}
                  onChange={e => setForm(f => ({ ...f, contactPerson: e.target.value }))}
                  className="rounded-md border-gray-200 dark:border-gray-700 focus-visible:ring-1 focus-visible:ring-[#5A67D8] focus-visible:border-[#5A67D8]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-sm font-medium text-gray-700 dark:text-gray-300">Phone Number</Label>
                <Input
                  id="phone"
                  placeholder="e.g. +977 98..."
                  value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  className="rounded-md border-gray-200 dark:border-gray-700 focus-visible:ring-1 focus-visible:ring-[#5A67D8] focus-visible:border-[#5A67D8]"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="e.g. contact@acme.com"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                className="rounded-md border-gray-200 dark:border-gray-700 focus-visible:ring-1 focus-visible:ring-[#5A67D8] focus-visible:border-[#5A67D8]"
              />
            </div>
            <DialogFooter className="pt-4 border-t border-gray-100 dark:border-gray-800 mt-6">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-white rounded-md shadow-sm transition-all hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: '#5A67D8' }}
              >
                {submitting ? 'Saving...' : editId ? 'Update Supplier' : 'Add Supplier'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}


