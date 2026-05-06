import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardStats } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  DollarSign,
  ShoppingCart,
  Package,
  AlertTriangle,
  TrendingUp,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Skeleton } from './ui/skeleton';
import { DashboardStatCard } from './dashboard/DashboardStatCard';
import { SortableDataTable, type SortableColumn } from './dashboard/SortableDataTable';
import { cn } from './ui/utils';
import { formatCurrency } from '../utils/formatCurrency';

type DashboardStats = {
  totalSalesRevenue?: number;
  totalSalesCount?: number;
  totalPurchasesCost?: number;
  totalPurchasesCount?: number;
  activeOrdersCount?: number;
  totalReturnsCount?: number;
  lowStockProducts?: Array<{ _id: string; name: string; stockQuantity?: number; lowStockThreshold?: number }>;
  recentOrders?: Array<{
    _id: string;
    orderNumber?: string;
    status?: string;
    totalAmount?: number;
    createdAt?: string;
  }>;
  revenueChart?: Array<{ _id: string; revenue?: number; purchases?: number }>;
  orderStatusCounts?: Array<{ name: string; value: number }>;
  totalSalesChange?: number;
  totalPurchasesChange?: number;
  activeOrdersChange?: number;
  totalReturnsChange?: number;
  lowStockChange?: number;
};

type RecentOrder = NonNullable<DashboardStats['recentOrders']>[number];

const CHART_TOOLTIP = {
  contentStyle: {
    borderRadius: '8px',
    border: '1px solid var(--border)',
    background: 'var(--card)',
    boxShadow: '0 4px 24px rgba(15, 23, 42, 0.08)',
  },
  labelStyle: { color: 'var(--muted-foreground)', fontSize: 12 },
  itemStyle: { fontSize: 13 },
};

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const { token, authVersion } = useAuth();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    setStats(null);
    try {
      const s = await getDashboardStats();
      setStats(s);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to load dashboard data right now.';
      setError(message);
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, token, authVersion]);


  const formatDate = useCallback((iso?: string) => {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(iso));
    } catch {
      return '—';
    }
  }, []);

  const chartData = useMemo(
    () => (stats?.revenueChart || []).map((d) => ({ date: d._id, revenue: d.revenue || 0 })),
    [stats?.revenueChart],
  );

  const salesPurchasesData = useMemo(
    () =>
      (stats?.revenueChart || []).map((d) => ({
        date: d._id,
        sales: d.revenue || 0,
        purchases: d.purchases || 0,
      })),
    [stats?.revenueChart],
  );

  const orderStatusCounts = useMemo(() => {
    if (stats?.orderStatusCounts) return stats.orderStatusCounts;
    const orders = stats?.recentOrders || [];
    const map: Record<string, number> = {};
    orders.forEach((o) => {
      const k = o.status || 'unknown';
      map[k] = (map[k] || 0) + 1;
    });
    return Object.keys(map).map((k) => ({ name: k, value: map[k] }));
  }, [stats]);

  const PIE_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];

  const getRecentItemsForCard = (title: string) => {
    switch (title) {
      case 'Total Sales':
      case 'Total Purchases':
      case 'Active Orders':
      case 'Total Returns':
        return (stats?.recentOrders || []).slice(0, 3).map((o) => ({
          id: o._id,
          label: `#${o.orderNumber || o._id?.slice(-6) || 'Order'}`,
          value: o.totalAmount != null ? formatCurrency(o.totalAmount) : o.status || 'Pending',
        }));
      case 'Low stock alerts':
        return (stats?.lowStockProducts || []).slice(0, 3).map((p) => ({
          id: p._id,
          label: p.name,
          value: `${p.stockQuantity ?? 0} left`,
        }));
      default:
        return [];
    }
  };

  const createDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
        const res = await fetch('/api/dashboard/seed-demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        });
      if (!res.ok) throw new Error('Failed to create demo data');
      await loadDashboard();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create demo data');
    } finally {
      setSeeding(false);
    }
  };

  const changeFor = (key: string) => {
    const map: Record<string, number | undefined> = {
      totalsales: stats?.totalSalesChange,
      totalpurchases: stats?.totalPurchasesChange,
      activeorders: stats?.activeOrdersChange,
      totalreturns: stats?.totalReturnsChange,
      lowstock: stats?.lowStockChange,
    };
    return map[key];
  };

  const orderColumns: SortableColumn<RecentOrder>[] = useMemo(
      () => [
        {
          id: 'order',
          header: 'Order',
          sortable: true,
          sortFn: (a, b) =>
            String(a.orderNumber || a._id).localeCompare(String(b.orderNumber || b._id), undefined, { numeric: true }),
          accessor: (o) => (
            <Link
              to={`/orders/${o._id}`}
              className="font-medium text-primary underline-offset-4 transition-colors hover:underline"
            >
              #{o.orderNumber || o._id?.slice(-6) || '—'}
            </Link>
          ),
        },
        {
          id: 'status',
          header: 'Status',
          sortable: true,
          sortFn: (a, b) => String(a.status || '').localeCompare(String(b.status || '')),
          accessor: (o) => (
            <span
              className={cn(
                'inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize',
                o.status === 'delivered' && 'bg-emerald-500/10 text-emerald-700',
                o.status === 'pending' && 'bg-amber-500/10 text-amber-800',
                o.status === 'processing' && 'bg-sky-500/10 text-sky-800',
                o.status === 'cancelled' && 'bg-red-500/10 text-red-700',
                !['delivered', 'pending', 'processing', 'cancelled'].includes(String(o.status)) &&
                  'bg-muted text-muted-foreground',
              )}
            >
              {o.status || '—'}
            </span>
          ),
        },
        {
          id: 'amount',
          header: 'Amount',
          sortable: true,
          sortFn: (a, b) => (a.totalAmount ?? 0) - (b.totalAmount ?? 0),
          className: 'text-right',
          accessor: (o) => (
            <span className="tabular-nums text-foreground">{formatCurrency(o.totalAmount ?? 0)}</span>
          ),
        },
        {
          id: 'date',
          header: 'Date',
          sortable: true,
          sortFn: (a, b) =>
            new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime(),
          accessor: (o) => <span className="text-muted-foreground">{formatDate(o.createdAt)}</span>,
        },
      ],
      [formatDate],
  );

  const lowStockColumns: SortableColumn<
    NonNullable<DashboardStats['lowStockProducts']>[number]
  >[] = useMemo(
    () => [
      {
        id: 'name',
        header: 'Product',
        sortable: true,
        sortFn: (a, b) => a.name.localeCompare(b.name),
        accessor: (p) => <span className="font-medium">{p.name}</span>,
      },
      {
        id: 'qty',
        header: 'Stock',
        sortable: true,
        sortFn: (a, b) => (a.stockQuantity ?? 0) - (b.stockQuantity ?? 0),
        accessor: (p) => (
          <span className="tabular-nums font-medium text-destructive">{p.stockQuantity ?? 0}</span>
        ),
      },
      {
        id: 'threshold',
        header: 'Threshold',
        sortable: true,
        sortFn: (a, b) => (a.lowStockThreshold ?? 0) - (b.lowStockThreshold ?? 0),
        accessor: (p) => (
          <span className="tabular-nums text-muted-foreground">{p.lowStockThreshold ?? '—'}</span>
        ),
      },
    ],
    [],
  );

  const showTopLevelError = !loading && !stats;

  const statDefs = [
    {
      key: 'totalsales',
      title: 'Total Sales',
      value: formatCurrency(stats?.totalSalesRevenue || 0),
      subtitle: `${stats?.totalSalesCount || 0} transactions`,
      icon: DollarSign,
    },
    {
      key: 'totalpurchases',
      title: 'Total Purchases',
      value: formatCurrency(stats?.totalPurchasesCost || 0),
      subtitle: `${stats?.totalPurchasesCount || 0} transactions`,
      icon: ShoppingCart,
    },
    {
      key: 'activeorders',
      title: 'Active Orders',
      value: stats?.activeOrdersCount ?? 0,
      subtitle: 'Pending & processing',
      icon: Package,
    },
    {
      key: 'totalreturns',
      title: 'Total Returns',
      value: stats?.totalReturnsCount ?? 0,
      subtitle: 'Approved returns',
      icon: RotateCcw,
    },
    {
      key: 'lowstock',
      title: 'Low stock alerts',
      value: stats?.lowStockProducts?.length || 0,
      subtitle: 'Below threshold',
      icon: AlertTriangle,
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Overview of revenue, inventory, and recent activity</p>
        </div>
        <Button
          type="button"
          onClick={createDemo}
          disabled={seeding || loading}
          variant="secondary"
          className="shrink-0 gap-2 transition-transform duration-150 hover:bg-accent active:scale-[0.98]"
        >
          <Sparkles className="size-4" />
          {seeding ? 'Creating demo…' : 'Create demo data'}
        </Button>
      </div>

      {error && !showTopLevelError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={loadDashboard}>
            Retry
          </Button>
        </div>
      )}

      {showTopLevelError ? (
        <Card className="border-destructive/20">
          <CardContent className="flex flex-col gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-destructive">Failed to load dashboard</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {error || 'Unable to load dashboard data right now.'}
              </p>
            </div>
            <Button type="button" onClick={loadDashboard}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <section aria-label="Key metrics">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <Card key={`sk-${i}`} className="overflow-hidden border-border/80">
                      <CardContent className="space-y-4 p-5">
                        <Skeleton className="size-10 rounded-lg" />
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-8 w-32" />
                        <Skeleton className="h-3 w-40" />
                      </CardContent>
                    </Card>
                  ))
                : statDefs.map((def) => {
                    const expanded = expandedCard === def.key;
                    const recent = getRecentItemsForCard(def.title);
                    return (
                      <DashboardStatCard
                        key={def.key}
                        title={def.title}
                        value={def.value}
                        subtitle={def.subtitle}
                        icon={def.icon}
                        changePercent={changeFor(def.key) ?? null}
                        expanded={expanded}
                        onToggleExpand={() => setExpandedCard(expanded ? null : def.key)}
                        expandContent={
                          recent.length > 0 ? (
                            <ul className="space-y-2">
                              {recent.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex items-center justify-between gap-2 text-xs text-muted-foreground"
                                >
                                  <span className="truncate">{item.label}</span>
                                  <span className="shrink-0 font-medium text-foreground">{item.value}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-muted-foreground">No recent items yet.</p>
                          )
                        }
                      />
                    );
                  })}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="border-border/80 shadow-sm transition-shadow duration-200 hover:shadow-md lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <TrendingUp className="size-4 text-primary" strokeWidth={2} />
                  Revenue
                </CardTitle>
                <CardDescription>Daily net revenue (last 7 days)</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {loading ? (
                  <Skeleton className="h-64 w-full rounded-lg" />
                ) : chartData.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-6 text-center">
                    <p className="text-sm font-medium text-foreground">No revenue data yet</p>
                    <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                      Record a sale to see trends here.
                    </p>
                  </div>
                ) : (
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                        <YAxis
                          tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatCurrency(Number(v))}
                        />
                        <Tooltip
                          {...CHART_TOOLTIP}
                          formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                        />
                        <Line
                          type="monotone"
                          dataKey="revenue"
                          stroke="var(--chart-1)"
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4, className: 'fill-primary stroke-background' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/80 shadow-sm transition-shadow duration-200 hover:shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Order status</CardTitle>
                <CardDescription>Distribution in recent data</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {loading ? (
                  <Skeleton className="mx-auto h-[220px] w-[220px] rounded-full" />
                ) : orderStatusCounts.length === 0 ? (
                  <div className="flex h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-4 text-center">
                    <p className="text-sm text-muted-foreground">No order statuses to show yet</p>
                  </div>
                ) : (
                  <div className="h-[240px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={orderStatusCounts}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={2}
                        >
                          {orderStatusCounts.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="transparent" />
                          ))}
                        </Pie>
                        <Tooltip {...CHART_TOOLTIP} formatter={(value: number, name: string) => [`${value}`, name]} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/80 shadow-sm transition-shadow duration-200 hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Sales vs purchases</CardTitle>
              <CardDescription>Daily comparison where purchase series is available</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {loading ? (
                <Skeleton className="h-[300px] w-full rounded-lg" />
              ) : salesPurchasesData.length === 0 ? (
                <div className="flex h-[300px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-6 text-center">
                  <p className="text-sm text-muted-foreground">Not enough data for this chart</p>
                </div>
              ) : (
                <div className="h-[300px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={salesPurchasesData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatCurrency(Number(v))}
                      />
                      <Tooltip
                        {...CHART_TOOLTIP}
                        formatter={(value: number, name: string) => [
                          formatCurrency(value),
                          name === 'sales' ? 'Sales' : 'Purchases',
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="sales" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                      <Bar dataKey="purchases" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card className="border-border/80 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base font-semibold">Recent orders</CardTitle>
                <CardDescription>Latest activity with sortable columns</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-10 w-full" />
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : (
                  <SortableDataTable
                    columns={orderColumns}
                    data={stats?.recentOrders || []}
                    getRowKey={(o) => o._id}
                    emptyMessage="No orders yet"
                    emptyDescription="New orders will show up here."
                  />
                )}
              </CardContent>
            </Card>

            <Card className="border-border/80 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-semibold text-destructive">
                  <AlertTriangle className="size-4" strokeWidth={2} />
                  Low stock
                </CardTitle>
                <CardDescription>Products under their low-stock threshold</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : (stats?.lowStockProducts || []).length === 0 ? (
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-6 text-center">
                    <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">All clear</p>
                    <p className="mt-1 text-sm text-muted-foreground">No low stock alerts right now.</p>
                  </div>
                ) : (
                  <SortableDataTable
                    columns={lowStockColumns}
                    data={stats?.lowStockProducts || []}
                    getRowKey={(p) => p._id}
                    emptyMessage="No low stock items"
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
