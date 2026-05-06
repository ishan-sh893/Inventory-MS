import mongoose from 'mongoose';
import { Response } from 'express';
import StockLedger from '../models/StockLedger';
import { AuthRequest } from '../middleware/auth';

export const getStockLedger = async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit), 10) || 50));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};
    if (req.query.product && /^[0-9a-fA-F]{24}$/.test(String(req.query.product))) {
      filter.product = new mongoose.Types.ObjectId(String(req.query.product));
    }
    if (req.query.source) filter.source = String(req.query.source);

    const [total, data] = await Promise.all([
      StockLedger.countDocuments(filter),
      StockLedger.find(filter)
        .populate('product', 'name sku')
        .populate('warehouse', 'name code')
        .populate('actor', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({ data, page, limit, total });
  } catch (e) {
    console.error('getStockLedger', (e as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};
