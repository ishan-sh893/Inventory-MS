import mongoose from 'mongoose';
import { Response } from 'express';
import SaleReturn from '../models/SaleReturn';
import Sale from '../models/Sale';
import { AuthRequest } from '../middleware/auth';
import { applyInventoryDelta, getDefaultWarehouseId, notifyLowStockIfNeeded } from '../services/inventory.service';
import { restoreStockToBatches } from '../services/batch.service';

export const getSaleReturns = async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search as string;

    const filter: any = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      const products = await mongoose.model('Product').find({ ...(req as any).storeFilter,  name: regex }).select('_id');
      const productIds = products.map((p: any) => p._id);
      filter.$or = [
        { reason: regex },
        { notes: regex },
        { product: { $in: productIds } }
      ];
    }

    const totalRecords = await SaleReturn.countDocuments(filter);
    const returns = await SaleReturn.find(filter)
      .populate('sale', 'quantity unitPrice saleDate')
      .populate('product', 'name sku')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({ data: returns, page, limit, totalRecords, totalPages: Math.ceil(totalRecords / limit) });
  } catch (err: unknown) {
    console.error('getSaleReturns error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createSaleReturn = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const { sale: saleId, returnQty, reason, notes } = req.body;

    const sale = await Sale.findById(saleId).populate('product', 'name');
    if (!sale) return res.status(404).json({ message: 'Original sale not found' });

    const existingReturns = await SaleReturn.aggregate([ { $match: { ...(req as any).storeFilter,  sale: sale._id, status: { $ne: 'Rejected' } } },
      { $group: { _id: null, totalReturned: { $sum: '$returnQty' } } },
    ]);
    const alreadyReturned = existingReturns[0]?.totalReturned || 0;

    if (returnQty <= 0 || alreadyReturned + returnQty > sale.quantity) {
      return res.status(400).json({
        message: `Cannot return ${returnQty} units. Already returned: ${alreadyReturned}, Original qty: ${sale.quantity}`,
      });
    }

    const unitPrice = sale.unitPrice || 0;
    const refundAmount = returnQty * unitPrice;

    const saleReturn = new SaleReturn({
      sale: saleId,
      product: sale.product,
      returnQty,
      unitPrice,
      refundAmount,
      reason,
      notes,
      status: 'Pending',
      createdBy: userId,
    });

    await saleReturn.save();
    res.status(201).json(saleReturn);
  } catch (err: unknown) {
    console.error('createSaleReturn error:', (err as Error).message);
    res.status(400).json({ message: (err as Error).message || 'Failed to create sale return' });
  }
};

export const updateSaleReturnStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected' });
    }

    const saleReturn = await SaleReturn.findById(req.params.id);
    if (!saleReturn) return res.status(404).json({ message: 'Sale return not found' });

    if (saleReturn.status !== 'Pending') {
      return res.status(400).json({
        message: `Cannot change status. Current status is already ${saleReturn.status}`,
      });
    }

    if (status === 'Approved') {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const wh = await getDefaultWarehouseId(session);
          await applyInventoryDelta({
            session,
            productId: saleReturn.product as mongoose.Types.ObjectId,
            warehouseId: wh,
            delta: saleReturn.returnQty,
            source: 'sale_return.approve',
            sourceId: saleReturn._id as mongoose.Types.ObjectId,
            actorId: userId,
            notifyLowStock: false,
          });
          // Restore the units back into the batch ledger so future sales can use them.
          await restoreStockToBatches(
            saleReturn.product as mongoose.Types.ObjectId,
            saleReturn.returnQty,
            session
          );
        });
      } finally {
        session.endSession();
      }
      notifyLowStockIfNeeded(String(saleReturn.product));
    }

    saleReturn.status = status;
    await saleReturn.save();
    res.json(saleReturn);
  } catch (err: unknown) {
    const msg = (err as Error).message;
    console.error('updateSaleReturnStatus error:', msg);
    res.status(400).json({ message: msg || 'Failed to update status' });
  }
};

export const deleteSaleReturn = async (req: AuthRequest, res: Response) => {
  try {
    const saleReturn = await SaleReturn.findById(req.params.id);
    if (!saleReturn) return res.status(404).json({ message: 'Sale return not found' });

    if (saleReturn.status !== 'Pending') {
      return res.status(400).json({ message: 'Can only delete Pending returns' });
    }

    await SaleReturn.findByIdAndDelete(req.params.id);
    res.json({ message: 'Sale return deleted' });
  } catch (err: unknown) {
    console.error('deleteSaleReturn error:', (err as Error).message);
    res.status(500).json({ message: 'Failed to delete sale return' });
  }
};
