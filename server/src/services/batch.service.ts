import mongoose, { ClientSession } from 'mongoose';
import Batch from '../models/Batch';

export interface BatchUsage {
    batchId: mongoose.Types.ObjectId;
    quantityTaken: number;
    purchasePrice: number;
}

export interface FIFOResult {
    totalCOGS: number;
    batchesUsed: BatchUsage[];
}

/**
 * Creates a new inventory batch.
 */
export const createBatch = async (data: {
    productId: string | mongoose.Types.ObjectId;
    quantity: number;
    purchasePrice: number;
    purchaseDate?: Date;
    expiryDate?: Date;
    session?: ClientSession | null;
}) => {
    const batch = new Batch({
        product: data.productId,
        quantity: data.quantity,
        remainingQuantity: data.quantity,
        purchasePrice: data.purchasePrice,
        purchaseDate: data.purchaseDate || new Date(),
        expiryDate: data.expiryDate
    });
    return await batch.save(data.session ? { session: data.session } : undefined);
};

/**
 * Retrieves all batches with remaining stock for a product, sorted by date (FIFO).
 */
export const getAvailableBatches = async (productId: string | mongoose.Types.ObjectId) => {
    return await Batch.find({
        product: productId,
        remainingQuantity: { $gt: 0 }
    }).sort({ purchaseDate: 1 });
};

/**
 * Processes a sale using FIFO logic: deducts from oldest batches first.
 * Returns COGS and details of batches used.
 */
export const processSaleFIFO = async (
    productId: string | mongoose.Types.ObjectId,
    quantityToSell: number,
    session?: ClientSession | null
): Promise<FIFOResult> => {
    const batches = await Batch.find({
        product: productId,
        remainingQuantity: { $gt: 0 }
    })
    .sort({ purchaseDate: 1 })
    .session(session || null);

    let remainingToSell = quantityToSell;
    let totalCOGS = 0;
    const batchesUsed: BatchUsage[] = [];

    for (const batch of batches) {
        if (remainingToSell <= 0) break;

        const take = Math.min(batch.remainingQuantity, remainingToSell);
        batch.remainingQuantity -= take;
        totalCOGS += take * batch.purchasePrice;

        batchesUsed.push({
            batchId: batch._id as mongoose.Types.ObjectId,
            quantityTaken: take,
            purchasePrice: batch.purchasePrice
        });

        remainingToSell -= take;
        await batch.save({ session: session || undefined });
    }

    if (remainingToSell > 0) {
        // Batch stock is exhausted before quantity is satisfied.
        // This is a real data integrity problem — do NOT silently create a ghost batch.
        throw new Error('INSUFFICIENT_BATCH_STOCK');
    }

    return { totalCOGS, batchesUsed };
};

/**
 * Restores stock back to batches. 
 * For simplicity, we restore to the oldest batch so it gets sold first again.
 */
export const restoreStockToBatches = async (
    productId: string | mongoose.Types.ObjectId,
    quantityToRestore: number,
    session?: ClientSession | null
) => {
    // Sort newest-first so returned units are appended to the most recent batch
    // and will be sold LAST — correct FIFO behaviour for returns.
    const batch = await Batch.findOne({ product: productId }).sort({ purchaseDate: -1 }).session(session || null);
    if (batch) {
        batch.remainingQuantity += quantityToRestore;
        await batch.save({ session: session || undefined });
    } else {
        // Fallback: Create a restoration batch if no batches exist
        await createBatch({
            productId,
            quantity: quantityToRestore,
            purchasePrice: 0,
            session
        });
    }
};
