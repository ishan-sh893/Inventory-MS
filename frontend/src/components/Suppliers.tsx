import { useState } from 'react';
import { Plus, Search, ChevronLeft, ChevronRight, Truck, Pencil, Trash2, Mail, Phone } from 'lucide-react';
import { createSupplier, updateSupplier, deleteSupplier } from '../lib/api';
import { useSuppliers } from '../hooks/useSuppliers';
import { toast } from 'sonner';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from './ui/dialog';

const emptyForm = { name: '', contactInfo: '', email: '' };

export function Suppliers() {
  const { data: suppliers, loading, error, page, setPage, total, search, setSearch, refetch } = useSuppliers();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [submitting, setSubmitting] = useState(false);
  const totalPages = Math.ceil(total / 10);

  const openCreate = () => { setEditId(null); setForm({ ...emptyForm }); setModalOpen(true); };
  const openEdit = (s: any) => {
    setEditId(s._id || s.id);
    setForm({ name: s.name, contactInfo: s.contactInfo || '', email: s.email || '' });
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

  return (
    <div className="space-y-8 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/40 p-4 rounded-2xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #0ea5e9, #0284c7)' }}>
            <Truck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Suppliers</h1>
            <p className="text-sm text-gray-500 mt-0.5">Manage your vendor relationships</p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg transition-all duration-200 hover:opacity-90 hover:scale-105 active:scale-95 flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #0ea5e9, #0284c7)', width: 'fit-content' }}
        >
          <Plus className="w-4 h-4" />
          Add Supplier
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search suppliers..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-400 transition-all shadow-sm"
        />
      </div>

      {error && <div className="p-3 text-sm text-red-600 bg-red-50 rounded-xl border border-red-100">{error}</div>}

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100">
                <th className="w-[30%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 uppercase tracking-widest">Supplier</th>
                <th className="w-[25%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 uppercase tracking-widest">Contact</th>
                <th className="w-[30%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 uppercase tracking-widest">Email</th>
                <th className="w-[15%] px-4 py-4 text-right text-[11px] font-bold text-slate-500 uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded-lg w-32"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded-lg w-28"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded-lg w-44"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 rounded-lg w-16 ml-auto"></div></td>
                  </tr>
                ))
              ) : suppliers.length > 0 ? (
                suppliers.map((s: any) => (
                  <tr key={s._id || s.id} className="hover:bg-sky-50/30 transition-colors group">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                          style={{ background: 'linear-gradient(135deg, #0ea5e9, #0284c7)' }}>
                          {/* initials intentionally removed */}
                        </div>
                        <span className="text-[15px] font-semibold text-slate-800">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {s.contactInfo ? (
                        <div className="flex items-center gap-1.5 text-[15px] text-slate-600">
                          <Phone className="w-4 h-4 text-slate-400" />
                          {s.contactInfo}
                        </div>
                      ) : <span className="text-slate-300 italic text-[15px]">—</span>}
                    </td>
                    <td className="px-4 py-4">
                      {s.email ? (
                        <div className="flex items-center gap-1.5 text-[15px] text-slate-600">
                          <Mail className="w-4 h-4 text-slate-400" />
                          {s.email}
                        </div>
                      ) : <span className="text-slate-300 italic text-[15px]">—</span>}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit(s)} className="p-2 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-all">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(s._id || s.id)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-4 py-16 text-center">
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(14,165,233,0.08)' }}>
                      <Truck className="w-8 h-8 text-sky-300" />
                    </div>
                    <p className="text-gray-700 font-semibold">No suppliers yet</p>
                    <p className="text-gray-400 text-sm mt-1">Add your first supplier to track inventory sources.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50/50">
            <span className="text-sm text-gray-500">
              Showing <span className="font-semibold text-gray-800">{Math.min(suppliers.length, 10)}</span> of <span className="font-semibold text-gray-800">{total}</span>
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="flex items-center gap-1.5 px-3.5 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-600 hover:border-sky-300 hover:text-sky-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all">
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="flex items-center gap-1.5 px-3.5 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-600 hover:border-sky-300 hover:text-sky-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all">
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #0ea5e9, #0284c7)' }}>
                <Truck className="w-4 h-4 text-white" />
              </div>
              <DialogTitle className="text-lg font-bold text-gray-900">
                {editId ? 'Edit Supplier' : 'New Supplier'}
              </DialogTitle>
            </div>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-sm font-semibold text-gray-700">
                Supplier Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="Acme Corporation"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                required
                className="rounded-xl border-gray-200"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact" className="text-sm font-semibold text-gray-700">Contact Person</Label>
              <Input
                id="contact"
                placeholder="John Smith"
                value={form.contactInfo}
                onChange={e => setForm(f => ({ ...f, contactInfo: e.target.value }))}
                className="rounded-xl border-gray-200"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-semibold text-gray-700">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="contact@acme.com"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                className="rounded-xl border-gray-200"
              />
            </div>
            <DialogFooter className="gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-all">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white rounded-xl shadow-md transition-all hover:opacity-90 disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, #0ea5e9, #0284c7)' }}
              >
                {submitting ? 'Saving...' : editId ? 'Update Supplier' : 'Create Supplier'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
