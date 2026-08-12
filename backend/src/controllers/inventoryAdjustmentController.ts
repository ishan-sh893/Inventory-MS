import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/auth';
import Product from '../models/Product';
import { applyInventoryDelta, getDefaultWarehouseId } from '../services/inventory.service';
import { createBatch, processSaleFIFO } from '../services/batch.service';
import { recordActivity } from '../services/activityLog.service';

export const adjustStock = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.userId;
    const role = req.user?.role;

    if (role !== 'admin') {
        return res.status(403).json({ message: 'Only admins can perform manual stock adjustments' });
    }

    const { productId, quantity, reason, notes } = req.body;

    if (!productId || quantity === undefined || !reason) {
        return res.status(400).json({ message: 'Product ID, quantity, and reason are required' });
    }

    const quantityNum = Number(quantity);
    if (isNaN(quantityNum) || quantityNum === 0) {
        return res.status(400).json({ message: 'Invalid quantity' });
    }

    // Security: Prevent massive accidental changes
    if (Math.abs(quantityNum) > 10000) {
        return res.status(400).json({ message: 'Adjustment quantity too large. Please contact support if this is intended.' });
    }

    try {
        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        const session = await mongoose.startSession();
        let result: { productTotal: number; warehouseQty: number } | undefined;

        await session.withTransaction(async () => {
            const whId = await getDefaultWarehouseId(session);
            
            result = await applyInventoryDelta({
                session,
                productId: new mongoose.Types.ObjectId(productId),
                warehouseId: whId,
                delta: quantityNum,
                source: 'adjustment',
                actorId: userId,
                meta: { reason, notes },
                notifyLowStock: true
            });

            // Keep the FIFO batch ledger in sync with the balance change.
            if (quantityNum > 0) {
                // Stock increase — create a new batch (cost=0, tagged as adjustment).
                await createBatch({
                    productId,
                    quantity: quantityNum,
                    purchasePrice: 0,
                    session,
                });
            } else {
                // Stock decrease — deduct from existing batches using FIFO.
                try {
                    await processSaleFIFO(
                        new mongoose.Types.ObjectId(productId),
                        Math.abs(quantityNum),
                        session
                    );
                } catch (fifoErr) {
                    if ((fifoErr as Error).message === 'INSUFFICIENT_BATCH_STOCK') {
                        // Batch stock is lower than balance — this is pre-existing drift.
                        // Allow the balance adjustment to proceed; log the discrepancy.
                        console.warn(
                            `[adjustment] Batch drift detected for product ${productId}: ` +
                            `balance decreased by ${Math.abs(quantityNum)} but batch stock was insufficient. ` +
                            `Run /api/admin/batch-reconcile to audit.`
                        );
                    } else {
                        throw fifoErr;
                    }
                }
            }
        });

        session.endSession();

        await recordActivity(userId!, 'inventory.adjust', 'Product', productId, {
            delta: quantityNum,
            reason,
            notes,
            newTotal: result?.productTotal
        });

        res.status(200).json({
            message: 'Stock adjusted successfully',
            newQuantity: result?.productTotal
        });

    } catch (err: any) {
        console.error('Adjustment error:', err);
        if (err.message === 'INSUFFICIENT_STOCK') {
            return res.status(400).json({ message: 'Insufficient stock to perform this decrease' });
        }
        res.status(500).json({ message: 'Server error during adjustment' });
    }
};
