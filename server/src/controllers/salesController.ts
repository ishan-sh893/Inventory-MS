import mongoose from 'mongoose';
import { Response } from 'express';
import Sale from '../models/Sale';
import Product from '../models/Product';
import { AuthRequest } from '../middleware/auth';
import { recordActivity } from '../services/activityLog.service';
import {
  applyInventoryDelta,
  getDefaultWarehouseId,
  notifyLowStockIfNeeded,
} from '../services/inventory.service';
import { processSaleFIFO } from '../services/batch.service';

async function runWithTransactionSafe(work: (session: mongoose.ClientSession | null) => Promise<void>) {
  let session: mongoose.ClientSession | null = null;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      await work(session);
    });
  } catch (err) {
    const msg = (err as Error).message || '';
    if (msg.includes('Transaction numbers are only allowed')) {
      if (session) session.endSession();
      await work(null);
      return;
    }
    if (session) session.endSession();
    throw err;
  } finally {
    if (session) session.endSession();
  }
}

export const getSales = async (_req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(_req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(_req.query.limit as string, 10) || 10));
    const skip = (page - 1) * limit;

    const total = await Sale.countDocuments();
    const sales = await Sale.find()
      .populate('product', 'name sku price')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    res.json({ data: sales, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err: unknown) {
    console.error('getSales error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createSale = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const { product: productId, quantity, customer } = req.body;
    const quantityNum = Number(quantity);
    if (!Number.isFinite(quantityNum) || quantityNum < 1) {
      return res.status(400).json({ message: 'Invalid quantity' });
    }

    const productBefore = await Product.findById(productId).lean();
    if (!productBefore) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const unitPrice = productBefore.price;
    const totalPrice = unitPrice * quantityNum;

    let saleId = '';
    try {
      await runWithTransactionSafe(async (session) => {
        const sale = new Sale({
          product: productId,
          quantity: quantityNum,
          unitPrice,
          totalPrice,
          customer,
          createdBy: userId,
        });

        const wh = await getDefaultWarehouseId(session);
        await applyInventoryDelta({
          session,
          productId: new mongoose.Types.ObjectId(productId),
          warehouseId: wh,
          delta: -quantityNum,
          source: 'sale',
          sourceId: sale._id as mongoose.Types.ObjectId,
          actorId: userId,
          notifyLowStock: false,
        });

        // FIFO: Process batches
        try {
            const fifo = await processSaleFIFO(productId, quantityNum, session);
            sale.cogs = fifo.totalCOGS;
            sale.batchesUsed = fifo.batchesUsed;
        } catch (e) {
            if ((e as Error).message === 'INSUFFICIENT_BATCH_STOCK') {
                throw new Error('INSUFFICIENT_STOCK');
            }
            throw e;
        }

        await sale.save(session ? { session } : undefined);
        saleId = String(sale._id);
      });
    } catch (e) {
      const msg = (e as Error).message;
      if (msg === 'INSUFFICIENT_STOCK') {
        return res.status(400).json({ message: 'Insufficient stock' });
      }
      throw e;
    }

    notifyLowStockIfNeeded(productId);

    await recordActivity(userId, 'sale.create', 'Sale', saleId, {
      productId,
      quantity: quantityNum,
      totalPrice,
    });

    const saleRecord = await Sale.findById(saleId).lean();
    res.status(201).json(saleRecord);
  } catch (err: unknown) {
    console.error('createSale error:', (err as Error).message);
    res.status(400).json({ message: 'Failed to create sale' });
  }
};
