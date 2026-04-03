import React, { useState, useEffect, useCallback } from 'react';
import { getDashboardStats } from '../lib/api';
import {
  DollarSign,
  ShoppingCart,
  Package,
  AlertTriangle,
  TrendingUp,
  RotateCcw,
  ChevronDown,
  ChevronUp,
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
  Label,
} from 'recharts';

export function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await getDashboardStats();
      setStats(s);
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard data right now.');
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const cards = [
    {
      title: 'Total Sales',
      value: `$${(stats?.totalSalesRevenue || 0).toFixed(2)}`,
      sub: `${stats?.totalSalesCount || 0} transactions`,
      icon: DollarSign,
      color: 'bg-blue-500',
    },
    {
      title: 'Total Purchases',
      value: `$${(stats?.totalPurchasesCost || 0).toFixed(2)}`,
      sub: `${stats?.totalPurchasesCount || 0} transactions`,
      icon: ShoppingCart,
      color: 'bg-green-500',
    },
    {
      title: 'Active Orders',
      value: stats?.activeOrdersCount || 0,
      sub: 'Pending & Processing',
      icon: Package,
      color: 'bg-indigo-500',
    },
    {
      title: 'Total Returns',
      value: stats?.totalReturnsCount || 0,
      sub: 'Approved returns',
      icon: RotateCcw,
      color: 'bg-red-500',
    },
    {
      title: 'Low Stock Alerts',
      value: stats?.lowStockProducts?.length || 0,
      sub: 'Products below threshold',
      icon: AlertTriangle,
      color: 'bg-amber-500',
    },
  ];

  const chartData = (stats?.revenueChart || []).map((d: any) => ({
    date: d._id,
    revenue: d.revenue || 0,
  }));

  const salesPurchasesData = (stats?.revenueChart || []).map((d: any) => ({
    date: d._id,
    sales: d.revenue || 0,
    purchases: d.purchases || 0,
  }));

  const orderStatusCounts = (() => {
    if (stats?.orderStatusCounts) return stats.orderStatusCounts;

    const orders = stats?.recentOrders || [];
    const map: Record<string, number> = {};

    orders.forEach((o: any) => {
      map[o.status] = (map[o.status] || 0) + 1;
    });

    return Object.keys(map).map((k) => ({
      name: k,
      value: map[k],
    }));
  })();

  const PIE_COLORS = ['#10B981', '#EF4444', '#F59E0B', '#6366F1', '#06B6D4'];
  const CHART_COLORS = {
    revenue: '#3B82F6',
    sales: '#2563EB',
    purchases: '#10B981',
  };

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(value || 0);

  const panelError = error ? (
    <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm flex items-center justify-between gap-3">
      <span>{error}</span>
      <button
        type="button"
        onClick={loadDashboard}
        className="px-3 py-1.5 rounded-md border border-red-300 bg-white text-red-700 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
      >
        Retry
      </button>
    </div>
  ) : null;

  const getRecentItemsForCard = (title: string) => {
    switch (title) {
      case 'Total Sales':
      case 'Total Purchases':
      case 'Active Orders':
      case 'Total Returns':
        return (stats?.recentOrders || []).slice(0, 3).map((o: any) => ({
          id: o._id,
          label: `#${o.orderNumber || o._id?.slice(-6) || 'Order'}`,
          value: o.totalAmount != null ? formatCurrency(o.totalAmount) : o.status || 'Pending',
        }));
      case 'Low Stock Alerts':
        return (stats?.lowStockProducts || []).slice(0, 3).map((p: any) => ({
          id: p._id,
          label: p.name,
          value: `${p.stockQuantity ?? 0} left`,
        }));
      default:
        return [];
    }
  };

  const SkeletonCard = () => (
    <article className="bg-white rounded-xl p-5 shadow-sm border animate-pulse">
      <div className="flex items-center justify-between mb-4">
        <div className="h-6 w-6 rounded bg-gray-200" />
        <div className="h-4 w-10 rounded bg-gray-200" />
      </div>
      <div className="h-4 w-24 rounded bg-gray-200 mb-2" />
      <div className="h-8 w-28 rounded bg-gray-200 mb-2" />
      <div className="h-3 w-32 rounded bg-gray-200" />
    </article>
  );

  return (
    <div className="px-4 sm:px-6 lg:px-10 pb-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Overview</h1>
          <p className="text-sm text-slate-500 mt-1">
            A quick look at recent activity and key metrics
          </p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {loading &&
          Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={`skeleton-${i}`} />)}
        {!loading &&
          cards.map((card, i) => {
          const key = card.title.replace(/\s+/g, '').toLowerCase();

          const changeField: any = {
            totalsales: stats?.totalSalesChange,
            totalpurchases: stats?.totalPurchasesChange,
            activeorders: stats?.activeOrdersChange,
            totalreturns: stats?.totalReturnsChange,
            lowstockalerts: stats?.lowStockChange,
          };

          const change = changeField[key];

          const isExpanded = expandedCard === key;
          const recentItems = getRecentItemsForCard(card.title);
          return (
            <button
              type="button"
              key={i}
              onClick={() => setExpandedCard(isExpanded ? null : key)}
              className="text-left bg-white rounded-xl p-5 shadow-sm border flex flex-col gap-2 hover:shadow-md transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              aria-expanded={isExpanded}
              aria-label={`${card.title} details`}
            >
              <div className="flex items-center justify-between">
                <card.icon className="w-6 h-6 text-gray-600" />
                {typeof change === 'number' && (
                  <span
                    className={`text-xs ${
                      change >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}
                  >
                    {change >= 0 ? '+' : ''}
                    {change}%
                  </span>
                )}
              </div>

              <p className="text-sm text-gray-500">{card.title}</p>
              <p className="text-2xl font-bold">{card.value}</p>
              <p className="text-xs text-gray-400">{card.sub}</p>
              <span className="text-xs text-blue-600 font-medium flex items-center gap-1">
                {isExpanded ? 'Hide details' : 'Show details'}
                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
              {isExpanded && (
                <div className="mt-1 border-t pt-2 space-y-1">
                  {recentItems.length > 0 ? (
                    recentItems.map((item: any) => (
                      <div key={item.id} className="text-xs text-gray-600 flex items-center justify-between gap-2">
                        <span className="truncate">{item.label}</span>
                        <span className="font-medium text-gray-700">{item.value}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-gray-500">No recent items yet. New activity will appear here.</p>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow" role="region" aria-label="Revenue panel">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" /> Revenue
          </h2>
          {panelError}

          {loading ? (
            <div className="h-64 rounded-lg bg-gray-100 animate-pulse" />
          ) : chartData.length === 0 ? (
            <div className="h-64 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-center px-6">
              <p className="text-sm text-slate-500">
                No revenue data yet. Create your first sale to start tracking trends.
              </p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date">
                    <Label value="Date" offset={-5} position="insideBottom" />
                  </XAxis>
                  <YAxis tickFormatter={(v) => formatCurrency(v)}>
                    <Label value="Revenue (USD)" angle={-90} position="insideLeft" />
                  </YAxis>
                  <Tooltip formatter={(value: number) => [formatCurrency(value), 'Revenue']} />
                  <Line type="monotone" dataKey="revenue" stroke={CHART_COLORS.revenue} strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Pie Chart */}
        <div className="bg-white p-6 rounded-xl shadow" role="region" aria-label="Order status panel">
          <h2 className="text-lg font-semibold mb-4">Order Status</h2>
          {panelError}

          {loading ? (
            <div className="h-[250px] rounded-lg bg-gray-100 animate-pulse" />
          ) : orderStatusCounts.length === 0 ? (
            <div className="h-[250px] rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-center px-6">
              <p className="text-sm text-slate-500">
                No order statuses yet. Orders will appear here once created.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={orderStatusCounts} dataKey="value">
                  {orderStatusCounts.map((entry: any, i: number) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number, name: string) => [`${value}`, name]} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Sales vs Purchases */}
      <div className="mt-6 bg-white p-6 rounded-xl shadow" role="region" aria-label="Sales versus purchases panel">
        <h2 className="text-lg font-semibold mb-4">
          Sales vs Purchases
        </h2>
        {panelError}

        {loading ? (
          <div className="h-[300px] rounded-lg bg-gray-100 animate-pulse" />
        ) : salesPurchasesData.length === 0 ? (
          <div className="h-[300px] rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-center px-6">
            <p className="text-sm text-slate-500">
              Sales and purchases are empty. Add transactions to compare performance.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={salesPurchasesData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date">
                <Label value="Date" offset={-5} position="insideBottom" />
              </XAxis>
              <YAxis tickFormatter={(v) => formatCurrency(v)}>
                <Label value="Amount (USD)" angle={-90} position="insideLeft" />
              </YAxis>
              <Tooltip formatter={(value: number, name: string) => [formatCurrency(value), name === 'sales' ? 'Sales' : 'Purchases']} />
              <Legend />
              <Bar dataKey="sales" fill={CHART_COLORS.sales} />
              <Bar dataKey="purchases" fill={CHART_COLORS.purchases} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Low Stock */}
      <div className="mt-6 bg-white p-6 rounded-xl shadow" role="region" aria-label="Low stock panel">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-red-600">
          <AlertTriangle className="w-5 h-5" /> Low Stock
        </h2>
        {panelError}

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-5 rounded bg-gray-100 animate-pulse" />
            ))}
          </div>
        ) : (stats?.lowStockProducts || []).length === 0 ? (
          <div className="rounded-lg border border-dashed border-emerald-300 bg-emerald-50 p-4">
            <p className="text-sm text-emerald-700 font-medium">Great news - no low stock alerts right now.</p>
            <p className="text-xs text-emerald-600 mt-1">Keep inventory healthy by reviewing products weekly.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {(stats?.lowStockProducts || []).map((p: any) => (
              <div key={p._id} className="flex justify-between text-sm">
                <span>{p.name}</span>
                <span className="text-red-500">{p.stockQuantity}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}