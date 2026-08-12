import { useCallback, useEffect, useState } from 'react';
import { ScrollText, Search, Filter, AlertCircle, Code2, CheckCircle2, Info, AlertTriangle, XCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { getActivityLogs } from '../lib/api';
import { PageHeader } from './PageHeader';
import { Card, CardContent, CardHeader } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { Input } from './ui/input';
import { cn } from './ui/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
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
    if (act === 'status') return `Changed Status`;
    if (act === 'stock_set') return `Set Stock`;
    if (act === 'adjust') return `Adjusted Stock`;
    if (act === 'login') return 'Logged In';
    if (act === 'logout') return 'Logged Out';
    return `${act.charAt(0).toUpperCase() + act.slice(1)} ${resourceName}`;
  }
  return action;
};

const getLogLevelInfo = (action: string, meta: any) => {
  if (action.includes('delete') || action.includes('remove') || action.includes('fail')) {
    return { level: 'WARNING', color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800', icon: <AlertTriangle className="size-3.5 mr-1" /> };
  }
  if (action.includes('error') || action.includes('exception')) {
    return { level: 'ERROR', color: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800', icon: <XCircle className="size-3.5 mr-1" /> };
  }
  if (action.includes('create') || action.includes('update') || action.includes('login') || action.includes('success') || action.includes('approve') || action.includes('adjust')) {
    return { level: 'SUCCESS', color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800', icon: <CheckCircle2 className="size-3.5 mr-1" /> };
  }
  return { level: 'INFO', color: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800', icon: <Info className="size-3.5 mr-1" /> };
};

const getStatusInfo = (action: string) => {
  // Since these logs are written post-action, they are nearly all Completed.
  // We can infer failed if action has fail, or pending if it's an initiation.
  if (action.includes('fail')) return { status: 'Failed', color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30' };
  if (action.includes('initiate') || action.includes('pending')) return { status: 'Pending', color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30' };
  return { status: 'Completed', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30' };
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
  const actorName = row.actor?.name || row.actor?.email || 'System';
  const actionName = formatActionName(row.action);
  const { level, color: levelColor, icon: LevelIcon } = getLogLevelInfo(row.action, row.meta);
  const { status, color: statusColor } = getStatusInfo(row.action);
  
  const isExpandable = devMode;

  return (
    <>
      <tr 
        className={cn("border-b border-border/40 hover:bg-muted/30 transition-colors group", isExpandable && "cursor-pointer")}
        onClick={() => isExpandable && setExpanded(!expanded)}
      >
        <td className="px-4 py-3 whitespace-nowrap">
          <div className="text-[13px] font-medium text-foreground">{row.createdAt ? new Date(row.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{row.createdAt ? new Date(row.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''}</div>
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider", levelColor)}>
            {LevelIcon} {level}
          </span>
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <div className="text-sm font-semibold text-foreground">{row.resource || 'System'}</div>
          {row.resourceId && <div className="text-[10px] font-mono text-muted-foreground mt-0.5" title={row.resourceId}>ID: {row.resourceId.slice(-6).toUpperCase()}</div>}
        </td>
        <td className="px-4 py-3">
          <div className="text-sm font-medium text-foreground">{actionName}</div>
          {row.meta?.details && <div className="text-[12px] text-muted-foreground mt-0.5 line-clamp-1">{row.meta.details as string}</div>}
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
              {actorName.charAt(0).toUpperCase()}
            </div>
            <div className="text-sm font-medium text-foreground">{actorName}</div>
          </div>
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <span className={cn("inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold", statusColor)}>
            {status}
          </span>
        </td>
        {devMode && (
          <td className="px-4 py-3 text-right">
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground group-hover:text-foreground" onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}>
              {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </Button>
          </td>
        )}
      </tr>
      
      {isExpandable && expanded && (
        <tr className="bg-muted/10 border-b border-border/40">
          <td colSpan={devMode ? 7 : 6} className="p-0">
            <div className="px-6 py-4 grid grid-cols-1 lg:grid-cols-2 gap-6 bg-slate-50 dark:bg-slate-900/50 shadow-inner">
               <div>
                  <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Code2 className="size-4 text-indigo-500 dark:text-indigo-400" /> Raw Metadata Payload
                  </h4>
                  <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-all font-mono bg-white dark:bg-gray-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 max-h-[250px] overflow-y-auto shadow-sm">
                    {row.meta && Object.keys(row.meta).length > 0
                      ? JSON.stringify(row.meta, null, 2)
                      : 'No metadata payload attached.'}
                  </pre>
               </div>
               <div>
                  <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <AlertCircle className="size-4 text-rose-500 dark:text-rose-400" /> System Trace
                  </h4>
                  <div className="text-sm bg-white dark:bg-gray-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm divide-y divide-slate-100">
                     <div className="flex justify-between py-2 px-2">
                        <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">Internal Action Key</span>
                        <span className="font-mono text-xs text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{row.action}</span>
                     </div>
                     <div className="flex justify-between py-2 px-2">
                        <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">Target Resource</span>
                        <span className="font-mono text-xs text-slate-800 dark:text-slate-200">{row.resource}</span>
                     </div>
                     <div className="flex justify-between py-2 px-2">
                        <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">Actor UUID</span>
                        <span className="font-mono text-xs text-slate-800 dark:text-slate-200">{row.actor?._id || 'SYSTEM_INTERNAL'}</span>
                     </div>
                     <div className="flex justify-between py-2 px-2">
                        <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">Exact Timestamp</span>
                        <span className="font-mono text-xs text-slate-800 dark:text-slate-200">{row.createdAt ? new Date(row.createdAt).toISOString() : 'N/A'}</span>
                     </div>
                  </div>
               </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// --- Main Component ---

export function ActivityLogs() {
  const [data, setData] = useState<LogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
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

  useEffect(() => { load(); }, [load]);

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
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="System Activity Log"
          subtitle="Comprehensive audit trail of all actions and modifications across the platform."
          icon={<ScrollText className="size-6 text-indigo-600 dark:text-indigo-400" />}
        />
        <div className="flex items-center space-x-2 bg-white dark:bg-gray-900 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <Switch id="dev-mode" checked={devMode} onCheckedChange={setDevMode} />
          <Label htmlFor="dev-mode" className="text-sm font-bold text-slate-600 dark:text-slate-400 cursor-pointer">Developer View</Label>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden flex flex-col">
        <div className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 p-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="relative flex items-center w-full sm:max-w-md">
              <Search className="size-4 text-slate-500 dark:text-slate-400 absolute left-3" />
              <Input
                placeholder="Search by ID, User, or Email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-10 w-full bg-white dark:bg-gray-900 border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            
            <div className="flex gap-3 w-full sm:w-auto">
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-full sm:w-[160px] h-10 bg-white dark:bg-gray-900 border-slate-200 dark:border-slate-700 font-medium">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Filter className="size-4" />
                    <SelectValue placeholder="Action Type" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="created">Created</SelectItem>
                  <SelectItem value="updated">Updated</SelectItem>
                  <SelectItem value="deleted">Deleted</SelectItem>
                  <SelectItem value="system">System Auth</SelectItem>
                </SelectContent>
              </Select>

              <Select value={resourceFilter || 'all'} onValueChange={(v) => { setResourceFilter(v === 'all' ? '' : v); setPage(1); }}>
                <SelectTrigger className="w-full sm:w-[160px] h-10 bg-white dark:bg-gray-900 border-slate-200 dark:border-slate-700 font-medium text-slate-600 dark:text-slate-400">
                  <SelectValue placeholder="Module/Resource" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Modules</SelectItem>
                  <SelectItem value="Order">Order Management</SelectItem>
                  <SelectItem value="Product">Product Catalog</SelectItem>
                  <SelectItem value="User">User Auth</SelectItem>
                  <SelectItem value="Sale">Sales Module</SelectItem>
                  <SelectItem value="Purchase">Purchase Module</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        
        {error && (
          <div className="m-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/30 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="size-4" /> {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest whitespace-nowrap">Timestamp</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest whitespace-nowrap">Log Level</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest whitespace-nowrap">Module</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Action Performed</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest whitespace-nowrap">Performed By</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest whitespace-nowrap">Status</th>
                {devMode && <th className="px-4 py-3.5 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Trace</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white dark:bg-gray-900">
              {loading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: devMode ? 7 : 6 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-full" /></td>
                    ))}
                  </tr>
                ))
              ) : filteredData.length === 0 && !error ? (
                <tr>
                  <td colSpan={devMode ? 7 : 6} className="px-4 py-24 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="bg-slate-50 dark:bg-slate-900/50 w-16 h-16 flex items-center justify-center rounded-full mb-4">
                        <ScrollText className="size-8 text-slate-600 dark:text-slate-300" />
                      </div>
                      <h3 className="text-base font-bold text-slate-700 dark:text-slate-300 mb-1">No activities found</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Try adjusting your search or filters to find what you're looking for.</p>
                      {(searchQuery || actionFilter !== 'all' || resourceFilter) && (
                        <Button variant="outline" onClick={() => { setSearchQuery(''); setActionFilter('all'); setResourceFilter(''); }} className="mt-4 bg-white dark:bg-gray-900">
                          Clear Filters
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredData.map((row) => <ActivityLogRow key={row._id} row={row} devMode={devMode} />)
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
            <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Page {page} of {totalPages}</span>
              <span className="text-slate-600 dark:text-slate-300">|</span>
              <span>{total} total records</span>
            </div>
            <div className="flex items-center gap-3">
              <Select value={String(limit)} onValueChange={v => { setLimit(Number(v)); setPage(1); }}>
                <SelectTrigger className="w-[110px] h-9 text-xs bg-white dark:bg-gray-900 border-slate-200 dark:border-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 25, 50, 100].map(s => <SelectItem key={s} value={String(s)}>{s} / page</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))} className="h-9 bg-white dark:bg-gray-900">
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)} className="h-9 bg-white dark:bg-gray-900">
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


