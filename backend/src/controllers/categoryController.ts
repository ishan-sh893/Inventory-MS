import { Request, Response } from 'express';
import Category from '../models/Category';
import { escapeRegex } from '../utils/escapeRegex';

export const getCategories = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        let query = {};
        if (req.query.search && String(req.query.search).trim()) {
            const term = escapeRegex(String(req.query.search).trim());
            query = { name: { $regex: term, $options: 'i' } };
        }

        const totalRecords = await Category.countDocuments(query);
        const categories = await Category.find(query)
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });

        res.json({ data: categories, page, limit, totalRecords, totalPages: Math.ceil(totalRecords / limit) });
    } catch (err) {
        res.status(500).json({ message: 'Server Error' });
    }
};

export const createCategory = async (req: Request, res: Response) => {
    try {
        const category = new Category({
            ...req.body,
            createdBy: (req as any).user?.userId || (req as any).user?.id
        });
        await category.save();
        res.status(201).json(category);
    } catch (err) {
        res.status(400).json({ message: 'Failed to create category' });
    }
};

export const updateCategory = async (req: Request, res: Response) => {
    try {
        const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!category) return res.status(404).json({ message: 'Category not found' });
        res.json(category);
    } catch (err) {
        res.status(400).json({ message: 'Failed to update category' });
    }
};

export const deleteCategory = async (req: Request, res: Response) => {
    try {
        const category = await Category.findByIdAndDelete(req.params.id);
        if (!category) return res.status(404).json({ message: 'Category not found' });
        res.json({ message: 'Category deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to delete category' });
    }
};
