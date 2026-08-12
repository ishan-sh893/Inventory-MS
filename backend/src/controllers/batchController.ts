import { Request, Response } from 'express';
import { getAvailableBatches } from '../services/batch.service';
import Batch from '../models/Batch';

export const getProductBatches = async (req: Request, res: Response) => {
    try {
        const productId = req.params.productId as string;
        const batches = await getAvailableBatches(productId);
        res.json(batches);
    } catch (err: unknown) {
        console.error('getProductBatches error:', (err as Error).message);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const getInventoryReportByBatch = async (req: Request, res: Response) => {
    try {
        const report = await Batch.find({ ...(req as any).storeFilter,  remainingQuantity: { $gt: 0 } })
            .populate('product', 'name sku price')
            .sort({ product: 1, purchaseDate: 1 });
        res.json(report);
    } catch (err: unknown) {
        console.error('getInventoryReportByBatch error:', (err as Error).message);
        res.status(500).json({ message: 'Server Error' });
    }
};
