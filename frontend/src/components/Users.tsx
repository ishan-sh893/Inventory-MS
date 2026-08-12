import { useState } from 'react';
import { Search, Trash2, Users as UsersIcon } from 'lucide-react';
import { useUsers } from '../hooks/useUsers';
import { updateUser, deleteUser } from '../lib/api';
import { toast } from 'sonner';

export function Users() {
  const { data: users, loading, error, search, setSearch, refetch } = useUsers();
  const [submitting, setSubmitting] = useState(false);

  const handleRoleUpdate = async (id: string, role: string) => {
    setSubmitting(true);
    try {
      await updateUser(id, { role });
      toast.success(`Role updated to ${role}`);
      refetch();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!confirm('Are you sure you want to delete this user?')) return;
    try {
      await deleteUser(id);
      toast.success('User deleted');
      refetch();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (error) return <div className="p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 rounded-xl border border-red-100 dark:border-red-800/50">Error loading users: {error}</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0" style={{ background: 'linear-gradient(135deg, #06b6d4, #0891b2)' }}>
            <UsersIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">User Management</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Manage application users and roles</p>
          </div>
        </div>
      </div>

      <div className="relative max-w-sm mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 transition-all shadow-sm"
        />
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="p-8 text-center text-slate-500 dark:text-slate-400">Loading users...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Name</th>
                  <th className="px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Email</th>
                  <th className="px-4 py-4 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Role</th>
                  <th className="px-4 py-4 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {users.map((u: any) => (
                  <tr key={u._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 transition-colors group">
                    <td className="px-4 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{u.name}</td>
                    <td className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">{u.email}</td>
                    <td className="px-4 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        u.role === 'admin' ? 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300' :
                        u.role === 'staff' ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300' :
                        'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}>
                        {u.role?.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-2 text-left">
                        <select
                          value={u.role}
                          disabled={submitting}
                          onChange={(e) => handleRoleUpdate(u._id, e.target.value)}
                          className="text-xs border rounded px-2 py-1 bg-white dark:bg-gray-900 hover:border-slate-400 focus:outline-none"
                        >
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button
                          onClick={() => handleDeleteUser(u._id)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded-lg transition-all"
                          title="Delete User"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && !loading && (
                  <tr>
                    <td colSpan={4} className="px-4 py-16 text-center">
                      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(6,182,212,0.06)' }}>
                        <UsersIcon className="w-8 h-8 text-sky-400" />
                      </div>
                      <p className="text-gray-700 dark:text-slate-300 font-semibold">No users found</p>
                      <p className="text-gray-400 dark:text-slate-400 text-sm">Invite team members to get started.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}


