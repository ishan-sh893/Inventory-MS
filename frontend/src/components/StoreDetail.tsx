import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Store, Users, MapPin, TrendingUp, Package, Plus, Trash2, ArrowLeft } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import axiosInstance from '../services/axios';
import { Store as IStore } from '../contexts/StoreContext';
import { formatCurrency } from '../utils/formatCurrency';
import { useAuth } from '../contexts/AuthContext';

// Simple inline modal to avoid adding new UI primitives. Replace with app Dialog when available.
function Modal({ open, onClose, children }: any) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card rounded-lg p-6 w-full max-w-lg"> 
        {children}
        <div className="mt-4 text-right">
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
}

export function StoreDetail() {
  const { id } = useParams();
  const [store, setStore] = useState<IStore | null>(null);
  const [stats, setStats] = useState({ totalRevenue: 0, totalSales: 0, totalProducts: 0 });
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const [assignOpen, setAssignOpen] = useState(false);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchAll = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [storeRes, statsRes, staffRes] = await Promise.all([
        axiosInstance.get(`/stores/${id}`),
        axiosInstance.get(`/stores/${id}/stats`),
        axiosInstance.get(`/stores/${id}/staff`)
      ]);
      setStore(storeRes.data);
      setStats(statsRes.data);
      setStaff(staffRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [id]);

  if (loading) return <div className="p-8 text-center text-muted-foreground">Loading store data...</div>;
  if (!store) return <div className="p-8 text-center text-destructive">Store not found</div>;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/stores"><ArrowLeft className="size-5" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Store className="size-6 text-primary" />
            {store.name}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm flex items-center gap-2">
            <MapPin className="size-4" /> {store.address}, {store.city} | Currency: {store.currency}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <Link to={`/products?storeId=${id}`} className="text-sm">
          <Button size="sm" className="gap-2"><Package className="size-4" /> View Products</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border rounded-xl p-6 dark:bg-slate-900/50">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <TrendingUp className="size-5 text-green-500" />
            <h3 className="font-semibold text-foreground">Total Revenue</h3>
          </div>
          <p className="text-3xl font-bold text-foreground">{formatCurrency(stats.totalRevenue)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-6 dark:bg-slate-900/50">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Package className="size-5 text-blue-500" />
            <h3 className="font-semibold text-foreground">Products in Store</h3>
          </div>
          <p className="text-3xl font-bold text-foreground">{stats.totalProducts}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-6 dark:bg-slate-900/50">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Users className="size-5 text-purple-500" />
            <h3 className="font-semibold text-foreground">Assigned Staff</h3>
          </div>
          <p className="text-3xl font-bold text-foreground">{staff.length}</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl shadow-sm dark:bg-slate-900/50 overflow-hidden mt-8">
        <div className="p-6 border-b border-border flex justify-between items-center bg-muted/20">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Users className="size-5" /> Staff Members
          </h2>
          {user?.role === 'admin' ? (
            <Button size="sm" className="gap-2" onClick={async () => {
              setErrorMsg(null);
              setAssignOpen(true);
              // Fetch users for selection (basic list)
              try {
                const { data } = await axiosInstance.get('/users');
                setUsersList(data || []);
              } catch (err) {
                console.error(err);
                setErrorMsg('Failed to load users');
              }
            }}><Plus className="size-4" /> Assign Staff</Button>
          ) : (
            <div className="text-sm text-muted-foreground">Only admins can assign staff</div>
          )}
        </div>
        <div className="p-0">
          {staff.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No staff assigned to this store.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Email</th>
                  <th className="px-6 py-3 font-medium">Role</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {staff.map(staffUser => (
                  <tr key={staffUser._id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-foreground">{staffUser.name}</td>
                    <td className="px-6 py-4 text-muted-foreground">{staffUser.email}</td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary uppercase">
                        {staffUser.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {user?.role === 'admin' ? (
                        <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={async () => {
                          setActionLoading(true);
                          try {
                            await axiosInstance.delete(`/stores/${id}/remove-staff/${staffUser._id}`);
                            await fetchAll();
                          } catch (err: any) {
                            console.error(err);
                            setErrorMsg(err?.response?.data?.message || 'Failed to remove staff');
                          } finally {
                            setActionLoading(false);
                          }
                        }}>
                          <Trash2 className="size-4" />
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={assignOpen} onClose={() => setAssignOpen(false)}>
        <h3 className="text-lg font-semibold mb-2">Assign Staff to {store?.name}</h3>
        {errorMsg ? <div className="text-destructive mb-2">❌ {errorMsg}</div> : null}
        <div className="mb-3">
          <label className="block text-sm mb-1">Select user</label>
          {usersList.length === 0 ? (
            <div className="text-sm text-muted-foreground">No users available to assign.</div>
          ) : (
            <select className="w-full p-2 border rounded" value={selectedUserId || ''} onChange={(e) => setSelectedUserId(e.target.value)}>
              <option value="">-- Select user --</option>
              {usersList.map(u => (
                <option key={u._id} value={u._id}>{u.name} — {u.email}</option>
              ))}
            </select>
          )}
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
          <Button onClick={async () => {
            if (!selectedUserId) { setErrorMsg('Please select a user'); return; }
            setActionLoading(true);
            setErrorMsg(null);
            try {
              await axiosInstance.post(`/stores/${id}/assign-staff`, { userId: selectedUserId });
              setAssignOpen(false);
              await fetchAll();
            } catch (err: any) {
              console.error(err);
              setErrorMsg(err?.response?.data?.message || 'Failed to assign staff');
            } finally { setActionLoading(false); }
          }}>{actionLoading ? 'Assigning...' : 'Assign'}</Button>
        </div>
      </Modal>
    </div>
  );
}
