import { useCallback, useEffect, useState } from 'react';
import { BookMarked, Search, Filter, AlertCircle, Code2, TrendingUp, TrendingDown, Edit, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { getStockLedger } from '../lib/api';
import { PageHeader } from './PageHeader';
import { Card, CardContent, CardHeader } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Input } from './ui/input';
import { cn } from './ui/utils';
import { Switch } from './ui/switch';
import { Label } from './ui/label';

type Row = {
  _id: string;
  delta: number;
  quantityAfter: number;
  productTotalAfter: number;
  source: string;
  sourceId?: string;
  createdAt?: string;
  product?: { name?: string; sku?: string };
  warehouse?: { name?: string; code?: string };
  actor?: { _id?: string; name?: string; email?: string };
  meta?: any;
};

// --- Helper Functions ---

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

const getMovementDetails = (row: Row) => {
  const deltaStr = Math.abs(row.delta) + ' units';
  const reasonStr = row.meta?.reason ? ` (Reason: ${row.meta.reason})` : '';

  if (row.delta > 0) {
    if (row.source === 'purchase') return `${deltaStr} added from incoming supply.`;
    if (row.source === 'adjustment') return `Stock manually increased by ${deltaStr} due to audit/adjustment.${reasonStr}`;
    if (row.source === 'sale_return') return `${deltaStr} returned to inventory.`;
    return `${deltaStr} added to inventory.`;
  } else if (row.delta < 0) {
    if (row.source === 'sale') return `${deltaStr} sold and fulfilled.`;
    if (row.source === 'adjustment') return `Stock manually decreased by ${deltaStr} due to audit/adjustment.${reasonStr}`;
    if (row.source.includes('reserve')) return `${deltaStr} reserved for pending order.`;
    if (row.source === 'purchase_return') return `${deltaStr} returned to supplier.`;
    return `${deltaStr} removed from inventory.`;
  } else {
    return `Inventory audit logged with no net change.${reasonStr}`;
  }
};

const getMovementVisuals = (row: Row) => {
  if (row.source === 'adjustment') {
    return { title: 'Adjustment', icon: <Edit className="size-4" />, color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400' };
  }
  if (row.delta > 0) {
    return { title: 'Stock Added', icon: <TrendingUp className="size-4" />, color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400' };
  }
  if (row.delta < 0) {
    return { title: 'Stock Removed', icon: <TrendingDown className="size-4" />, color: 'text-rose-600 bg-rose-100 dark:bg-rose-900/30 dark:text-rose-400' };
  }
  return { title: 'No Change', icon: <Info className="size-4" />, color: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-400' };
};

// --- Row Component ---

function StockLedgerRow({ row, devMode }: { row: Row; devMode: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const details = getMovementDetails(row);
  const { title, icon: Icon, color: colorClass } = getMovementVisuals(row);
  const actorName = row.actor?.name || 'System Action';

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
            <span className="font-semibold text-foreground text-sm tracking-tight">{title}</span>
            {row.product && (
              <span className="text-xs text-muted-foreground bg-muted px-2.5 py-0.5 rounded-full truncate max-w-[200px] border border-border/50">
                {row.product.name}
              </span>
            )}
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed mb-1.5">{details}</p>
          <div className="text-[13px] text-muted-foreground flex items-center gap-1.5">
            <span className="font-medium text-foreground/70">By {actorName}</span>
          </div>
        </div>

        <div className="text-right shrink-0 min-w-[120px] flex flex-col items-end gap-2">
           <div className="text-[13px] text-muted-foreground font-medium" title={row.createdAt ? new Date(row.createdAt).toLocaleString() : ''}>
              {row.createdAt ? formatRelativeTime(row.createdAt) : '—'}
           </div>
           
           <div className="text-xs font-mono bg-muted/60 px-2.5 py-1 rounded-md text-foreground/80 border border-border/40 shadow-sm">
             Balance: {row.productTotalAfter}
           </div>

           {devMode && (
              <Button variant="ghost" size="sm" className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground mt-0.5">
                {expanded ? 'Hide Trace' : 'Trace Data'}
              </Button>
           )}
        </div>
      </div>

      {devMode && expanded && (
        <div className="px-5 pb-5 pt-1 ml-[52px]">
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border border-border/50">
             <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Code2 className="size-3.5" /> Raw Trace Data
                </h4>
                <div className="space-y-0.5 text-sm bg-background p-2 rounded-lg border border-border/50">
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Source Flag</span>
                      <span className="font-mono text-[11px] font-medium">{row.source}</span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Source Ref ID</span>
                      <span className="font-mono text-[11px] font-medium">{row.sourceId || 'N/A'}</span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Actor UID</span>
                      <span className="font-mono text-[11px] font-medium">{row.actor?._id || 'SYSTEM'}</span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Product SKU</span>
                      <span className="font-mono text-[11px] font-medium">{row.product?.sku || 'N/A'}</span>
                   </div>
                </div>
             </div>
             <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <AlertCircle className="size-3.5" /> Ledger State
                </h4>
                <div className="space-y-0.5 text-sm bg-background p-2 rounded-lg border border-border/50">
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Delta (Change)</span>
                      <span className={cn("font-mono text-[11px] font-bold", row.delta > 0 ? "text-emerald-600" : row.delta < 0 ? "text-rose-600" : "")}>
                        {row.delta > 0 ? '+' : ''}{row.delta}
                      </span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Warehouse Qty After</span>
                      <span className="font-mono text-[11px] font-medium">{row.quantityAfter}</span>
                   </div>
                   <div className="flex justify-between py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
                      <span className="text-muted-foreground text-xs">Global Balance After</span>
                      <span className="font-mono text-[11px] font-medium">{row.productTotalAfter}</span>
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

export function StockLedger() {
  const [data, setData] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [productFilter, setProductFilter] = useState('');
  const [appliedProduct, setAppliedProduct] = useState('');
  const ALL_SOURCES_VALUE = '__all';
  const [sourceFilter, setSourceFilter] = useState(ALL_SOURCES_VALUE);
  const [appliedSource, setAppliedSource] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [devMode, setDevMode] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getStockLedger(page, limit, appliedProduct || undefined, appliedSource || undefined);
      setData(res.data ?? []);
      setTotal(res.total ?? 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load stock ledger');
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedProduct, appliedSource]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <PageHeader
          title="Stock Ledger"
          subtitle="Human-readable inventory movements and balances."
          icon={<BookMarked className="size-5" />}
        />
        <div className="flex items-center space-x-2 bg-muted/40 px-3 py-2 rounded-lg border border-border/50 shadow-sm">
          <Switch id="dev-mode" checked={devMode} onCheckedChange={setDevMode} />
          <Label htmlFor="dev-mode" className="text-sm font-medium cursor-pointer">Developer Mode</Label>
        </div>
      </div>

      <Card className="border-border/60 shadow-sm overflow-hidden">
        <CardHeader className="bg-muted/10 border-b border-border/40 p-4">
          <form
            className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedProduct(productFilter.trim());
              setAppliedSource(sourceFilter === ALL_SOURCES_VALUE ? '' : sourceFilter);
            }}
          >
            <div className="relative flex items-center w-full sm:w-[320px]">
              <Search className="size-4 text-muted-foreground absolute left-3" />
              <Input
                placeholder="Search Product ID..."
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                className="pl-9 w-full bg-background/50 focus:bg-background transition-colors"
              />
            </div>

            <div className="flex gap-3 w-full sm:w-auto">
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger className="w-full sm:w-[160px] bg-background/50 focus:bg-background">
                  <div className="flex items-center gap-2">
                    <Filter className="size-4 opacity-50" />
                    <SelectValue placeholder="All Sources" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SOURCES_VALUE}>All Movements</SelectItem>
                  <SelectItem value="adjustment">Manual Adjustments</SelectItem>
                  <SelectItem value="sale">Sales</SelectItem>
                  <SelectItem value="purchase">Purchases</SelectItem>
                  <SelectItem value="order.reserve">Reservations</SelectItem>
                  <SelectItem value="order.release">Releases</SelectItem>
                </SelectContent>
              </Select>
              
              <Button type="submit" variant="secondary">
                Apply Filters
              </Button>
            </div>
          </form>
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

            {!loading && data.map((row) => (
              <StockLedgerRow key={row._id} row={row} devMode={devMode} />
            ))}

            {!loading && data.length === 0 && !error && (
              <div className="py-20 text-center text-muted-foreground flex flex-col items-center justify-center">
                <div className="bg-muted/30 p-4 rounded-full mb-4">
                   <BookMarked className="size-8 opacity-30" />
                </div>
                <h3 className="font-medium text-foreground mb-1">No ledger entries found</h3>
                <p className="text-sm">We couldn't find any stock movements matching your filters.</p>
                {(appliedProduct || appliedSource) && (
                   <Button variant="link" onClick={() => { setProductFilter(''); setSourceFilter(ALL_SOURCES_VALUE); setAppliedProduct(''); setAppliedSource(''); }} className="mt-2 text-primary">
                     Clear filters
                   </Button>
                )}
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground p-4 border-t border-border/40 bg-muted/10">
              <span className="font-medium">
                Page {page} of {totalPages} <span className="opacity-50 mx-1">·</span> {total} rows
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
