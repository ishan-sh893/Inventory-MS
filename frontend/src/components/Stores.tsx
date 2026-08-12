import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Store, Plus, Search, MapPin, Phone, MoreVertical, Edit2, Trash2, Building } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import axiosInstance from '../services/axios';
import { Store as IStore } from '../contexts/StoreContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Label } from './ui/label';

export function Stores() {
  const [stores, setStores] = useState<IStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newStore, setNewStore] = useState({ name: '', address: '', city: '', phone: '', currency: 'USD' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchStores();
  }, []);

  const fetchStores = async () => {
    try {
      const { data } = await axiosInstance.get('/stores');
      setStores(data);
    } catch (error) {
      console.error('Failed to fetch stores', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredStores = stores.filter(store => 
    store.name.toLowerCase().includes(search.toLowerCase()) ||
    store.city?.toLowerCase().includes(search.toLowerCase())
  );

  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await axiosInstance.post('/stores', newStore);
      setStores([...stores, data]);
      setIsAddOpen(false);
      setNewStore({ name: '', address: '', city: '', phone: '', currency: 'USD' });
    } catch (error) {
      console.error('Failed to create store', error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Stores & Locations</h1>
          <p className="text-muted-foreground mt-1">Manage all physical and digital store branches</p>
        </div>
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="size-4" />
              Add New Store
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Create New Store</DialogTitle>
              <DialogDescription>
                Add a new physical or digital branch.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddStore} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Store Name *</Label>
                <Input id="name" required value={newStore.name} onChange={e => setNewStore({...newStore, name: e.target.value})} placeholder="e.g. Downtown Branch" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input id="city" value={newStore.city} onChange={e => setNewStore({...newStore, city: e.target.value})} placeholder="e.g. New York" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input id="address" value={newStore.address} onChange={e => setNewStore({...newStore, address: e.target.value})} placeholder="Full address" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={newStore.phone} onChange={e => setNewStore({...newStore, phone: e.target.value})} placeholder="Contact number" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                <Input id="currency" value={newStore.currency} onChange={e => setNewStore({...newStore, currency: e.target.value})} placeholder="USD, EUR, GBP..." />
              </div>
              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Store'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative mb-6 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input 
          placeholder="Search stores by name or city..." 
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 rounded-xl bg-muted/50 animate-pulse border border-border" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStores.map(store => (
            <div key={store._id} className="group relative flex flex-col justify-between rounded-xl border border-border bg-card p-5 hover:shadow-lg transition-all duration-300 dark:bg-slate-900/50">
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Building className="size-5" />
                    </div>
                    <div>
                      <Link to={`/stores/${store._id}`} className="font-semibold text-lg text-foreground hover:text-primary transition-colors">
                        {store.name}
                      </Link>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          store.status === 'active' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                          store.status === 'closed' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                          'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}>
                          {store.status.charAt(0).toUpperCase() + store.status.slice(1)}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreVertical className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>
                        <Edit2 className="mr-2 size-4" /> Edit Details
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive focus:text-destructive">
                        <Trash2 className="mr-2 size-4" /> Close Store
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="space-y-2.5 text-sm text-muted-foreground mt-6">
                  <div className="flex items-center gap-2">
                    <MapPin className="size-4 opacity-70" />
                    <span className="truncate">{store.address || 'No address set'}, {store.city || ''}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="size-4 opacity-70" />
                    <span>{store.phone || 'No phone set'}</span>
                  </div>
                </div>
              </div>
              
              <div className="mt-6 pt-4 border-t border-border flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  Currency: <span className="font-semibold text-foreground uppercase">{store.currency}</span>
                </div>
                <Button variant="outline" size="sm" asChild className="h-8 px-3 text-xs">
                  <Link to={`/stores/${store._id}`}>Manage Store</Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
