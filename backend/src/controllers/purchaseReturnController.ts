import mongoose from 'mongoose';
import { Response } from 'express';
import PurchaseReturn from '../models/PurchaseReturn';
import Purchase from '../models/Purchase';
import { AuthRequest } from '../middleware/auth';
import { applyInventoryDelta, getDefaultWarehouseId, notifyLowStockIfNeeded } from '../services/inventory.service';

export const getPurchaseReturns = async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search as string;

    const filter: any = {};
    if (req.query.supplier) {
      filter.supplier = req.query.supplier;
    }
    
    if (search) {
      const regex = new RegExp(search, 'i');

      const products = await mongoose.model('Product').find({ ...(req as any).storeFilter,  name: regex }).select('_id');
      const productIds = products.map((p: any) => p._id);
      
      const suppliers = await mongoose.model('Supplier').find({ ...(req as any).storeFilter,  name: regex }).select('_id');
      const supplierIds = suppliers.map((s: any) => s._id);

      filter.$or = [
        { reason: regex },
        { notes: regex },
        { product: { $in: productIds } },
        { supplier: { $in: supplierIds } }
      ];
    }

    const totalRecords = await PurchaseReturn.countDocuments(filter);
    const returns = await PurchaseReturn.find(filter)
      .populate('purchase', 'quantity costPrice purchaseDate')
      .populate('product', 'name sku')
      .populate('supplier', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({ data: returns, page, limit, totalRecords, totalPages: Math.ceil(totalRecords / limit) });
  } catch (err: unknown) {
    console.error('getPurchaseReturns error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createPurchaseReturn = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const { purchase: purchaseId, returnQty, reason, notes } = req.body;

    const purchase = await Purchase.findById(purchaseId);
    if (!purchase) return res.status(404).json({ message: 'Original purchase not found' });

    const supplierId = purchase.supplier;
    const productId = purchase.product;

    const existingReturns = await PurchaseReturn.aggregate([ { $match: { ...(req as any).storeFilter,  purchase: purchase._id, status: { $ne: 'Rejected' } } },
      { $group: { _id: null, totalReturned: { $sum: '$returnQty' } } },
    ]);
    const alreadyReturned = existingReturns[0]?.totalReturned || 0;

    if (alreadyReturned + returnQty > purchase.quantity) {
      return res.status(400).json({
        message: `Cannot return ${returnQty} units. Already returned: ${alreadyReturned}, original quantity: ${purchase.quantity}`,
      });
    }

    const costPrice = purchase.costPrice || 0;
    const refundAmount = returnQty * costPrice;

    const purchaseReturn = new PurchaseReturn({
      purchase: purchaseId,
      supplier: supplierId,
      product: productId,
      returnQty,
      costPrice,
      refundAmount,
      reason,
      notes: notes || undefined,
      status: 'Pending',
      createdBy: userId,
    });

    await purchaseReturn.save();

    await purchaseReturn.populate('supplier', 'name');
    await purchaseReturn.populate('product', 'name sku');
    await purchaseReturn.populate('purchase', 'quantity costPrice purchaseDate');

    res.status(201).json(purchaseReturn);
  } catch (err: unknown) {
    const msg = (err as Error).message || '';
    if (msg.includes('duplicate key') || msg.includes('E11000')) {
      return res.status(409).json({ message: 'This return conflicts with existing data' });
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const parts = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: parts.join('; ') || 'Invalid purchase return data' });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: `Invalid ${err.path}` });
    }
    console.error('createPurchaseReturn error:', msg);
    res.status(400).json({ message: 'Failed to create purchase return' });
  }
};

export const updatePurchaseReturnStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected' });
    }

    const purchaseReturn = await PurchaseReturn.findById(req.params.id);
    if (!purchaseReturn) return res.status(404).json({ message: 'Purchase return not found' });

    if (purchaseReturn.status !== 'Pending') {
      return res.status(400).json({
        message: `Cannot change status. Current status is already ${purchaseReturn.status}`,
      });
    }

    if (status === 'Approved') {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const wh = await getDefaultWarehouseId(session);
          await applyInventoryDelta({
            session,
            productId: purchaseReturn.product as mongoose.Types.ObjectId,
            warehouseId: wh,
            delta: -purchaseReturn.returnQty,
            source: 'purchase_return.approve',
            sourceId: purchaseReturn._id as mongoose.Types.ObjectId,
            actorId: userId,
            notifyLowStock: false,
          });
          purchaseReturn.status = status;
          await purchaseReturn.save({ session });
        });
      } finally {
        session.endSession();
      }
      notifyLowStockIfNeeded(String(purchaseReturn.product));
    } else {
      // Rejected — just update status, no stock change needed.
      purchaseReturn.status = status;
      await purchaseReturn.save();
    }
    res.json(purchaseReturn);
  } catch (err: unknown) {
    const msg = (err as Error).message;
    if (msg === 'INSUFFICIENT_STOCK') {
      return res.status(400).json({ message: 'Insufficient stock to return goods to supplier' });
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const parts = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: parts.join('; ') || 'Invalid data' });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: `Invalid ${err.path}` });
    }
    console.error('updatePurchaseReturnStatus error:', msg);
    res.status(400).json({ message: 'Failed to update status' });
  }
};

export const deletePurchaseReturn = async (req: AuthRequest, res: Response) => {
  try {
    const purchaseReturn = await PurchaseReturn.findById(req.params.id);
    if (!purchaseReturn) return res.status(404).json({ message: 'Purchase return not found' });

    if (purchaseReturn.status !== 'Pending') {
      return res.status(400).json({ message: 'Can only delete Pending returns' });
    }

    await PurchaseReturn.findByIdAndDelete(req.params.id);
    res.json({ message: 'Purchase return deleted' });
  } catch (err: unknown) {
    console.error('deletePurchaseReturn error:', (err as Error).message);
    res.status(500).json({ message: 'Failed to delete purchase return' });
  }
};
