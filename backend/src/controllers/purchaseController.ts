import mongoose from 'mongoose';
import { Request, Response } from 'express';
import Purchase from '../models/Purchase';
import Product from '../models/Product';
import Supplier from '../models/Supplier';
import { AuthRequest } from '../middleware/auth';
import { recordActivity } from '../services/activityLog.service';
import { applyInventoryDelta, getDefaultWarehouseId } from '../services/inventory.service';
import { notifyLowStockIfNeeded } from '../services/inventory.service';
import { runWithTransactionSafe } from '../utils/runTransaction';
import { createBatch } from '../services/batch.service';

function logError(label: string, err: unknown): void {
  if (err instanceof Error) {
    console.error(label, err.message);
    if (err.stack) console.error(err.stack);
    return;
  }
  const mongo = err as { name?: string; code?: number; errmsg?: string };
  if (mongo?.name || mongo?.code != null) {
    console.error(label, mongo.name, mongo.code, mongo.errmsg ?? err);
    return;
  }
  console.error(label, err);
}

export const getPurchases = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search as string;

    const filter: any = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      
      const products = await Product.find({ ...(req as any).storeFilter,  name: regex }).select('_id');
      const productIds = products.map((p) => p._id);
      
      const suppliers = await Supplier.find({ ...(req as any).storeFilter,  name: regex }).select('_id');
      const supplierIds = suppliers.map((s) => s._id);

      filter.$or = [
        { invoiceNo: regex },
        { product: { $in: productIds } },
        { supplier: { $in: supplierIds } }
      ];
    }
    
    if (req.query.supplier) {
      filter.supplier = req.query.supplier;
    }

    const totalRecords = await Purchase.countDocuments(filter);
    const purchases = await Purchase.find(filter)
      .populate('product', 'name sku')
      .populate('supplier', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({ data: purchases, page, limit, totalRecords, totalPages: Math.ceil(totalRecords / limit) });
  } catch (err: unknown) {
    console.error('getPurchases error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createPurchase = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const { product: productId, supplier, quantity, costPrice, invoiceNo } = req.body;
    const totalCost = quantity * costPrice;

    const productExists = await Product.findById(productId).select('_id').lean();
    if (!productExists) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const supplierExists = await Supplier.findById(supplier).select('_id').lean();
    if (!supplierExists) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    let purchaseId = '';
    try {
      await runWithTransactionSafe(async (session) => {
        const purchase = new Purchase({
          product: productId,
          supplier,
          quantity,
          costPrice,
          totalCost,
          invoiceNo: invoiceNo || undefined,
          createdBy: userId,
        });
        await purchase.save(session ? { session } : undefined);
        purchaseId = String(purchase._id);

        const wh = await getDefaultWarehouseId(session);
        await applyInventoryDelta({
          session,
          productId: new mongoose.Types.ObjectId(productId),
          warehouseId: wh,
          delta: quantity,
          source: 'purchase',
          sourceId: purchase._id as mongoose.Types.ObjectId,
          actorId: userId,
          notifyLowStock: false,
        });

        // FIFO: Create a new batch for this purchase
        await createBatch({
          productId,
          quantity,
          purchasePrice: costPrice,
          purchaseDate: purchase.purchaseDate,
          session
        });
      });
    } catch (invErr: unknown) {
      logError('Purchase transaction / inventory failed:', invErr);
      const invMsg = invErr instanceof Error ? invErr.message : String(invErr ?? '');
      if (purchaseId) {
        try {
          await Purchase.findByIdAndDelete(purchaseId);
        } catch (cleanupErr) {
          console.error('Purchase rollback cleanup failed:', (cleanupErr as Error).message);
        }
      }
      if (invMsg === 'INVALID_DELTA') {
        return res.status(400).json({ message: 'Invalid quantity for stock update' });
      }
      if (invMsg === 'INSUFFICIENT_STOCK') {
        return res.status(400).json({ message: 'Stock update rejected (insufficient stock for adjustment)' });
      }
      if (invMsg === 'PRODUCT_NOT_FOUND') {
        return res.status(404).json({ message: 'Product not found' });
      }
      return res.status(400).json({
        message: 'Stock could not be updated. The purchase was not saved. Please try again.',
      });
    }

    notifyLowStockIfNeeded(productId);

    if (userId) {
      await recordActivity(userId, 'purchase.create', 'Purchase', purchaseId, {
        productId,
        quantity,
      });
    }

    const result = await Purchase.findById(purchaseId)
      .populate('product', 'name sku')
      .populate('supplier', 'name email')
      .lean();
    if (!result) {
      return res.status(500).json({ message: 'Purchase was created but could not be loaded. Please refresh.' });
    }
    res.status(201).json(result);
  } catch (err: unknown) {
    logError('createPurchase error:', err);
    const msg = err instanceof Error ? err.message : String(err ?? '');
    if (msg.includes('duplicate key') || msg.includes('E11000')) {
      return res.status(409).json({ message: 'This purchase conflicts with existing data' });
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const parts = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: parts.join('; ') || 'Invalid purchase data' });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: `Invalid ${err.path}` });
    }
    const isLikelyDbOutage =
      /MongoNetworkError|MongoServerSelectionError|ECONNREFUSED|ENOTFOUND|socket/i.test(msg) ||
      (typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        String((err as { name?: string }).name).includes('Mongo'));
    res.status(isLikelyDbOutage ? 503 : 500).json({
      message:
        process.env.NODE_ENV === 'development' && msg
          ? msg
          : 'Could not complete purchase. Please try again or contact support if this continues.',
    });
  }
};
