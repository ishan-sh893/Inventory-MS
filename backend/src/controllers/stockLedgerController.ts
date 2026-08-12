import mongoose from 'mongoose';
import { Response } from 'express';
import StockLedger from '../models/StockLedger';
import Product from '../models/Product';
import { AuthRequest } from '../middleware/auth';
import { escapeRegex } from '../utils/escapeRegex';
import { escapeCsvField } from '../utils/csv';

/** Build the MongoDB filter from query params */
function buildFilter(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = {};

  // Product filter by ObjectId
  if (query.product && /^[0-9a-fA-F]{24}$/.test(String(query.product))) {
    filter.product = new mongoose.Types.ObjectId(String(query.product));
  }

  // Source / transaction type filter
  if (query.source && String(query.source) !== '__all') {
    filter.source = String(query.source);
  }

  // Warehouse filter
  if (query.warehouse && /^[0-9a-fA-F]{24}$/.test(String(query.warehouse))) {
    filter.warehouse = new mongoose.Types.ObjectId(String(query.warehouse));
  }

  // Actor / staff filter
  if (query.actor && /^[0-9a-fA-F]{24}$/.test(String(query.actor))) {
    filter.actor = new mongoose.Types.ObjectId(String(query.actor));
  }

  // Date range
  if (query.dateFrom || query.dateTo) {
    const dateFilter: Record<string, Date> = {};
    if (query.dateFrom) dateFilter.$gte = new Date(String(query.dateFrom));
    if (query.dateTo) {
      const to = new Date(String(query.dateTo));
      to.setHours(23, 59, 59, 999);
      dateFilter.$lte = to;
    }
    filter.createdAt = dateFilter;
  }

  // Delta direction filter: 'in' (positive), 'out' (negative), 'adjustment'
  if (query.direction) {
    const dir = String(query.direction);
    if (dir === 'in') filter.delta = { $gt: 0 };
    else if (dir === 'out') filter.delta = { $lt: 0 };
    else if (dir === 'zero') filter.delta = 0;
  }

  return filter;
}

/** Main paginated ledger endpoint */
export const getStockLedger = async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit), 10) || 25));
    const skip = (page - 1) * limit;

    const filter = buildFilter(req.query as Record<string, unknown>);

    // Text-based search on product name/SKU — needs a join via populate, so we do it in two steps
    let productIds: mongoose.Types.ObjectId[] | undefined;
    const search = String(req.query.search || '').trim();
    if (search && !filter.product) {
      const term = escapeRegex(search);
      const matchedProducts = await Product.find({ ...(req as any).storeFilter, 
        $or: [
          { name: { $regex: term, $options: 'i' } },
          { sku:  { $regex: term, $options: 'i' } },
        ],
      }).select('_id').lean();
      productIds = matchedProducts.map(p => p._id as mongoose.Types.ObjectId);
      filter.product = { $in: productIds };
    }

    const [totalRecords, data] = await Promise.all([
      StockLedger.countDocuments(filter),
      StockLedger.find(filter)
        .populate('product', 'name sku price costPrice lowStockThreshold stockQuantity')
        .populate('warehouse', 'name code')
        .populate('actor', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const totalPages = Math.ceil(totalRecords / limit);
    res.json({ data, page, limit, totalRecords, totalPages });
  } catch (e) {
    console.error('getStockLedger error:', (e as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/** Summary stats aggregation */
export const getStockLedgerSummary = async (req: AuthRequest, res: Response) => {
  try {
    const filter = buildFilter(req.query as Record<string, unknown>);

    const [agg, lowStockCount, totalTransactions, trendAgg] = await Promise.all([
      StockLedger.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalIn:  { $sum: { $cond: [{ $gt: ['$delta', 0] }, '$delta', 0] } },
            totalOut: { $sum: { $cond: [{ $lt: ['$delta', 0] }, { $abs: '$delta' }, 0] } },
          },
        },
      ]),
      // Low stock: products where stockQuantity < lowStockThreshold
      Product.countDocuments({ ...(req as any).storeFilter, 
        $expr: { $lt: ['$stockQuantity', '$lowStockThreshold'] },
      }),
      StockLedger.countDocuments(filter),
      // Trend: daily aggregations of in/out
      StockLedger.aggregate([
        { $match: filter },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            qtyIn: { $sum: { $cond: [{ $gt: ['$delta', 0] }, '$delta', 0] } },
            qtyOut: { $sum: { $cond: [{ $lt: ['$delta', 0] }, { $abs: '$delta' }, 0] } },
          }
        },
        { $sort: { _id: 1 } },
        { $limit: 30 }
      ])
    ]);

    // Current total stock across all products
    const stockAgg = await Product.aggregate([
      { $group: { _id: null, totalStock: { $sum: '$stockQuantity' }, totalValue: { $sum: { $multiply: ['$stockQuantity', '$price'] } } } },
    ]);

    const summary = agg[0] || { totalIn: 0, totalOut: 0 };
    const stockInfo = stockAgg[0] || { totalStock: 0, totalValue: 0 };

    res.json({
      currentStock:    stockInfo.totalStock,
      totalStockValue: stockInfo.totalValue,
      totalStockIn:    summary.totalIn,
      totalStockOut:   summary.totalOut,
      lowStockItems:   lowStockCount,
      totalTransactions,
      trend:           trendAgg.map(t => ({ date: t._id, in: t.qtyIn, out: t.qtyOut })),
    });
  } catch (e) {
    console.error('getStockLedgerSummary error:', (e as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/** CSV export endpoint */
export const exportStockLedgerCsv = async (req: AuthRequest, res: Response) => {
  try {
    const filter = buildFilter(req.query as Record<string, unknown>);

    const data = await StockLedger.find(filter)
      .populate('product', 'name sku')
      .populate('warehouse', 'name code')
      .populate('actor', 'name email')
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="stock-ledger-export.csv"');
    res.write('\ufeff'); // BOM

    const headers = ['#', 'Date', 'Product', 'SKU', 'Warehouse', 'Type', 'Delta', 'Balance After', 'Actor', 'Source Ref'];
    res.write(headers.join(',') + '\n');

    data.forEach((row: any, idx: number) => {
      const line = [
        escapeCsvField(idx + 1),
        escapeCsvField(row.createdAt ? new Date(row.createdAt).toISOString() : ''),
        escapeCsvField(row.product?.name),
        escapeCsvField(row.product?.sku),
        escapeCsvField(row.warehouse?.name),
        escapeCsvField(row.source),
        escapeCsvField(row.delta),
        escapeCsvField(row.productTotalAfter),
        escapeCsvField(row.actor?.name || row.actor?.email || 'System'),
        escapeCsvField(row.sourceId?.toString() || ''),
      ].join(',');
      res.write(line + '\n');
    });

    res.end();
  } catch (e) {
    console.error('exportStockLedgerCsv error:', (e as Error).message);
    if (!res.headersSent) res.status(500).json({ message: 'Export failed' });
  }
};
