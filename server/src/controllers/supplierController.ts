import { Request, Response } from 'express';
import Supplier from '../models/Supplier';
import { escapeRegex } from '../utils/escapeRegex';

export const getSuppliers = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        let query = {};
        if (req.query.search && String(req.query.search).trim()) {
            const term = escapeRegex(String(req.query.search).trim());
            query = { name: { $regex: term, $options: 'i' } };
        }

        const total = await Supplier.countDocuments(query);
        const suppliers = await Supplier.find(query)
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });

        res.json({ data: suppliers, total, page, totalPages: Math.ceil(total / limit) });
    } catch (err) {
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
