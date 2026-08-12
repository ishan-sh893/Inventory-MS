import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axiosInstance from '../services/axios';
import { downloadServerInventoryPdf } from '../lib/api';
import { toast } from 'sonner';
import { formatCurrency } from '../utils/formatCurrency';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Filter,
  Search,
  Sigma,
  SlidersHorizontal,
  Building2,
  TrendingUp,
} from 'lucide-react';

type InventoryStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

type InventoryItem = {
  sku: string;
  name: string;
  category: string;
  qtyInStock: number;
  reorderPoint: number;
  unitCost: number; // per unit, NPR
};



function getStatus(item: Pick<InventoryItem, 'qtyInStock' | 'reorderPoint'>): InventoryStatus {
  if (item.qtyInStock <= 0) return 'out_of_stock';
  if (item.qtyInStock <= item.reorderPoint) return 'low_stock';
  return 'in_stock';
}

function statusLabel(status: InventoryStatus) {
  if (status === 'in_stock') return 'In Stock';
  if (status === 'low_stock') return 'Low Stock';
  return 'Out of Stock';
}

function statusBadgeClasses(status: InventoryStatus) {
  // Keep colors utilitarian: amber accent (#F59E0B), critical red.
  if (status === 'in_stock') {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200';
  }
  if (status === 'low_stock') {
    return 'border-amber-500/40 bg-amber-500/10 text-amber-200';
  }
  return 'border-red-500/40 bg-red-500/10 text-red-200';
}

function useAnimatedNumber(target: number, durationMs = 900) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const from = display;
    const to = target;
    const delta = to - from;

    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Ease-out curve for a more “enterprise UI” feel.
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + delta * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return display;
}

import {
  Chart,
  ArcElement,
  Legend,
  DoughnutController,
  CategoryScale,
  LinearScale
} from 'chart.js/auto';

// Register necessary components for treeshaking or use 'chart.js/auto' for simplicity.
// Since we imported from 'chart.js/auto', registration is automatic.

export function InventoryReport() {
  const { user } = useAuth();
  const categories = useMemo(() => ['Fasteners', 'Electronics', 'Safety', 'Packaging', 'Hardware'], []);

  // Realistic mock data: 20+ items, across 4-5 categories, with critical stock levels mixed in.
  const allItems: InventoryItem[] = useMemo(
    () => [
      { sku: 'FAST-1042', name: 'Stainless Flange Bolt M8x30', category: 'Fasteners', qtyInStock: 122, reorderPoint: 60, unitCost: 0.85 },
      { sku: 'FAST-1088', name: 'Nylock Nut M10 (Assorted)', category: 'Fasteners', qtyInStock: 47, reorderPoint: 60, unitCost: 0.42 },
      { sku: 'FAST-1120', name: 'Socket Head Cap Screw M6x20', category: 'Fasteners', qtyInStock: 0, reorderPoint: 40, unitCost: 0.31 },
      { sku: 'FAST-1177', name: 'Wedge Anchor Sleeve 1/2in', category: 'Fasteners', qtyInStock: 19, reorderPoint: 25, unitCost: 2.1 },
      { sku: 'EL-2004', name: 'ESD Wrist Strap (Industrial)', category: 'Electronics', qtyInStock: 81, reorderPoint: 50, unitCost: 5.75 },
      { sku: 'EL-2031', name: 'Barcode Scanner Cradle (Dock)', category: 'Electronics', qtyInStock: 22, reorderPoint: 30, unitCost: 18.4 },
      { sku: 'EL-2099', name: 'RJ45 Ethernet Patch Cable 2m', category: 'Electronics', qtyInStock: 0, reorderPoint: 80, unitCost: 3.2 },
      { sku: 'EL-2165', name: 'USB-C Data Cable 1m (Shielded)', category: 'Electronics', qtyInStock: 63, reorderPoint: 50, unitCost: 2.75 },
      { sku: 'SAFE-3010', name: 'Cut-Resistant Gloves Level A', category: 'Safety', qtyInStock: 34, reorderPoint: 40, unitCost: 6.9 },
      { sku: 'SAFE-3042', name: 'Safety Goggles (Anti-Fog)', category: 'Safety', qtyInStock: 12, reorderPoint: 15, unitCost: 4.35 },
      { sku: 'SAFE-3099', name: 'Respirator Cartridge - P100', category: 'Safety', qtyInStock: 0, reorderPoint: 20, unitCost: 24.5 },
      { sku: 'SAFE-3124', name: 'Hi-Vis Vest Class 2 (Mesh)', category: 'Safety', qtyInStock: 56, reorderPoint: 35, unitCost: 12.75 },
      { sku: 'PACK-4107', name: 'Corrugated Box 12x9x6 (Case)', category: 'Packaging', qtyInStock: 98, reorderPoint: 70, unitCost: 1.8 },
      { sku: 'PACK-4122', name: 'Bubble Wrap Roll 24in x 100ft', category: 'Packaging', qtyInStock: 41, reorderPoint: 60, unitCost: 18.0 },
      { sku: 'PACK-4160', name: 'Packing Tape 2in (Heavy Duty)', category: 'Packaging', qtyInStock: 0, reorderPoint: 90, unitCost: 3.6 },
      { sku: 'PACK-4190', name: 'Sealable Poly Bag 10x14 (100ct)', category: 'Packaging', qtyInStock: 73, reorderPoint: 40, unitCost: 7.25 },
      { sku: 'HW-5201', name: 'Digital Thermometer (Warehouse)', category: 'Hardware', qtyInStock: 24, reorderPoint: 25, unitCost: 29.95 },
      { sku: 'HW-5228', name: 'Heavy Duty Padlock 60mm', category: 'Hardware', qtyInStock: 15, reorderPoint: 20, unitCost: 8.5 },
      { sku: 'HW-5295', name: 'Angle Bracket 50x50 (Pair)', category: 'Hardware', qtyInStock: 110, reorderPoint: 45, unitCost: 1.65 },
      { sku: 'HW-5333', name: 'Aluminum Hand Rivets 4mm (500ct)', category: 'Hardware', qtyInStock: 29, reorderPoint: 40, unitCost: 9.2 },
      { sku: 'EL-2210', name: 'Replacement Power Adapter 24V 2A', category: 'Electronics', qtyInStock: 10, reorderPoint: 12, unitCost: 14.3 },
      { sku: 'FAST-1255', name: 'Threaded Rod 3/8in x 36in', category: 'Fasteners', qtyInStock: 64, reorderPoint: 55, unitCost: 8.75 },
      { sku: 'SAFE-3180', name: 'Ear Defender 27dB (NRR)', category: 'Safety', qtyInStock: 6, reorderPoint: 15, unitCost: 18.75 },
      { sku: 'PACK-4216', name: 'Shrink Wrap Film 18in x 200ft', category: 'Packaging', qtyInStock: 52, reorderPoint: 45, unitCost: 26.4 },
    ],
    []
  );

  const [datePreset, setDatePreset] = useState<'7d' | '30d' | '90d' | 'custom'>('30d');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [status, setStatus] = useState<InventoryStatus | 'all'>('all');
  const [sortKey, setSortKey] = useState<
    'sku' | 'name' | 'category' | 'qty' | 'reorder' | 'unitCost' | 'totalValue' | 'status'
  >('sku');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const enrichedItems = useMemo(() => {
    return allItems.map((it) => {
      const totalValue = it.qtyInStock * it.unitCost;
      const s = getStatus(it);
      return { ...it, totalValue, status: s };
    });
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedItems
      .filter((it) => (category === 'All' ? true : it.category === category))
      .filter((it) => (status === 'all' ? true : it.status === status))
      .filter((it) => {
        if (!q) return true;
        return it.sku.toLowerCase().includes(q) || it.name.toLowerCase().includes(q);
      })
      .sort((a: any, b: any) => {
        const dir = sortDir === 'asc' ? 1 : -1;

        const pick = (x: any) => {
          if (sortKey === 'qty') return x.qtyInStock;
          if (sortKey === 'reorder') return x.reorderPoint;
          if (sortKey === 'unitCost') return x.unitCost;
          if (sortKey === 'totalValue') return x.totalValue;
          if (sortKey === 'status') return x.status;
          if (sortKey === 'name') return x.name;
          if (sortKey === 'category') return x.category;
          return x.sku;
        };

        const av = pick(a);
        const bv = pick(b);

        // Numeric compare
        if (typeof av === 'number' && typeof bv === 'number') {
          return (av - bv) * dir;
        }

        // Status rank for “status” sorting.
        if (sortKey === 'status') {
          const rank = (s: InventoryStatus) => (s === 'out_of_stock' ? 3 : s === 'low_stock' ? 2 : 1);
          return (rank(av) - rank(bv)) * dir;
        }

        return String(av).localeCompare(String(bv)) * dir;
      });
  }, [enrichedItems, category, search, sortDir, sortKey, status]);

  const kpis = useMemo(() => {
    const totalSkus = filteredItems.length;
    const totalStockValue = filteredItems.reduce((sum, it) => sum + it.totalValue, 0);
    const lowStockItems = filteredItems.filter((it) => it.status === 'low_stock').length;
    const outOfStockItems = filteredItems.filter((it) => it.status === 'out_of_stock').length;
    return { totalSkus, totalStockValue, lowStockItems, outOfStockItems };
  }, [filteredItems]);

  const chartDataByCategory = useMemo(() => {
    const sums: Record<string, number> = {};
    categories.forEach((c) => (sums[c] = 0));
    // Distribution by “quantity on hand”, matching the table semantics.
    filteredItems.forEach((it) => {
      sums[it.category] = (sums[it.category] || 0) + it.qtyInStock;
    });
    const labels = categories;
    const data = labels.map((l) => sums[l] || 0);
    return { labels, data };
  }, [categories, filteredItems]);

  const lowStockAlerts = useMemo(() => {
    return filteredItems
      .filter((it) => it.status === 'low_stock' || it.status === 'out_of_stock')
      .sort((a, b) => {
        if (a.status !== b.status) {
          const rank = (s: InventoryStatus) => (s === 'out_of_stock' ? 3 : s === 'low_stock' ? 2 : 1);
          return rank(b.status) - rank(a.status);
        }
        return a.qtyInStock - b.qtyInStock;
      })
      .slice(0, 8);
  }, [filteredItems]);

  const animatedTotalSkus = useAnimatedNumber(kpis.totalSkus);
  const animatedStockValue = useAnimatedNumber(kpis.totalStockValue);
  const animatedLowStockItems = useAnimatedNumber(kpis.lowStockItems);
  const animatedOutOfStockItems = useAnimatedNumber(kpis.outOfStockItems);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<any>(null);
  const [chartReady, setChartReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        if (!canvasRef.current) return;

        chartRef.current?.destroy?.();

        const labels = chartDataByCategory.labels;
        const data = chartDataByCategory.data;

        const palette = ['#F59E0B', '#3B82F6', '#10B981', '#EF4444', '#6366F1'];

        chartRef.current = new Chart(canvasRef.current, {
          type: 'doughnut',
          data: {
            labels,
            datasets: [
              {
                data,
                backgroundColor: labels.map((_, i) => palette[i % palette.length]),
                borderColor: '#0b1220',
                borderWidth: 2,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              legend: {
                labels: {
                  color: '#cbd5e1',
                  font: { family: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
                },
              },
              tooltip: {
                callbacks: {
                  label: function (ctx: any) {
                    const v = ctx.parsed || 0;
                    return `${ctx.label}: ${v} units`;
                  },
                },
              },
            },
          },
        });

        setChartReady(true);
      } catch {
        // Chart is optional; the rest of the page remains functional.
      }
    };

    run();
    return () => {
      cancelled = true;
      chartRef.current?.destroy?.();
    };
  }, [chartDataByCategory]);

  const dateRangeLabel = useMemo(() => {
    const fmt = (s: string) => s.replaceAll('-', '/');
    if (datePreset === '7d') return 'Last 7 days';
    if (datePreset === '30d') return 'Last 30 days';
    if (datePreset === '90d') return 'Last 90 days';
    return `Custom (${fmt(fromDate)} - ${fmt(toDate)})`;
  }, [datePreset, fromDate, toDate]);

  const onExportPdf = () => {
    // Production-lite: exporting uses the browser’s PDF print capability (user can “Save as PDF”).
    // This avoids backend/API changes and keeps the page reversible.
    const exportName = `inventory-report_${fromDate}_to_${toDate}`.replaceAll(':', '-');
    document.title = exportName;
    setTimeout(() => window.print(), 50);
  };

  // ---- Store Report Section ----
  const [stores, setStores] = useState<any[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('all');
  const [storeReportData, setStoreReportData] = useState<any[]>([]);
  const [storeReportLoading, setStoreReportLoading] = useState(false);

  useEffect(() => {
    if (user?.role === 'admin') {
      axiosInstance
        .get('/stores')
        .then((res) => {
          setStores(res.data || []);
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    const fetchStoreReport = async () => {
      setStoreReportLoading(true);
      try {
        let storesToFetch: any[] = [];
        if (selectedStoreId === 'all') {
          storesToFetch = stores;
        } else {
          const found = stores.find((s: any) => s._id === selectedStoreId);
          if (found) storesToFetch = [found];
        }
        const results = await Promise.all(
          storesToFetch.map((store: any) =>
            axiosInstance.get(`/stores/${store._id}/stats`).then((r) => ({
              name: store.name,
              revenue: r.data.totalRevenue || 0,
              sales: r.data.totalSales || 0,
              products: r.data.totalProducts || 0,
            }))
          )
        );
        setStoreReportData(results);
      } catch {
        setStoreReportData([]);
      } finally {
        setStoreReportLoading(false);
      }
    };
    if (stores.length > 0) fetchStoreReport();
  }, [selectedStoreId, stores, user]);

  const exportStoreReportCSV = () => {
    const headers = ['Store Name', 'Total Revenue', 'Total Sales', 'Total Products'];
    const csvContent = [
      headers.join(','),
      ...storeReportData.map((row) => `"${row.name}",${row.revenue},${row.sales},${row.products}`),
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'store_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const sortIndicator = (key: typeof sortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />;
  };

  const HeaderCell = ({
    id,
    label,
  }: {
    id: typeof sortKey;
    label: string;
  }) => (
    <button
      type="button"
      onClick={() => {
        if (sortKey === id) setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
        else {
          setSortKey(id);
          setSortDir('asc');
        }
      }}
      className="group inline-flex items-center gap-2 text-left"
      aria-label={`Sort by ${label}`}
    >
      <span>{label}</span>
      {sortIndicator(id)}
      <span className="opacity-0 group-hover:opacity-100 text-slate-500 dark:text-slate-400 text-xs">↕</span>
    </button>
  );

  return (
    <div className="font-mono relative">
      {/* Print controls: hide sidebar+noise; keep the report readable */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #0b1220 !important; }
        }
      `}</style>

      <div className="relative rounded-xl bg-slate-950 text-slate-100 border border-slate-800 overflow-hidden">
        {/* scanline/grid texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(148,163,184,0.06) 0px, rgba(148,163,184,0.06) 1px, transparent 1px, transparent 16px), repeating-linear-gradient(0deg, rgba(148,163,184,0.04) 0px, rgba(148,163,184,0.04) 1px, transparent 1px, transparent 10px)',
          }}
        />

        <div className="relative p-6 md:p-8">
          {/* Top Header */}
          <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center border border-amber-500/30" style={{ background: 'rgba(245,158,11,0.08)' }}>
                  <Sigma className="w-5 h-5 text-amber-200" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white">Inventory Report</h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{dateRangeLabel}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-3 bg-slate-900/40 border border-slate-800 rounded-xl px-3 py-2">
                <SlidersHorizontal className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <label className="sr-only" htmlFor="datePreset">
                  Date preset
                </label>
                <select
                  id="datePreset"
                  value={datePreset}
                  onChange={(e) => setDatePreset(e.target.value as any)}
                  className="bg-transparent text-sm text-slate-200 focus:outline-none"
                  aria-label="Date range preset"
                >
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="90d">Last 90 Days</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div className="flex items-center gap-2 bg-slate-900/40 border border-slate-800 rounded-xl px-3 py-2">
                <label className="sr-only" htmlFor="fromDate">
                  From date
                </label>
                <input
                  id="fromDate"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  disabled={datePreset !== 'custom'}
                  className="bg-transparent text-sm text-slate-200 disabled:text-slate-600 dark:text-slate-400 focus:outline-none"
                  aria-label="From date"
                />
                <span className="text-slate-500 dark:text-slate-400 text-xs">→</span>
                <label className="sr-only" htmlFor="toDate">
                  To date
                </label>
                <input
                  id="toDate"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  disabled={datePreset !== 'custom'}
                  className="bg-transparent text-sm text-slate-200 disabled:text-slate-600 dark:text-slate-400 focus:outline-none"
                  aria-label="To date"
                />
              </div>

              <button
                type="button"
                onClick={onExportPdf}
                className="no-print inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-950 px-4 py-2 rounded-xl font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                aria-label="Export PDF"
                title="Export PDF (browser print-to-PDF)"
              >
                <Download className="w-4 h-4" />
                Export PDF
              </button>

              {user?.role === 'admin' && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await downloadServerInventoryPdf();
                      toast.success('PDF downloaded');
                    } catch (e: unknown) {
                      toast.error(e instanceof Error ? e.message : 'Download failed');
                    }
                  }}
                  className="no-print inline-flex items-center justify-center gap-2 border border-slate-600 bg-slate-900/60 hover:bg-slate-800 text-slate-100 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
                  title="Download PDF generated on the server"
                >
                  <Download className="w-4 h-4" />
                  Server PDF
                </button>
              )}
            </div>
          </div>

          {/* KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 no-print">
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 hover:border-amber-500/30 transition-colors">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">Total SKUs</p>
                <Filter className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              </div>
              <div className="text-2xl font-bold text-white mt-2">
                {Math.round(animatedTotalSkus).toString()}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Tracked items in report window</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 hover:border-amber-500/30 transition-colors">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">Total Stock Value</p>
                <Sigma className="w-4 h-4 text-amber-200" />
              </div>
              <div className="text-2xl font-bold text-white mt-2">{formatCurrency(animatedStockValue)}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Unit cost × quantity on hand</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 hover:border-amber-500/30 transition-colors">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">Low Stock Items</p>
                <span className="w-2 h-2 rounded-full" style={{ background: '#F59E0B' }} />
              </div>
              <div className="text-2xl font-bold text-white mt-2">
                {Math.round(animatedLowStockItems).toString()}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Qty ≤ reorder point</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 hover:border-amber-500/30 transition-colors">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">Out of Stock Items</p>
                <span className="w-2 h-2 rounded-full" style={{ background: '#EF4444' }} />
              </div>
              <div className="text-2xl font-bold text-white mt-2">
                {Math.round(animatedOutOfStockItems).toString()}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Qty = 0</p>
            </div>
          </div>

          {/* Chart + Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6 no-print">
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-bold text-white">Stock Distribution by Category</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{filteredItems.length} items shown</p>
              </div>
              <div className="relative h-64">
                <canvas ref={canvasRef} />
                {!chartReady && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-slate-500 dark:text-slate-400 text-sm">Loading chart…</div>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <div className="mb-3">
                <p className="text-sm font-bold text-white">Low Stock Alerts</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Needs reordering / immediate attention</p>
              </div>

              <div className="space-y-2">
                {lowStockAlerts.length === 0 ? (
                  <div className="text-sm text-emerald-200 bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3">
                    No low stock items right now. Warehouse levels are within tolerance.
                  </div>
                ) : (
                  lowStockAlerts.map((it) => {
                    const cls = statusBadgeClasses(it.status);
                    const highlight =
                      it.status === 'out_of_stock'
                        ? 'bg-red-500/10 border border-red-500/30'
                        : 'bg-amber-500/10 border border-amber-500/30';
                    return (
                      <div key={it.sku} className={`rounded-xl p-3 ${highlight} transition-colors`}>
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{it.sku}</p>
                            <p className="text-sm text-white truncate">{it.name}</p>
                          </div>
                          <span className={`px-2 py-1 rounded-lg text-xs border font-bold ${cls}`}>{statusLabel(it.status)}</span>
                        </div>
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                  <div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">On hand</p>
                                    <p className={`text-sm font-bold ${it.status === 'out_of_stock' ? 'text-red-200' : it.status === 'low_stock' ? 'text-amber-200' : 'text-emerald-200'}`}>{it.qtyInStock} units</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Reorder point</p>
                                    <p className="text-sm text-slate-600 dark:text-slate-300 font-bold">{it.reorderPoint} units</p>
                                  </div>
                                </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Table Filters */}
          <div className="no-print rounded-xl border border-slate-800 bg-slate-900/30 p-4 mb-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-center gap-3 bg-slate-950/30 border border-slate-800 rounded-xl px-3 py-2 w-full md:w-auto">
                <Search className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <label className="sr-only" htmlFor="search">
                  Search inventory
                </label>
                <input
                  id="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SKU or product name"
                  className="w-full bg-transparent text-sm text-slate-200 placeholder:text-slate-500 dark:text-slate-400 focus:outline-none"
                  aria-label="Search by SKU or product name"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-slate-950/30 border border-slate-800 rounded-xl px-3 py-2">
                  <label className="sr-only" htmlFor="categoryFilter">
                    Category filter
                  </label>
                  <select
                    id="categoryFilter"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="bg-transparent text-sm text-slate-200 focus:outline-none"
                    aria-label="Filter by category"
                  >
                    <option value="All">All Categories</option>
                    {categories.map((c) => (
                      <option value={c} key={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 bg-slate-950/30 border border-slate-800 rounded-xl px-3 py-2">
                  <label className="sr-only" htmlFor="statusFilter">
                    Status filter
                  </label>
                  <select
                    id="statusFilter"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="bg-transparent text-sm text-slate-200 focus:outline-none"
                    aria-label="Filter by stock status"
                  >
                    <option value="all">All Statuses</option>
                    <option value="in_stock">In Stock</option>
                    <option value="low_stock">Low Stock</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Inventory Table */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/20 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-slate-900/60">
                  <tr className="border-b border-slate-800">
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="sku" label="SKU" />
                    </th>
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="name" label="Product Name" />
                    </th>
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="category" label="Category" />
                    </th>
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="qty" label="Qty in Stock" />
                    </th>
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="reorder" label="Reorder Point" />
                    </th>
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="unitCost" label="Unit Cost" />
                    </th>
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="totalValue" label="Total Value" />
                    </th>
                    <th className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                      <HeaderCell id="status" label="Status" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((it) => {
                    const isCritical = it.status === 'low_stock' || it.status === 'out_of_stock';
                    const rowBg =
                      it.status === 'out_of_stock'
                        ? 'bg-red-500/10 border-red-500/40'
                        : it.status === 'low_stock'
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-transparent border-transparent';
                    return (
                      <tr
                        key={it.sku}
                        className={`border-b border-slate-800 transition-colors ${
                          isCritical ? rowBg : 'hover:bg-white dark:bg-gray-900/5'
                        }`}
                      >
                        <td className="px-4 py-3 font-bold text-slate-200">{it.sku}</td>
                        <td className="px-4 py-3 text-slate-200">{it.name}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{it.category}</td>
                        <td className={`px-4 py-3 font-bold ${it.status === 'out_of_stock' ? 'text-red-200' : it.status === 'low_stock' ? 'text-amber-200' : 'text-emerald-200'}`}>{it.qtyInStock}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{it.reorderPoint}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(it.unitCost)}</td>
                        <td className="px-4 py-3 font-bold text-white">{formatCurrency(it.totalValue)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-1 rounded-lg border font-bold text-xs ${statusBadgeClasses(it.status)}`}>
                            {statusLabel(it.status)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-6 py-10 text-center text-slate-500 dark:text-slate-400">
                        No inventory items match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="no-print mt-4 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-3">
            <p>
              Showing <span className="text-slate-200 font-bold">{filteredItems.length}</span> of{' '}
              <span className="text-slate-200 font-bold">{enrichedItems.length}</span> SKUs.
            </p>
            <p className="text-slate-500 dark:text-slate-400">Critical thresholds: Qty ≤ Reorder Point (Low) / Qty = 0 (Out)</p>
          </div>
        </div>
      </div>
      {user?.role === 'admin' && (
        <div className="mt-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-indigo-500/15">
                <TrendingUp className="w-5 h-5 text-indigo-500" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground">Store Reports</h2>
                <p className="text-sm text-muted-foreground">Performance data across branches</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="text-sm border border-border rounded-lg px-3 py-2 bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 min-w-[180px]"
              >
                <option value="all">All Stores</option>
                {stores.map((s: any) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
              <button
                onClick={exportStoreReportCSV}
                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-border bg-card hover:bg-muted transition-colors"
              >
                <Download className="w-4 h-4" /> Export CSV
              </button>
            </div>
          </div>

          {storeReportLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading store report...</div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
                  <h3 className="text-base font-bold text-foreground mb-4">Revenue per Store</h3>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={storeReportData} margin={{ top: 5, right: 20, bottom: 25, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `$${v}`} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                          formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                        />
                        <Bar dataKey="revenue" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
                  <h3 className="text-base font-bold text-foreground mb-4">Sales Volume per Store</h3>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={storeReportData} margin={{ top: 5, right: 20, bottom: 25, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                        />
                        <Bar dataKey="sales" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
                <div className="p-5 border-b border-border bg-muted/20">
                  <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary" />
                    {selectedStoreId === 'all' ? 'All Stores — Detailed Performance' : `${storeReportData[0]?.name || ''} — Detailed Performance`}
                  </h3>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3 font-medium">Store Name</th>
                      <th className="px-6 py-3 font-medium text-right">Total Products</th>
                      <th className="px-6 py-3 font-medium text-right">Sales Count</th>
                      <th className="px-6 py-3 font-medium text-right">Total Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {storeReportData.map((row, idx) => (
                      <tr key={idx} className="hover:bg-muted/40 transition-colors">
                        <td className="px-6 py-4 font-medium text-foreground">{row.name}</td>
                        <td className="px-6 py-4 text-right text-muted-foreground">{row.products}</td>
                        <td className="px-6 py-4 text-right text-muted-foreground">{row.sales}</td>
                        <td className="px-6 py-4 text-right font-bold text-foreground">{formatCurrency(row.revenue)}</td>
                      </tr>
                    ))}
                    {storeReportData.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-10 text-center text-muted-foreground text-sm">No report data available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}


