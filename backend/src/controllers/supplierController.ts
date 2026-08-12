import { Request, Response } from 'express';
import Supplier from '../models/Supplier';
import Purchase from '../models/Purchase';
import { escapeRegex } from '../utils/escapeRegex';
import mongoose from 'mongoose';

export const getSuppliers = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        let query: any = {};
        if (req.query.search && String(req.query.search).trim()) {
            const term = escapeRegex(String(req.query.search).trim());
            query = { name: { $regex: term, $options: 'i' } };
        }

        const totalRecords = await Supplier.countDocuments(query);
        const suppliers = await Supplier.find(query)
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 })
            .lean();

        // Aggregate real purchase stats for each supplier in one query
        const supplierIds = suppliers.map(s => s._id);
        const purchaseStats = await Purchase.aggregate([
            { $match: { supplier: { $in: supplierIds } } },
            {
                $group: {
                    _id: '$supplier',
                    totalPurchases: { $sum: 1 },
                    totalSpent: { $sum: '$totalCost' },
                    lastPurchaseDate: { $max: '$purchaseDate' },
                }
            }
        ]);

        const statsMap = new Map<string, any>();
        for (const stat of purchaseStats) {
            statsMap.set(String(stat._id), stat);
        }

        const suppliersWithStats = suppliers.map(s => {
            const stat = statsMap.get(String(s._id));
            return {
                ...s,
                totalPurchases: stat?.totalPurchases ?? 0,
                totalSpent: stat?.totalSpent ?? 0,
                lastPurchaseDate: stat?.lastPurchaseDate ?? null,
            };
        });

        res.json({ data: suppliersWithStats, page, limit, totalRecords, totalPages: Math.ceil(totalRecords / limit) });
    } catch (err) {
        console.error('getSuppliers error:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const createSupplier = async (req: Request, res: Response) => {
    try {
        const supplier = new Supplier({
            ...req.body,
            createdBy: (req as any).user?.userId || (req as any).user?.id
        });
        await supplier.save();
        res.status(201).json(supplier);
    } catch (err) {
        res.status(400).json({ message: 'Failed to create supplier' });
    }
};

export const updateSupplier = async (req: Request, res: Response) => {
    try {
        const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
        res.json(supplier);
    } catch (err) {
        res.status(400).json({ message: 'Failed to update supplier' });
    }
};

export const deleteSupplier = async (req: Request, res: Response) => {
    try {
        const supplier = await Supplier.findByIdAndDelete(req.params.id);
        if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
        res.json({ message: 'Supplier deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to delete supplier' });
    }
};

export const getSupplierById = async (req: Request, res: Response) => {
    try {
        const supplierId = String(req.params.id);
        const supplier = await Supplier.findById(supplierId).lean();
        if (!supplier) return res.status(404).json({ message: 'Supplier not found' });

        // Aggregate real purchase stats for this single supplier
        const stats = await Purchase.aggregate([
            { $match: { supplier: new mongoose.Types.ObjectId(supplierId) } },
            {
                $group: {
                    _id: '$supplier',
                    totalPurchases: { $sum: 1 },
                    totalSpent: { $sum: '$totalCost' },
                    lastPurchaseDate: { $max: '$purchaseDate' },
                }
            }
        ]);

        const stat = stats[0];
        res.json({
            ...supplier,
            totalPurchases: stat?.totalPurchases ?? 0,
            totalSpent: stat?.totalSpent ?? 0,
            lastPurchaseDate: stat?.lastPurchaseDate ?? null,
        });
    } catch (err) {
        console.error('getSupplierById error:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

