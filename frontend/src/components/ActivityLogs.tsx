import { useCallback, useEffect, useState } from 'react';
import { ScrollText, PlusCircle, Trash2, Edit, User, Info, Search, Filter, Code2, AlertCircle } from 'lucide-react';
import { getActivityLogs } from '../lib/api';
import { PageHeader } from './PageHeader';
import { Card, CardContent, CardHeader } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { Input } from './ui/input';
import { cn } from './ui/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { formatCurrency } from '../utils/formatCurrency';
import { Switch } from './ui/switch';
import { Label } from './ui/label';

type LogRow = {
  _id: string;
  action: string;
  resource: string;
  resourceId?: string;
  meta?: Record<string, unknown>;
  createdAt?: string;
  actor?: { _id?: string; name?: string; email?: string; role?: string };
};

// --- Helper Functions ---

const formatActionName = (action: string) => {
  if (!action) return 'Unknown Action';
  const parts = action.split('.');
  if (parts.length === 2) {
    const [resource, act] = parts;
    const resourceName = resource.charAt(0).toUpperCase() + resource.slice(1);
    
    if (act === 'create') return `Created ${resourceName}`;
    if (act === 'update') return `Updated ${resourceName}`;
    if (act === 'delete') return `Deleted ${resourceName}`;
    if (act === 'status') return `${resourceName} Status Changed`;
    if (act === 'stock_set') return `Stock Set for ${resourceName}`;
    if (act === 'adjust') return `${resourceName} Adjusted`;
    if (act === 'login') return 'User Logged In';
    if (act === 'logout') return 'User Logged Out';
    
    return `${act.charAt(0).toUpperCase() + act.slice(1)} ${resourceName}`;
  }
  return action;
};

const formatActionDetails = (action: string, meta: Record<string, any> | undefined, actorName: string) => {
  if (action === 'user.login' || action === 'user.logout') {
    return `${actorName || 'User'} securely authenticated with the system.`;
  }
  
  if (!meta) return 'System processed this action without additional metadata.';
  
  try {
    if (action === 'order.create') {
      const amount = meta.totalAmount ? formatCurrency(meta.totalAmount as number) : '';
      const lines = meta.lines ? `${meta.lines} items` : 'items';
      const orderNum = meta.orderNumber ? `Order #${meta.orderNumber}` : 'A new order';
      return `${orderNum} was successfully created with ${lines} totaling ${amount}.`;
    }
    if (action === 'order.update') {
       const orderNum = meta.orderNumber ? `Order #${meta.orderNumber}` : 'The order';
       return `${orderNum} details were modified by the user.`;
    }
    if (action === 'order.status') {
       return `The order's fulfillment status was transitioned to "${meta.status || 'unknown'}".`;
    }
    if (action === 'order.delete') {
       return `An order record was permanently deleted from the system.`;
    }
    if (action === 'product.update') {
      const fields = meta.fields && Array.isArray(meta.fields) ? meta.fields.join(', ') : '';
      return `Product information was updated. ${fields ? `Modified fields: ${fields}.` : ''}`;
    }
    if (action === 'product.create') {
      return `A new product catalog entry was added to the system.`;
    }
    if (action === 'inventory.adjust') {
      const delta = Number(meta.delta);
      const direction = delta > 0 ? 'increased' : 'decreased';
      const reason = meta.reason ? ` Reason provided: "${meta.reason}".` : '';
      return `Physical stock was manually ${direction} by ${Math.abs(delta)} units.${reason}`;
    }
    if (action.startsWith('purchase.')) {
       const qty = meta.quantity ? `${meta.quantity} units` : '';
       return `A supply purchase order was logged${qty ? ' for ' + qty : ''}.`;
    }
    
    // Generic fallback for unknown actions
    return `System action "${action}" completed successfully.`;
  } catch (e) {
    return 'Details available in developer mode.';
  }
};

const getActionVisuals = (action: string) => {
  if (action.includes('create') || action.includes('add')) {
    return { icon: <PlusCircle className="size-4" />, color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400' };
  }
  if (action.includes('delete') || action.includes('remove')) {
    return { icon: <Trash2 className="size-4" />, color: 'text-rose-600 bg-rose-100 dark:bg-rose-900/30 dark:text-rose-400' };
  }
  if (action.includes('update') || action.includes('edit') || action.includes('status') || action.includes('adjust') || action.includes('set')) {
    return { icon: <Edit className="size-4" />, color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400' };
  }
  if (action.includes('login') || action.includes('logout')) {
    return { icon: <User className="size-4" />, color: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-400' };
  }
  return { icon: <Info className="size-4" />, color: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-400' };
};

const formatRelativeTime = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) return 'Just now';
  
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours} hr ago`;
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return `1 day ago`;
  if (diffInDays < 30) return `${diffInDays} days ago`;
  
  return date.toLocaleDateString();
};

// --- Row Component ---

function ActivityLogRow({ row, devMode }: { row: LogRow; devMode: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const actorName = row.actor?.name || 'System';
  const actionName = formatActionName(row.action);
  const details = formatActionDetails(row.action, row.meta, actorName);
  const { icon: Icon, color: colorClass } = getActionVisuals(row.action);

  return (
    <div className="flex flex-col border-b border-border/40 last:border-0 hover:bg-muted/20 transition-colors">
      <div 
        className={cn("flex items-start p-5 gap-4", devMode ? "cursor-pointer" : "")}
        onClick={() => devMode && setExpanded(!expanded)}
      >
        <div className={cn("p-2.5 rounded-full shrink-0 mt-0.5", colorClass)}>
          {Icon}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold text-foreground text-sm tracking-tight">{actionName}</span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed mb-1.5">{details}</p>
          <div className="text-[13px] text-muted-foreground flex items-center gap-1.5">
            <span className="font-medium text-foreground/70">{actorName}</span>
            {row.actor?.email && <span>• {row.actor.email}</span>}
          </div>
        </div>

        <div className="text-right shrink-0 min-w-[100px] flex flex-col items-end gap-2">
           <div className="text-[13px] text-muted-foreground font-medium" title={row.createdAt ? new Date(row.createdAt).toLocaleString() : ''}>
              {row.createdAt ? formatRelativeTime(row.createdAt) : '—'}
           </div>
           {devMode && (
              <Button variant="ghost" size="sm" className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground">
                {expanded ? 'Hide Code' : 'View Code'}
              </Button>
           )}
        </div>
      </div>
      
      {devMode && expanded && (
        <div className="px-5 pb-5 pt-1 ml-[52px]">
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border border-border/50">
             <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Code2 className="size-3.5" /> Raw Metadata
                </h4>
                <pre className="text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap break-all font-mono bg-background p-3 rounded-lg border border-border/50 max-h-[180px] overflow-y-auto">
                  {row.meta && Object.keys(row.meta).length > 0
                    ? JSON.stringify(row.meta, null, 2)
                    : 'No metadata payload.'}
                </pre>
             </div>
             <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <AlertCircle className="size-3.5" /> Technical Trace
                </h4>
                <div className="space-y-0.5 text-sm bg-background p-2 rounded-lg border border-border/50">
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Action Key</span>
                      <span className="font-mono text-[11px] font-medium">{row.action}</span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Resource</span>
                      <span className="font-mono text-[11px] font-medium">{row.resource} {row.resourceId ? `(${row.resourceId})` : ''}</span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Actor UID</span>
                      <span className="font-mono text-[11px] font-medium">{row.actor?._id || 'SYSTEM'}</span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Timestamp</span>
                      <span className="font-mono text-[11px] font-medium">{row.createdAt ? new Date(row.createdAt).toISOString() : 'N/A'}</span>
                   </div>
                </div>
             </div>
           </div>
        </div>
      )}
    </div>
  );
}

// --- Main Component ---

export function ActivityLogs() {
  const [data, setData] = useState<LogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [resourceFilter, setResourceFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [devMode, setDevMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getActivityLogs(page, limit, resourceFilter !== 'all' && resourceFilter ? resourceFilter : undefined);
      setData(res.data ?? []);
      setTotal(res.total ?? 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load activity logs');
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, limit, resourceFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  // Client-side filtering
  const filteredData = data.filter((row) => {
    let matchesSearch = true;
    let matchesAction = true;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      matchesSearch = 
        (row.resourceId?.toLowerCase().includes(query) ?? false) || 
        (row.actor?.name?.toLowerCase().includes(query) ?? false) ||
        (row.actor?.email?.toLowerCase().includes(query) ?? false);
    }

    if (actionFilter !== 'all') {
       if (actionFilter === 'created') matchesAction = row.action.includes('create') || row.action.includes('add');
       else if (actionFilter === 'updated') matchesAction = row.action.includes('update') || row.action.includes('edit') || row.action.includes('status') || row.action.includes('adjust') || row.action.includes('set');
       else if (actionFilter === 'deleted') matchesAction = row.action.includes('delete') || row.action.includes('remove');
       else if (actionFilter === 'system') matchesAction = row.action.includes('login') || row.action.includes('logout');
    }

    return matchesSearch && matchesAction;
  });

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <PageHeader
          title="Activity Log"
          subtitle="Audit trail of system events."
          icon={<ScrollText className="size-5" />}
        />
        <div className="flex items-center space-x-2 bg-muted/40 px-3 py-2 rounded-lg border border-border/50 shadow-sm">
          <Switch id="dev-mode" checked={devMode} onCheckedChange={setDevMode} />
          <Label htmlFor="dev-mode" className="text-sm font-medium cursor-pointer">Developer Mode</Label>
        </div>
      </div>

      <Card className="border-border/60 shadow-sm overflow-hidden">
        <CardHeader className="bg-muted/10 border-b border-border/40 p-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="relative flex items-center w-full sm:w-[320px]">
              <Search className="size-4 text-muted-foreground absolute left-3" />
              <Input
                placeholder="Search events, names, emails..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full bg-background/50 focus:bg-background transition-colors"
              />
            </div>
            
            <div className="flex gap-3 w-full sm:w-auto">
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-full sm:w-[150px] bg-background/50 focus:bg-background">
                  <div className="flex items-center gap-2">
                    <Filter className="size-4 opacity-50" />
                    <SelectValue placeholder="Action" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="created">Created</SelectItem>
                  <SelectItem value="updated">Updated</SelectItem>
                  <SelectItem value="deleted">Deleted</SelectItem>
                  <SelectItem value="system">System / Login</SelectItem>
                </SelectContent>
              </Select>

              <Select value={resourceFilter || 'all'} onValueChange={(v) => { setResourceFilter(v === 'all' ? '' : v); setPage(1); }}>
                <SelectTrigger className="w-full sm:w-[150px] bg-background/50 focus:bg-background">
                  <SelectValue placeholder="Resource" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Resources</SelectItem>
                  <SelectItem value="Order">Orders</SelectItem>
                  <SelectItem value="Product">Products</SelectItem>
                  <SelectItem value="User">Users</SelectItem>
                  <SelectItem value="Sale">Sales</SelectItem>
                  <SelectItem value="Purchase">Purchases</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="p-0 bg-background">
          {error && (
            <div className="m-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="flex flex-col">
            {loading && (
              <div className="p-6 space-y-6">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <Skeleton className="size-10 rounded-full shrink-0" />
                    <div className="space-y-2.5 flex-1 pt-1">
                      <Skeleton className="h-4 w-1/4" />
                      <Skeleton className="h-3 w-2/3" />
                      <Skeleton className="h-2 w-1/5 mt-2" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loading && filteredData.map((row) => (
              <ActivityLogRow key={row._id} row={row} devMode={devMode} />
            ))}

            {!loading && filteredData.length === 0 && !error && (
              <div className="py-20 text-center text-muted-foreground flex flex-col items-center justify-center">
                <div className="bg-muted/30 p-4 rounded-full mb-4">
                   <ScrollText className="size-8 opacity-30" />
                </div>
                <h3 className="font-medium text-foreground mb-1">No activities found</h3>
                <p className="text-sm">We couldn't find any logs matching your current filters.</p>
                {(searchQuery || actionFilter !== 'all' || resourceFilter) && (
                   <Button variant="link" onClick={() => { setSearchQuery(''); setActionFilter('all'); setResourceFilter(''); }} className="mt-2 text-primary">
                     Clear filters
                   </Button>
                )}
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground p-4 border-t border-border/40 bg-muted/10">
              <span className="font-medium">
                Page {page} of {totalPages} <span className="opacity-50 mx-1">·</span> {total} total entries
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="bg-background"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="bg-background"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
