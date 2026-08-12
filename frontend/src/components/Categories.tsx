import { useState } from 'react';
import { Plus, Search, ChevronLeft, ChevronRight, Grid, Pencil, Trash2 } from 'lucide-react';
import { createCategory, updateCategory, deleteCategory } from '../lib/api';
import { useCategories } from '../hooks/useCategories';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { DataTablePagination } from './ui/data-table-pagination';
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

const emptyForm = { name: '', description: '' };

export function Categories() {
  const { data: categories, loading, error, page, setPage, limit, setLimit, total, search, setSearch, refetch } = useCategories();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [submitting, setSubmitting] = useState(false);
  const totalPages = Math.ceil(total / 10);

  const openCreate = () => { setEditId(null); setForm({ ...emptyForm }); setModalOpen(true); };
  const openEdit = (c: any) => {
    setEditId(c._id || c.id);
    setForm({ name: c.name, description: c.description || '' });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editId) {
        await updateCategory(editId, form);
        toast.success('Category updated!');
      } else {
        await createCategory(form);
        toast.success('Category created!');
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
    if (!confirm('Delete this category?')) return;
    try {
      await deleteCategory(id);
      toast.success('Deleted');
      refetch();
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
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
            <Grid className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Categories</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Manage your product categories</p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg transition-all duration-200 hover:opacity-90 hover:scale-105 active:scale-95 flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', width: 'fit-content' }}
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search categories..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all shadow-sm"
        />
      </div>

      {error && <div className="p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 rounded-xl border border-red-100 dark:border-red-800/50">{error}</div>}

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[720px]">
            <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
                <th className="w-[30%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Name</th>
                <th className="w-[55%] px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Description</th>
                <th className="w-[15%] px-4 py-4 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-lg w-32"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-lg w-56"></div></td>
                    <td className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-lg w-16 ml-auto"></div></td>
                  </tr>
                ))
              ) : categories.length > 0 ? (
                categories.map((c: any) => (
                  <tr key={c._id || c.id} className="hover:bg-indigo-50 dark:bg-indigo-900/50 transition-colors group">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span className="text-[15px] font-semibold text-slate-800 dark:text-slate-200">{c.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">{c.description || <span className="text-slate-600 dark:text-slate-300 italic">No description</span>}</td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit(c)} className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:bg-indigo-900/30 transition-all">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(c._id || c.id)} className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 transition-all">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="px-4 py-16 text-center">
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(99,102,241,0.08)' }}>
                      <Grid className="w-8 h-8 text-indigo-300" />
                    </div>
                    <p className="text-gray-700 dark:text-slate-300 font-semibold">No categories yet</p>
                    <p className="text-gray-400 dark:text-slate-400 text-sm mt-1">Click "Add Category" to create your first one.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && categories.length > 0 && (
          <DataTablePagination
            page={page}
            setPage={setPage}
            limit={limit}
            setLimit={setLimit}
            total={total}
          />
        )}
      </div>

      {/* Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                <Grid className="w-4 h-4 text-white" />
              </div>
              <DialogTitle className="text-lg font-bold text-gray-900 dark:text-gray-100">
                {editId ? 'Edit Category' : 'New Category'}
              </DialogTitle>
            </div>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-sm font-semibold text-gray-700 dark:text-slate-300">
                Category Name <span className="text-red-500 dark:text-red-400">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Electronics, Furniture"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                required
                className="rounded-xl border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-sm font-semibold text-gray-700 dark:text-slate-300">Description</Label>
              <Textarea
                id="description"
                placeholder="Briefly describe this category..."
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={3}
                className="rounded-xl border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 resize-none"
              />
            </div>
            <DialogFooter className="gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-slate-400 bg-gray-100 dark:bg-slate-800 rounded-xl hover:bg-gray-200 dark:bg-slate-700 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white rounded-xl shadow-md transition-all hover:opacity-90 disabled:opacity-60 flex items-center gap-2"
                style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
              >
                {submitting ? 'Saving...' : editId ? 'Update Category' : 'Create Category'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

