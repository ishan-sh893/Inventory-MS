import mongoose from 'mongoose';
import { Response } from 'express';
import Product from '../models/Product';
import { AuthRequest } from '../middleware/auth';
import { escapeRegex } from '../utils/escapeRegex';
import { escapeCsvField } from '../utils/csv';
import { recordActivity } from '../services/activityLog.service';
import {
  ensureBalanceRowFromLegacy,
  applyAbsoluteProductTotal,
  deleteBalancesForProduct,
} from '../services/inventory.service';

function productRouteId(req: AuthRequest): string {
  const v = req.params['id'] as string | string[] | undefined;
  if (v == null) return '';
  return Array.isArray(v) ? String(v[0]) : String(v);
}

/** Paginated list where stockQuantity < lowStockThreshold (for alerts & integrations). */
export const getLowStockProducts = async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 25));
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {
      $expr: { $lt: ['$stockQuantity', '$lowStockThreshold'] },
    };

    if (req.user?.role !== 'admin' && req.user?.userId) {
      query.createdBy = req.user.userId;
    }

    const total = await Product.countDocuments(query);
    const products = await Product.find(query)
      .populate('category', 'name')
      .populate('supplier', 'name')
      .sort({ stockQuantity: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({ data: products, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err: unknown) {
    console.error('getLowStockProducts error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getProducts = async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 10));
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};
    if (req.query.search && String(req.query.search).trim()) {
      const term = escapeRegex(String(req.query.search).trim());
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { sku: { $regex: term, $options: 'i' } },
        { barcode: { $regex: term, $options: 'i' } },
      ];
    }

    const total = await Product.countDocuments(query);
    const products = await Product.find(query)
      .populate('category', 'name')
      .populate('supplier', 'name')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 })
      .lean();

    res.json({ data: products, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err: unknown) {
    console.error('getProducts error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

function normalizeBarcode(barcode?: string) {
  const t = barcode?.trim();
  return t ? t : undefined;
}

export const createProduct = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });

    const payload = {
      ...req.body,
      barcode: normalizeBarcode(req.body.barcode),
      createdBy: userId,
    };

    const duplicate = await Product.findOne({
      $or: [
        { name: payload.name },
        { sku: payload.sku },
        ...(payload.barcode ? [{ barcode: payload.barcode }] : [])
      ]
    });

    if (duplicate) {
      if (duplicate.name === payload.name) return res.status(409).json({ message: 'Product already exists with this name' });
      if (duplicate.sku === payload.sku) return res.status(409).json({ message: 'A product with this SKU already exists' });
      if (payload.barcode && duplicate.barcode === payload.barcode) return res.status(409).json({ message: 'A product with this barcode already exists' });
    }

    const product = new Product(payload);
    await product.save();
    await ensureBalanceRowFromLegacy(product._id as mongoose.Types.ObjectId, null);
    const populated = await Product.findById(product._id)
      .populate('category', 'name')
      .populate('supplier', 'name')
      .lean();

    await recordActivity(userId, 'product.create', 'Product', String(product._id), {
      sku: product.sku,
      name: product.name,
    });

    res.status(201).json(populated);
  } catch (err: unknown) {
    const msg = (err as Error).message || '';
    if (msg.includes('duplicate key') || msg.includes('E11000')) {
      if (msg.includes('sku')) {
        return res.status(409).json({ message: 'A product with this SKU already exists' });
      }
      if (msg.includes('barcode')) {
        return res.status(409).json({ message: 'A product with this barcode already exists' });
      }
      return res.status(409).json({ message: 'This product conflicts with existing data (duplicate value)' });
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const parts = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: parts.join('; ') || 'Invalid product data' });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: `Invalid ${err.path}` });
    }
    console.error('createProduct error:', msg);
    res.status(400).json({ message: 'Failed to create product' });
  }
};

const ALLOWED_UPDATE = [
  'name',
  'description',
  'image',
  'barcode',
  'price',
  'costPrice',
  'lowStockThreshold',
  'stockQuantity',
  'sku',
  'category',
  'supplier',
  'variantOptions',
] as const;

export const updateProduct = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });
    const id = productRouteId(req);

    const updates: Record<string, unknown> = {};
    for (const key of ALLOWED_UPDATE) {
      if (key in req.body && req.body[key] !== undefined) {
        if (key === 'stockQuantity') continue;
        if (key === 'barcode') updates[key] = normalizeBarcode(req.body[key]);
        else updates[key] = req.body[key];
      }
    }

    const stockQty =
      req.body.stockQuantity !== undefined ? Number(req.body.stockQuantity) : undefined;

    if (Object.keys(updates).length === 0 && stockQty === undefined) {
      return res.status(400).json({ message: 'No updates provided' });
    }

    if (Object.keys(updates).length > 0) {
      const orConditions = [];
      if (updates.name) orConditions.push({ name: updates.name });
      if (updates.sku) orConditions.push({ sku: updates.sku });
      if (updates.barcode) orConditions.push({ barcode: updates.barcode });

      if (orConditions.length > 0) {
        const duplicate = await Product.findOne({
          _id: { $ne: id },
          $or: orConditions
        });
        if (duplicate) {
          if (updates.name && duplicate.name === updates.name) return res.status(409).json({ message: 'Product already exists with this name' });
          if (updates.sku && duplicate.sku === updates.sku) return res.status(409).json({ message: 'A product with this SKU already exists' });
          if (updates.barcode && duplicate.barcode === updates.barcode) return res.status(409).json({ message: 'A product with this barcode already exists' });
        }
      }

      await Product.findByIdAndUpdate(id, { $set: updates });
    }

    if (stockQty !== undefined && Number.isFinite(stockQty)) {
      await applyAbsoluteProductTotal(
        new mongoose.Types.ObjectId(id),
        Math.max(0, Math.floor(stockQty)),
        null,
        userId,
      );
    }

    const product = await Product.findById(id)
      .populate('category', 'name')
      .populate('supplier', 'name')
      .lean();

    if (!product) return res.status(404).json({ message: 'Product not found' });

    await recordActivity(userId, 'product.update', 'Product', String(product._id), {
      fields: Object.keys(updates),
    });

    res.json(product);
  } catch (err: unknown) {
    const msg = (err as Error).message;
    if (msg.includes('duplicate key')) {
      return res.status(409).json({ message: 'SKU or barcode already exists' });
    }
    console.error('updateProduct error:', msg);
    res.status(400).json({ message: 'Failed to update product' });
  }
};

export const updateStock = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const id = productRouteId(req);
    const { stockQuantity } = req.body;
    const target = Math.max(0, Math.floor(Number(stockQuantity)));

    const exists = await Product.findById(id).select('_id').lean();
    if (!exists) return res.status(404).json({ message: 'Product not found' });

    await applyAbsoluteProductTotal(new mongoose.Types.ObjectId(id), target, null, userId);

    const product = await Product.findById(id)
      .populate('category', 'name')
      .populate('supplier', 'name')
      .lean();

    if (userId && product) {
      await recordActivity(userId, 'product.stock_set', 'Product', String(product._id), {
        stockQuantity: target,
      });
    }

    res.json(product);
  } catch (err: unknown) {
    console.error('updateStock error:', (err as Error).message);
    res.status(400).json({ message: 'Failed to update stock' });
  }
};

export const deleteProduct = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const id = productRouteId(req);
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    await deleteBalancesForProduct(product._id as mongoose.Types.ObjectId, null);
    await Product.findByIdAndDelete(id);

    if (userId) {
      await recordActivity(userId, 'product.delete', 'Product', String(product._id), {
        sku: product.sku,
        name: product.name,
      });
    }

    res.json({ message: 'Product deleted' });
  } catch (err: unknown) {
    console.error('deleteProduct error:', (err as Error).message);
    res.status(500).json({ message: 'Failed to delete product' });
  }
};

/** Stream CSV for reporting / backups (admin). */
export const exportProductsCsv = async (_req: AuthRequest, res: Response) => {
  try {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="products-export.csv"');
    res.write('\ufeff');
    res.write(
      [
        'name',
        'sku',
        'barcode',
        'category',
        'supplier',
        'price',
        'costPrice',
        'stockQuantity',
        'lowStockThreshold',
      ].join(',') + '\n',
    );

    const products = await Product.find()
      .populate('category', 'name')
      .populate('supplier', 'name')
      .sort({ createdAt: -1 })
      .lean();

    for (const doc of products) {
      const c = doc.category as { name?: string } | undefined;
      const s = doc.supplier as { name?: string } | undefined;
      const row = [
        escapeCsvField(doc.name),
        escapeCsvField(doc.sku),
        escapeCsvField(doc.barcode),
        escapeCsvField(c?.name),
        escapeCsvField(s?.name),
        escapeCsvField(doc.price),
        escapeCsvField(doc.costPrice),
        escapeCsvField(doc.stockQuantity),
        escapeCsvField(doc.lowStockThreshold),
      ].join(',');
      res.write(row + '\n');
    }

    res.end();
  } catch (err: unknown) {
    console.error('exportProductsCsv error:', (err as Error).message);
    if (!res.headersSent) res.status(500).json({ message: 'Export failed' });
  }
};
