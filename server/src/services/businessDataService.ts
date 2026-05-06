import Product from '../models/Product';
import Sale from '../models/Sale';
import Order from '../models/Order';
import Purchase from '../models/Purchase';
import SaleReturn from '../models/SaleReturn';
import PurchaseReturn from '../models/PurchaseReturn';
import Category from '../models/Category';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface BusinessSnapshot {
  generatedAt: string;

  salesPerformance: {
    todayRevenue: number;
    todayCount: number;
    weekRevenue: number;
    weekCount: number;
    monthRevenue: number;
    monthCount: number;
    avgOrderValue: number;
    weekOverWeekGrowth: number; // percentage
    dailyTrend: { date: string; revenue: number; count: number }[];
  };

  topProducts: { name: string; revenue: number; quantitySold: number }[];
  bottomProducts: { name: string; revenue: number; quantitySold: number }[];
  zeroSalesProducts: { name: string; stock: number }[];

  categoryPerformance: { category: string; revenue: number; salesCount: number }[];

  inventoryHealth: {
    totalProducts: number;
    lowStockProducts: { name: string; stock: number; threshold: number }[];
    outOfStockProducts: { name: string }[];
    overstockedProducts: { name: string; stock: number; salesLast30Days: number }[];
  };

  profitability: {
    totalRevenue: number;
    totalCogs: number;
    grossProfit: number;
    profitMargin: number; // percentage
    mostProfitable: { name: string; profit: number; margin: number }[];
    leastProfitable: { name: string; profit: number; margin: number }[];
  };

  returnsAnalysis: {
    totalReturns: number;
    totalSales: number;
    returnRate: number; // percentage
    totalRefunded: number;
    topReasons: { reason: string; count: number }[];
    highReturnProducts: { name: string; returnCount: number; salesCount: number; returnRate: number }[];
  };

  orderHealth: {
    totalOrders: number;
    pendingCount: number;
    processingCount: number;
    completedCount: number;
    cancelledCount: number;
    cancelledRate: number; // percentage
  };
}

// ─── Cache ───────────────────────────────────────────────────────────────────

let cachedSnapshot: BusinessSnapshot | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// ─── Helpers ─────────────────────────────────────────────────────────────────

function startOfDay(d: Date): Date {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return startOfDay(d);
}

// ─── Main Gathering Function ─────────────────────────────────────────────────

export async function gatherBusinessSnapshot(): Promise<BusinessSnapshot> {
  // Return cache if still fresh
  if (cachedSnapshot && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    console.log('[BusinessData] Returning cached snapshot');
    return cachedSnapshot;
  }

  console.log('[BusinessData] Gathering fresh business snapshot...');
  const now = new Date();
  const todayStart = startOfDay(now);
  const weekStart = daysAgo(7);
  const lastWeekStart = daysAgo(14);
  const monthStart = daysAgo(30);

  // ── 1. Sales Performance ────────────────────────────────────────────────

  const [todaySales, weekSales, lastWeekSales, monthSales] = await Promise.all([
    Sale.aggregate([
      { $match: { saleDate: { $gte: todayStart } } },
      { $group: { _id: null, revenue: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: { saleDate: { $gte: weekStart } } },
      { $group: { _id: null, revenue: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: { saleDate: { $gte: lastWeekStart, $lt: weekStart } } },
      { $group: { _id: null, revenue: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: { saleDate: { $gte: monthStart } } },
      { $group: { _id: null, revenue: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
    ]),
  ]);

  const todayRevenue = todaySales[0]?.revenue || 0;
  const todayCount = todaySales[0]?.count || 0;
  const weekRevenue = weekSales[0]?.revenue || 0;
  const weekCount = weekSales[0]?.count || 0;
  const lastWeekRevenue = lastWeekSales[0]?.revenue || 0;
  const monthRevenue = monthSales[0]?.revenue || 0;
  const monthCount = monthSales[0]?.count || 0;

  const avgOrderValue = monthCount > 0 ? monthRevenue / monthCount : 0;
  const weekOverWeekGrowth = lastWeekRevenue > 0
    ? ((weekRevenue - lastWeekRevenue) / lastWeekRevenue) * 100
    : 0;

  // Daily trend for last 30 days
  const dailyTrend = await Sale.aggregate([
    { $match: { saleDate: { $gte: monthStart } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$saleDate' } },
        revenue: { $sum: '$totalPrice' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // ── 2. Top & Bottom Products ────────────────────────────────────────────

  const productSalesAgg = await Sale.aggregate([
    { $match: { saleDate: { $gte: monthStart } } },
    {
      $group: {
        _id: '$product',
        revenue: { $sum: '$totalPrice' },
        quantitySold: { $sum: '$quantity' },
      },
    },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: '_id',
        as: 'prod',
      },
    },
    { $unwind: '$prod' },
    { $project: { name: '$prod.name', revenue: 1, quantitySold: 1 } },
    { $sort: { revenue: -1 } },
  ]);

  const topProducts = productSalesAgg.slice(0, 5).map((p: any) => ({
    name: p.name,
    revenue: p.revenue,
    quantitySold: p.quantitySold,
  }));

  const bottomProducts = productSalesAgg
    .filter((p: any) => p.quantitySold > 0)
    .slice(-5)
    .reverse()
    .map((p: any) => ({
      name: p.name,
      revenue: p.revenue,
      quantitySold: p.quantitySold,
    }));

  // Products with zero sales in the last 30 days
  const soldProductIds = productSalesAgg.map((p: any) => p._id);
  const zeroSalesProducts = await Product.find({
    _id: { $nin: soldProductIds },
    stockQuantity: { $gt: 0 },
  })
    .select('name stockQuantity')
    .limit(10)
    .lean();

  // ── 3. Category Performance ─────────────────────────────────────────────

  const categoryPerformance = await Sale.aggregate([
    { $match: { saleDate: { $gte: monthStart } } },
    {
      $lookup: {
        from: 'products',
        localField: 'product',
        foreignField: '_id',
        as: 'prod',
      },
    },
    { $unwind: '$prod' },
    {
      $lookup: {
        from: 'categories',
        localField: 'prod.category',
        foreignField: '_id',
        as: 'cat',
      },
    },
    { $unwind: '$cat' },
    {
      $group: {
        _id: '$cat.name',
        revenue: { $sum: '$totalPrice' },
        salesCount: { $sum: 1 },
      },
    },
    { $sort: { revenue: -1 } },
  ]);

  // ── 4. Inventory Health ─────────────────────────────────────────────────

  const totalProducts = await Product.countDocuments();

  const lowStockProducts = await Product.find({
    $expr: { $lt: ['$stockQuantity', '$lowStockThreshold'] },
    stockQuantity: { $gt: 0 },
  })
    .select('name stockQuantity lowStockThreshold')
    .lean();

  const outOfStockProducts = await Product.find({ stockQuantity: { $lte: 0 } })
    .select('name')
    .lean();

  // Overstocked: high stock + very few sales last 30 days
  const overstockedCandidates = await Product.find({ stockQuantity: { $gt: 20 } })
    .select('name stockQuantity')
    .lean();

  const overstockedProducts: { name: string; stock: number; salesLast30Days: number }[] = [];
  for (const prod of overstockedCandidates) {
    const salesForProd = productSalesAgg.find((p: any) => p._id.toString() === (prod as any)._id.toString());
    const soldQty = salesForProd?.quantitySold || 0;
    if (soldQty <= 2) {
      overstockedProducts.push({
        name: prod.name,
        stock: prod.stockQuantity,
        salesLast30Days: soldQty,
      });
    }
    if (overstockedProducts.length >= 5) break;
  }

  // ── 5. Profitability ────────────────────────────────────────────────────

  const profitAgg = await Sale.aggregate([
    { $match: { saleDate: { $gte: monthStart } } },
    {
      $group: {
        _id: '$product',
        revenue: { $sum: '$totalPrice' },
        totalCogs: { $sum: { $ifNull: ['$cogs', 0] } },
        qty: { $sum: '$quantity' },
      },
    },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: '_id',
        as: 'prod',
      },
    },
    { $unwind: '$prod' },
    {
      $project: {
        name: '$prod.name',
        revenue: 1,
        // Use sale-level cogs if available; fall back to product costPrice * qty
        cogs: {
          $cond: [{ $gt: ['$totalCogs', 0] }, '$totalCogs', { $multiply: ['$prod.costPrice', '$qty'] }],
        },
      },
    },
  ]);

  const totalRevenueMonth = profitAgg.reduce((s: number, p: any) => s + p.revenue, 0);
  const totalCogsMonth = profitAgg.reduce((s: number, p: any) => s + p.cogs, 0);
  const grossProfit = totalRevenueMonth - totalCogsMonth;
  const profitMargin = totalRevenueMonth > 0 ? (grossProfit / totalRevenueMonth) * 100 : 0;

  const productProfits = profitAgg
    .map((p: any) => ({
      name: p.name,
      profit: p.revenue - p.cogs,
      margin: p.revenue > 0 ? ((p.revenue - p.cogs) / p.revenue) * 100 : 0,
    }))
    .sort((a: any, b: any) => b.margin - a.margin);

  const mostProfitable = productProfits.slice(0, 5);
  const leastProfitable = productProfits.slice(-5).reverse();

  // ── 6. Returns Analysis ─────────────────────────────────────────────────

  const [saleReturnsAgg, returnReasonAgg] = await Promise.all([
    SaleReturn.aggregate([
      { $match: { status: 'Approved' } },
      {
        $group: {
          _id: null,
          totalReturns: { $sum: 1 },
          totalRefunded: { $sum: '$refundAmount' },
        },
      },
    ]),
    SaleReturn.aggregate([
      { $match: { status: 'Approved' } },
      { $group: { _id: '$reason', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const totalReturns = saleReturnsAgg[0]?.totalReturns || 0;
  const totalRefunded = saleReturnsAgg[0]?.totalRefunded || 0;
  const totalSalesCount = monthCount;
  const returnRate = totalSalesCount > 0 ? (totalReturns / totalSalesCount) * 100 : 0;

  const topReasons = returnReasonAgg.map((r: any) => ({
    reason: r._id || 'Unknown',
    count: r.count,
  }));

  // Products with highest return rates
  const highReturnAgg = await SaleReturn.aggregate([
    { $match: { status: 'Approved' } },
    {
      $group: {
        _id: '$product',
        returnCount: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: '_id',
        as: 'prod',
      },
    },
    { $unwind: '$prod' },
    { $sort: { returnCount: -1 } },
    { $limit: 5 },
  ]);

  const highReturnProducts = highReturnAgg.map((r: any) => {
    const salesForProd = productSalesAgg.find((p: any) => p._id.toString() === r._id.toString());
    const salesCount = salesForProd?.quantitySold || 0;
    return {
      name: r.prod.name,
      returnCount: r.returnCount,
      salesCount,
      returnRate: salesCount > 0 ? (r.returnCount / salesCount) * 100 : 0,
    };
  });

  // ── 7. Order Health ─────────────────────────────────────────────────────

  const [orderCounts] = await Order.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
        processing: { $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] } },
        delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
      },
    },
  ]) || [{}];

  const totalOrders = orderCounts?.total || 0;
  const pendingCount = orderCounts?.pending || 0;
  const processingCount = orderCounts?.processing || 0;
  const completedCount = orderCounts?.delivered || 0;
  const cancelledCount = orderCounts?.cancelled || 0;
  const cancelledRate = totalOrders > 0 ? (cancelledCount / totalOrders) * 100 : 0;

  // ── Build Snapshot ──────────────────────────────────────────────────────

  const snapshot: BusinessSnapshot = {
    generatedAt: now.toISOString(),
    salesPerformance: {
      todayRevenue,
      todayCount,
      weekRevenue,
      weekCount,
      monthRevenue,
      monthCount,
      avgOrderValue: Math.round(avgOrderValue * 100) / 100,
      weekOverWeekGrowth: Math.round(weekOverWeekGrowth * 100) / 100,
      dailyTrend: dailyTrend.map((d: any) => ({
        date: d._id,
        revenue: d.revenue,
        count: d.count,
      })),
    },
    topProducts,
    bottomProducts,
    zeroSalesProducts: zeroSalesProducts.map((p) => ({
      name: p.name,
      stock: p.stockQuantity,
    })),
    categoryPerformance: categoryPerformance.map((c: any) => ({
      category: c._id,
      revenue: c.revenue,
      salesCount: c.salesCount,
    })),
    inventoryHealth: {
      totalProducts,
      lowStockProducts: lowStockProducts.map((p) => ({
        name: p.name,
        stock: p.stockQuantity,
        threshold: p.lowStockThreshold,
      })),
      outOfStockProducts: outOfStockProducts.map((p) => ({ name: p.name })),
      overstockedProducts,
    },
    profitability: {
      totalRevenue: totalRevenueMonth,
      totalCogs: totalCogsMonth,
      grossProfit,
      profitMargin: Math.round(profitMargin * 100) / 100,
      mostProfitable,
      leastProfitable,
    },
    returnsAnalysis: {
      totalReturns,
      totalSales: totalSalesCount,
      returnRate: Math.round(returnRate * 100) / 100,
      totalRefunded,
      topReasons,
      highReturnProducts,
    },
    orderHealth: {
      totalOrders,
      pendingCount,
      processingCount,
      completedCount,
      cancelledCount,
      cancelledRate: Math.round(cancelledRate * 100) / 100,
    },
  };

  // Cache it
  cachedSnapshot = snapshot;
  cacheTimestamp = Date.now();

  console.log('[BusinessData] Snapshot gathered successfully');
  return snapshot;
}
