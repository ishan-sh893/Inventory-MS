import { Response } from 'express';
import Warehouse from '../models/Warehouse';
import { AuthRequest } from '../middleware/auth';
import { clearDefaultWarehouseCache } from '../services/inventory.service';

export const listWarehouses = async (req: AuthRequest, res: Response) => {
  try {
    const data = await Warehouse.find().sort({ isDefault: -1, name: 1 }).lean();
    res.json({ data });
  } catch (e) {
    console.error('listWarehouses', (e as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createWarehouse = async (req: AuthRequest, res: Response) => {
  try {
    const { name, code, isDefault } = req.body;
    if (!name || !code) {
      return res.status(400).json({ message: 'name and code are required' });
    }
    if (isDefault) {
      await Warehouse.updateMany({ ...(req as any).storeFilter, }, { $set: { isDefault: false } });
      clearDefaultWarehouseCache();
    }
    const w = new Warehouse({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      isDefault: !!isDefault,
    });
    await w.save();
    clearDefaultWarehouseCache();
    res.status(201).json(w);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg.includes('duplicate')) {
      return res.status(409).json({ message: 'Warehouse code already exists' });
    }
    console.error('createWarehouse', msg);
    res.status(400).json({ message: 'Failed to create warehouse' });
  }
};
