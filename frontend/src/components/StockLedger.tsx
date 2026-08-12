import { useCallback, useEffect, useState, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import {
  BookMarked, Search, Filter, TrendingUp, TrendingDown, Edit,
  Package, ArrowUpCircle, ArrowDownCircle, AlertTriangle, BarChart3,
  Download, RefreshCw, X, ChevronLeft, ChevronRight, Eye, Calendar,
  Printer, LayoutList, AlignJustify, Clock, FileText, User2, Boxes
} from 'lucide-react';
import { getStockLedger, getStockLedgerSummary, downloadStockLedgerCsv } from '../lib/api';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { formatCurrency } from '../utils/formatCurrency';

// ─── Types ────────────────────────────────────────────────────────────────────

type LedgerRow = {
  _id: string;
  delta: number;
  quantityAfter: number;
  productTotalAfter: number;
  source: string;
  sourceId?: string;
  createdAt?: string;
  product?: { name?: string; sku?: string; price?: number };
  warehouse?: { name?: string; code?: string };
  actor?: { name?: string; email?: string };
  meta?: Record<string, unknown>;
};

type Summary = {
  currentStock: number;
  totalStockValue: number;
  totalStockIn: number;
  totalStockOut: number;
  lowStockItems: number;
  totalTransactions: number;
  trend?: { date: string; in: number; out: number }[];
};

type Filters = {
  search: string;
  source: string;
  direction: string;
  dateFrom: string;
  dateTo: string;
};

type DatePreset = 'today' | '7d' | '30d' | 'month' | 'custom';

function getPresetDates(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const fmt = (d: Date) => d.toISOString().split('T')[0];
  const today = fmt(now);
  if (preset === 'today') return { from: today, to: today };
  if (preset === '7d') { const d = new Date(now); d.setDate(d.getDate() - 7); return { from: fmt(d), to: today }; }
  if (preset === '30d') { const d = new Date(now); d.setDate(d.getDate() - 30); return { from: fmt(d), to: today }; }
  if (preset === 'month') { const d = new Date(now.getFullYear(), now.getMonth(), 1); return { from: fmt(d), to: today }; }
  return { from: '', to: '' };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const SOURCE_LABELS: Record<string, string> = {
  'sale': 'Sale',
  'purchase': 'Purchase',
  'adjustment': 'Adjustment',
  'adjustment.set': 'Stock Set',
  'order.reserve': 'Order Reserve',
  'order.release': 'Order Release',
  'order.delete_restore': 'Order Restore',
  'sale_return.approve': 'Sale Return',
  'purchase_return.approve': 'Purchase Return',
  'legacy.migration': 'Migration',
};

function getTxStyle(row: LedgerRow) {
  if (row.source === 'adjustment' || row.source === 'adjustment.set') {
    return { bg: 'bg-blue-50 dark:bg-blue-900/30', badge: 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300', icon: <Edit className="w-3.5 h-3.5" />, dot: 'bg-blue-500', label: 'Adjustment' };
  }
  if (row.delta > 0) {
    return { bg: 'bg-emerald-50 dark:bg-emerald-900/50', badge: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300', icon: <TrendingUp className="w-3.5 h-3.5" />, dot: 'bg-emerald-500', label: 'Stock In' };
  }
  if (row.delta < 0) {
    return { bg: 'bg-rose-50 dark:bg-rose-900/50', badge: 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300', icon: <TrendingDown className="w-3.5 h-3.5" />, dot: 'bg-rose-500', label: 'Stock Out' };
  }
  return { bg: '', badge: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400', icon: <Edit className="w-3.5 h-3.5" />, dot: 'bg-slate-400', label: 'No Change' };
}

function fmtDate(d?: string) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ─── Summary Cards ─────────────────────────────────────────────────────────────

function SummaryCards({ summary, loading }: { summary: Summary | null; loading: boolean }) {
  const cards = [
    { label: 'Current Stock', value: summary?.currentStock?.toLocaleString() ?? '—', icon: <Package className="w-5 h-5" />, color: 'from-indigo-500 to-purple-600', sub: 'Total units across all products' },
    { label: 'Stock Value', value: summary?.totalStockValue != null ? formatCurrency(summary.totalStockValue) : '—', icon: <BarChart3 className="w-5 h-5" />, color: 'from-emerald-500 to-teal-600', sub: 'At current selling price' },
    { label: 'Total Stock In', value: summary?.totalStockIn?.toLocaleString() ?? '—', icon: <ArrowUpCircle className="w-5 h-5" />, color: 'from-sky-500 to-blue-600', sub: 'Units added across all time' },
    { label: 'Total Stock Out', value: summary?.totalStockOut?.toLocaleString() ?? '—', icon: <ArrowDownCircle className="w-5 h-5" />, color: 'from-orange-500 to-red-500', sub: 'Units removed across all time' },
    { label: 'Low Stock Items', value: summary?.lowStockItems?.toLocaleString() ?? '—', icon: <AlertTriangle className="w-5 h-5" />, color: 'from-amber-500 to-yellow-600', sub: 'Products below threshold' },
    { label: 'Total Transactions', value: summary?.totalTransactions?.toLocaleString() ?? '—', icon: <BookMarked className="w-5 h-5" />, color: 'from-rose-500 to-pink-600', sub: 'Ledger entries matching filters' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-4 flex flex-col gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white bg-gradient-to-br ${c.color} shadow-md`}>
              {c.icon}
            </div>
            <div>
              {loading ? (
                <div className="h-6 w-20 bg-slate-100 dark:bg-slate-800 rounded animate-pulse mb-1" />
              ) : (
                <div className="text-xl font-bold text-slate-800 dark:text-slate-200">{c.value}</div>
              )}
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">{c.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">{c.sub}</div>
            </div>
          </div>
        ))}
      </div>
      {/* Mini Trend Chart */}
      {summary?.trend && summary.trend.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5 h-64 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Inventory Flow Trend</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Stock IN vs OUT over selected period</p>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.trend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={(v) => v ? String(v).substring(5) : ''} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' }}
                  labelStyle={{ fontSize: '12px', fontWeight: 'bold', color: '#334155', marginBottom: '4px' }}
                />
                <Line type="monotone" dataKey="in" name="Stock In" stroke="#10b981" strokeWidth={3} dot={false} activeDot={{ r: 6, strokeWidth: 0, fill: '#10b981' }} />
                <Line type="monotone" dataKey="out" name="Stock Out" stroke="#f43f5e" strokeWidth={3} dot={false} activeDot={{ r: 6, strokeWidth: 0, fill: '#f43f5e' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Row Detail Modal ──────────────────────────────────────────────────────────

function RowDetailModal({ row, onClose }: { row: LedgerRow; onClose: () => void }) {
  const { badge, label, icon, dot } = getTxStyle(row);
  const qtyIn  = row.delta > 0 ? row.delta : 0;
  const qtyOut = row.delta < 0 ? Math.abs(row.delta) : 0;
  const before = row.productTotalAfter - row.delta;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-gray-900/20 flex items-center justify-center text-white">{icon}</div>
            <div>
              <div className="text-white font-bold text-base">{label}</div>
              <div className="text-white/70 text-xs font-mono">{SOURCE_LABELS[row.source] || row.source}</div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white dark:bg-gray-900/10 hover:bg-white dark:bg-gray-900/20 text-white transition-all"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Stock movement summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Before</div>
              <div className="text-xl font-bold text-slate-700 dark:text-slate-300">{before}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">units</div>
            </div>
            <div className={`rounded-xl p-3 text-center border ${row.delta > 0 ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-100 dark:border-emerald-800/50' : row.delta < 0 ? 'bg-rose-50 dark:bg-rose-900/30 border-rose-100 dark:border-rose-800/50' : 'bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-800'}`}>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Change</div>
              <div className={`text-xl font-bold ${row.delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : row.delta < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>{row.delta > 0 ? '+' : ''}{row.delta}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">units</div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">After</div>
              <div className="text-xl font-bold text-indigo-700 dark:text-indigo-300">{row.productTotalAfter}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">units</div>
            </div>
          </div>
          {/* Details grid */}
          <div className="grid grid-cols-2 gap-3">
            {([
              ['Product', row.product?.name || '—', <Package className="w-3.5 h-3.5" />],
              ['SKU', row.product?.sku || '—', <FileText className="w-3.5 h-3.5" />],
              ['Warehouse', row.warehouse?.name ? `${row.warehouse.name}${row.warehouse.code ? ' (' + row.warehouse.code + ')' : ''}` : '—', <Boxes className="w-3.5 h-3.5" />],
              ['Staff / Actor', row.actor?.name || row.actor?.email || 'System', <User2 className="w-3.5 h-3.5" />],
              ['Reference ID', row.sourceId ? row.sourceId.toString().slice(-8).toUpperCase() : '—', <FileText className="w-3.5 h-3.5" />],
              ['Timestamp', fmtDate(row.createdAt), <Clock className="w-3.5 h-3.5" />],
              ['Qty In', qtyIn > 0 ? `+${qtyIn} units` : '—', <ArrowUpCircle className="w-3.5 h-3.5" />],
              ['Qty Out', qtyOut > 0 ? `−${qtyOut} units` : '—', <ArrowDownCircle className="w-3.5 h-3.5" />],
            ] as [string, string, React.ReactNode][]).map(([k, v, ic]) => (
              <div key={k} className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 flex gap-2.5">
                <div className="mt-0.5 text-slate-500 dark:text-slate-400 flex-shrink-0">{ic}</div>
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{k}</div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5 break-all">{v}</div>
                </div>
              </div>
            ))}
          </div>
          {/* Meta/notes */}
          {row.meta && Object.keys(row.meta).length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-100 dark:border-amber-800/50 rounded-xl p-3">
              <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1.5">Notes / Meta</div>
              <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{JSON.stringify(row.meta, null, 2)}</pre>
            </div>
          )}
          {/* Transaction type badge */}
          <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${badge}`}><span className={`w-2 h-2 rounded-full ${dot}`} />{SOURCE_LABELS[row.source] || row.source}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{row._id?.slice(-12)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const PAGE_SIZES = [10, 25, 50, 100];
const ALL = '__all';
const PRESETS: { label: string; key: DatePreset }[] = [
  { label: 'Today', key: 'today' },
  { label: '7 Days', key: '7d' },
  { label: '30 Days', key: '30d' },
  { label: 'This Month', key: 'month' },
];

export function StockLedger() {
  const [data, setData] = useState<LedgerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimitState] = useState(() => {
    const saved = localStorage.getItem('app_pagination_limit');
    return saved ? parseInt(saved, 10) : 25;
  });
  const setLimit = (l: number) => { setLimitState(l); localStorage.setItem('app_pagination_limit', l.toString()); };
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [selectedRow, setSelectedRow] = useState<LedgerRow | null>(null);
  const [compact, setCompact] = useState(false);
  const [activePreset, setActivePreset] = useState<DatePreset | null>(null);
  const [exporting, setExporting] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const [filters, setFilters] = useState<Filters>({ search: '', source: ALL, direction: ALL, dateFrom: '', dateTo: '' });
  const [applied, setApplied] = useState<Filters>({ search: '', source: ALL, direction: ALL, dateFrom: '', dateTo: '' });

  const hasActiveFilters = !!(applied.search || (applied.source !== ALL) || (applied.direction !== ALL) || applied.dateFrom || applied.dateTo);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getStockLedger({
        page, limit,
        search: applied.search || undefined,
        source: applied.source !== ALL ? applied.source : undefined,
        direction: applied.direction !== ALL ? applied.direction : undefined,
        dateFrom: applied.dateFrom || undefined,
        dateTo: applied.dateTo || undefined,
      });
      setData(res.data ?? []);
      setTotal(res.totalRecords ?? res.total ?? 0);
      setTotalPages(res.totalPages ?? Math.ceil((res.totalRecords ?? res.total ?? 0) / limit));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load ledger');
      setData([]); setTotal(0);
    } finally { setLoading(false); }
  }, [page, limit, applied]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try { setSummary(await getStockLedgerSummary()); }
    catch { /* silently fail */ }
    finally { setSummaryLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadSummary(); }, [loadSummary]);

  const applyFilters = () => { setPage(1); setApplied({ ...filters }); };
  const clearFilters = () => {
    const empty: Filters = { search: '', source: ALL, direction: ALL, dateFrom: '', dateTo: '' };
    setFilters(empty); setApplied(empty); setPage(1); setActivePreset(null);
  };
  const applyPreset = (preset: DatePreset) => {
    const { from, to } = getPresetDates(preset);
    const updated = { ...filters, dateFrom: from, dateTo: to };
    setFilters(updated); setApplied(updated); setPage(1); setActivePreset(preset);
  };
  const handlePrint = () => window.print();

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      await downloadStockLedgerCsv({
        ...(applied.source !== ALL && { source: applied.source }),
        ...(applied.search && { search: applied.search }),
        ...(applied.dateFrom && { dateFrom: applied.dateFrom }),
        ...(applied.dateTo && { dateTo: applied.dateTo }),
      });
    } catch (err) {
      console.error('Failed to export CSV', err);
    } finally {
      setExporting(false);
    }
  };

  const startRow = (page - 1) * limit + 1;
  const endRow = Math.min(page * limit, total);

  return (
    <div className="space-y-6 px-4 sm:px-6 lg:px-8 print:px-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-gray-900/40 p-4 rounded-2xl print:hidden">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0 bg-gradient-to-br from-violet-500 to-indigo-600">
            <BookMarked className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Stock Ledger</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Complete inventory movement audit trail · {total.toLocaleString()} records</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => { load(); loadSummary(); }} className="gap-2">
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
          <button onClick={() => setCompact(c => !c)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border transition-all ${compact ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-300 text-indigo-700 dark:text-indigo-300' : 'bg-white dark:bg-gray-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50'}`}>
            {compact ? <AlignJustify className="w-4 h-4" /> : <LayoutList className="w-4 h-4" />}
            {compact ? 'Comfortable' : 'Compact'}
          </button>
          <button onClick={handlePrint} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 transition-all">
            <Printer className="w-4 h-4" /> Print
          </button>
          <button disabled={exporting} onClick={handleExportCsv} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 transition-all disabled:opacity-50">
            {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <SummaryCards summary={summary} loading={summaryLoading} />

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-4 space-y-3 print:hidden">
        {/* Quick date presets */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex-shrink-0">Quick:</span>
          {PRESETS.map(p => (
            <button key={p.key} onClick={() => applyPreset(p.key)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${ activePreset === p.key ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-gray-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:text-indigo-600 dark:text-indigo-400' }`}>
              {p.label}
            </button>
          ))}
          {hasActiveFilters && <button onClick={clearFilters} className="ml-auto px-3 py-1 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:bg-rose-900/30 transition-all flex items-center gap-1"><X className="w-3 h-3" /> Clear All</button>}
        </div>
        {/* Advanced filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
            <Input placeholder="Search product name or SKU..." value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} className="pl-9" onKeyDown={e => e.key === 'Enter' && applyFilters()} />
          </div>
          <Select value={filters.source} onValueChange={v => setFilters(f => ({ ...f, source: v }))}>
            <SelectTrigger className="w-[170px]"><div className="flex items-center gap-2"><Filter className="w-4 h-4 text-slate-500 dark:text-slate-400" /><SelectValue placeholder="Transaction Type" /></div></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All Types</SelectItem>
              <SelectItem value="sale">Sale</SelectItem>
              <SelectItem value="purchase">Purchase</SelectItem>
              <SelectItem value="adjustment">Adjustment</SelectItem>
              <SelectItem value="adjustment.set">Stock Set</SelectItem>
              <SelectItem value="order.reserve">Order Reserve</SelectItem>
              <SelectItem value="order.release">Order Release</SelectItem>
              <SelectItem value="sale_return.approve">Sale Return</SelectItem>
              <SelectItem value="purchase_return.approve">Purchase Return</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filters.direction} onValueChange={v => setFilters(f => ({ ...f, direction: v }))}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Direction" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All Directions</SelectItem>
              <SelectItem value="in">Stock In (+)</SelectItem>
              <SelectItem value="out">Stock Out (−)</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400 flex-shrink-0" />
            <input type="date" value={filters.dateFrom} onChange={e => { setFilters(f => ({ ...f, dateFrom: e.target.value })); setActivePreset('custom'); }} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" />
            <span className="text-slate-500 dark:text-slate-400 text-sm">to</span>
            <input type="date" value={filters.dateTo} onChange={e => { setFilters(f => ({ ...f, dateTo: e.target.value })); setActivePreset('custom'); }} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900 outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" />
          </div>
          <Button onClick={applyFilters} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
            <Filter className="w-4 h-4" /> Apply
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        {error && (
          <div className="m-4 p-3 bg-red-50 dark:bg-red-900/30 border border-red-100 dark:border-red-800/50 text-red-600 dark:text-red-400 text-sm rounded-xl">{error}</div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 sticky top-0 z-10">
              <tr>
                <th className="w-10 px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">#</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date & Time</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Product / SKU</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Type</th>
                <th className="px-4 py-3.5 text-center text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Qty In</th>
                <th className="px-4 py-3.5 text-center text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-widest">Qty Out</th>
                <th className="px-4 py-3.5 text-center text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Balance</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Warehouse</th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Staff</th>
                <th className="px-4 py-3.5 text-center text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 9 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-full" /></td>
                    ))}
                  </tr>
                ))
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 rounded-2xl bg-slate-50 dark:bg-slate-900/50 flex items-center justify-center">
                        <BookMarked className="w-8 h-8 text-slate-600 dark:text-slate-300" />
                      </div>
                      <p className="font-semibold text-slate-600 dark:text-slate-400">No ledger entries found</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Try adjusting or clearing your filters</p>
                      {hasActiveFilters && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
                    </div>
                  </td>
                </tr>
              ) : (
                data.map((row, idx) => {
                  const { bg, badge, dot, label, icon } = getTxStyle(row);
                  const py = compact ? 'py-2' : 'py-3.5';
                  const qtyIn  = row.delta > 0 ? row.delta : null;
                  const qtyOut = row.delta < 0 ? Math.abs(row.delta) : null;
                  return (
                    <tr key={row._id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-900/50 transition-colors group ${idx % 2 === 0 ? '' : 'bg-slate-50 dark:bg-slate-900/50'} ${bg}`}>
                      <td className={`px-4 ${py} text-xs text-slate-500 dark:text-slate-400 font-mono`}>{startRow + idx}</td>
                      <td className={`px-4 ${py}`}>
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">{row.createdAt ? new Date(row.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</div>
                        {!compact && <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{row.createdAt ? new Date(row.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''}</div>}
                      </td>
                      <td className={`px-4 ${py}`}>
                        <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">{row.product?.name || <span className="text-slate-500 dark:text-slate-400">—</span>}</div>
                        {!compact && <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">{row.product?.sku || ''}</div>}
                      </td>
                      <td className={`px-4 ${py}`}>
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${dot}`} />
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${badge}`}>{icon}{SOURCE_LABELS[row.source] || row.source}</span>
                        </div>
                      </td>
                      <td className={`px-4 ${py} text-center`}>
                        {qtyIn != null ? <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 rounded-lg">+{qtyIn}</span> : <span className="text-slate-600 dark:text-slate-300">—</span>}
                      </td>
                      <td className={`px-4 ${py} text-center`}>
                        {qtyOut != null ? <span className="text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 px-2 py-0.5 rounded-lg">−{qtyOut}</span> : <span className="text-slate-600 dark:text-slate-300">—</span>}
                      </td>
                      <td className={`px-4 ${py} text-center`}>
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 tabular-nums bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">{row.productTotalAfter}</span>
                      </td>
                      <td className={`px-4 ${py} text-sm text-slate-600 dark:text-slate-400`}>{row.warehouse?.name || <span className="text-slate-500 dark:text-slate-400">—</span>}</td>
                      <td className={`px-4 ${py} text-sm text-slate-600 dark:text-slate-400`}>{row.actor?.name || row.actor?.email || <span className="text-slate-500 dark:text-slate-400 italic">System</span>}</td>
                      <td className={`px-4 ${py} text-center`}>
                        <button onClick={() => setSelectedRow(row)} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:bg-indigo-900/30 opacity-0 group-hover:opacity-100 transition-all" title="View Details">
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {total > 0 ? <>Showing <strong className="text-slate-800 dark:text-slate-200">{startRow}–{endRow}</strong> of <strong className="text-slate-800 dark:text-slate-200">{total}</strong> records</> : 'No records'}
            </span>
            <Select value={String(limit)} onValueChange={v => { setLimit(Number(v)); setPage(1); }}>
              <SelectTrigger className="w-[100px] h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map(s => <SelectItem key={s} value={String(s)}>{s} / page</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(1)} className="h-8 w-8 p-0 text-xs">«</Button>
            <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)} className="h-8 gap-1">
              <ChevronLeft className="w-4 h-4" /> Prev
            </Button>
            <span className="px-3 py-1.5 text-sm bg-white dark:bg-gray-900 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-slate-700 dark:text-slate-300 min-w-[100px] text-center">
              {page} / {totalPages}
            </span>
            <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage(p => p + 1)} className="h-8 gap-1">
              Next <ChevronRight className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage(totalPages)} className="h-8 w-8 p-0 text-xs">»</Button>
          </div>
        </div>
      </div>

      {selectedRow && <RowDetailModal row={selectedRow} onClose={() => setSelectedRow(null)} />}
    </div>
  );
}

