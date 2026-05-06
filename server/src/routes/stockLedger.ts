import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import StockLedger from '../models/StockLedger';

const router = express.Router();

// GET /api/stock-ledger
router.get('/', authenticate, requireRole('admin'), async (req: any, res: any) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
    const limit = Math.max(1, parseInt(String(req.query.limit), 10) || 50);
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (req.query.source) filter.source = req.query.source;

    const [total, data] = await Promise.all([
      StockLedger.countDocuments(filter),
      StockLedger.find(filter)
        .populate('product', 'name sku')
        .populate('warehouse', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      data,
      page,
      limit,
      total,
    });
  } catch (err: any) {
    console.error('getStockLedger error:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

export default router;
