import { Request, Response } from 'express';
import Store from '../models/Store';
import StoreTransfer from '../models/StoreTransfer';
import User from '../models/User';
import Product from '../models/Product';
import Sale from '../models/Sale';

export const getStores = async (req: Request, res: Response) => {
  try {
    let filter = {};
    const user = (req as any).user;
    
    if (user.role !== 'admin') {
      if (!user.storeIds || user.storeIds.length === 0) {
        return res.json([]);
      }
      filter = { _id: { $in: user.storeIds } };
    }
    
    const stores = await Store.find(filter).populate('managerId', 'name email');
    res.json(stores);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

export const getStoreById = async (req: Request, res: Response) => {
  try {
    const store = await Store.findById(req.params.id).populate('managerId', 'name email');
    if (!store) return res.status(404).json({ message: 'Store not found' });
    res.json(store);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

export const createStore = async (req: Request, res: Response) => {
  try {
    const newStore = new Store(req.body);
    const savedStore = await newStore.save();
    res.status(201).json(savedStore);
  } catch (error: any) {
    res.status(400).json({ message: error.message });
  }
};

export const updateStore = async (req: Request, res: Response) => {
  try {
    const updatedStore = await Store.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updatedStore) return res.status(404).json({ message: 'Store not found' });
    res.json(updatedStore);
  } catch (error: any) {
    res.status(400).json({ message: error.message });
  }
};

export const deleteStore = async (req: Request, res: Response) => {
  try {
    const deletedStore = await Store.findByIdAndUpdate(req.params.id, { status: 'closed' }, { new: true });
    if (!deletedStore) return res.status(404).json({ message: 'Store not found' });
    res.json({ message: 'Store marked as closed' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

export const getStoreStats = async (req: Request, res: Response) => {
  try {
    const storeId = req.params.id;
    const user = (req as any).user;
    
    if (user.role !== 'admin') {
      const dbUser = await User.findById(user.userId);
      if (!dbUser?.storeIds?.some(id => id.toString() === storeId)) {
        return res.status(403).json({ message: 'Access denied for this store' });
      }
    }

    const [productsCount, sales] = await Promise.all([
      Product.countDocuments({ storeId }),
      Sale.find({ storeId })
    ]);

    const totalRevenue = sales.reduce((acc, sale: any) => acc + sale.totalAmount, 0);

    res.json({
      totalProducts: productsCount,
      totalSales: sales.length,
      totalRevenue
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

export const assignStaff = async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;
    const storeId = req.params.id;

    // Log for debugging assign-staff requests
    console.debug(`assignStaff called by=${(req as any).user?.userId || 'unknown'} store=${storeId} targetUser=${userId}`);

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!user.storeIds) user.storeIds = [];
    
    // Check if already assigned
    if (user.storeIds.some(id => id.toString() === storeId)) {
      return res.status(400).json({ message: 'User already assigned to this store' });
    }

    user.storeIds.push(storeId as any);
    await user.save();

    res.json({ message: 'Staff assigned successfully' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

export const removeStaff = async (req: Request, res: Response) => {
  try {
    const { id: storeId, userId } = req.params;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.storeIds) {
      user.storeIds = user.storeIds.filter(id => id.toString() !== storeId);
      await user.save();
    }

    res.json({ message: 'Staff removed successfully' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

export const getStoreStaff = async (req: Request, res: Response) => {
  try {
    const storeId = req.params.id;
    const user = (req as any).user;
    
    if (user.role !== 'admin') {
      const dbUser = await User.findById(user.userId);
      if (!dbUser?.storeIds?.some(id => id.toString() === storeId)) {
        return res.status(403).json({ message: 'Access denied for this store' });
      }
    }

    const staff = await User.find({ storeIds: storeId }).select('-password');
    res.json(staff);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

export const transferStock = async (req: Request, res: Response) => {
  try {
    const { fromStoreId, toStoreId, productId, quantity } = req.body;
    
    if (fromStoreId === toStoreId) {
      return res.status(400).json({ message: 'Cannot transfer to the same store' });
    }

    const sourceProduct: any = await Product.findOne({ _id: productId, storeId: fromStoreId });
    if (!sourceProduct) return res.status(404).json({ message: 'Product not found in source store' });
    
    if (sourceProduct.stockQuantity < quantity) {
      return res.status(400).json({ message: 'Insufficient stock in source store' });
    }

    // Deduct from source
    sourceProduct.stockQuantity -= quantity;
    await sourceProduct.save();

    // Check if product exists in destination store (by SKU/Name or simply assuming it does)
    // For this example, assuming products are copied per store with same SKU but different storeId
    // If not found, a new product should be created or linked. Assuming we find by SKU:
    let destProduct: any = await Product.findOne({ sku: sourceProduct.sku, storeId: toStoreId });
    
    if (!destProduct) {
      // Create clone in destination store
      destProduct = new Product({
        name: sourceProduct.name,
        sku: sourceProduct.sku,
        description: sourceProduct.description,
        price: sourceProduct.price,
        costPrice: sourceProduct.costPrice,
        category: sourceProduct.category,
        supplier: sourceProduct.supplier,
        createdBy: (req as any).user._id,
        stockQuantity: quantity,
        storeId: toStoreId,
        lowStockThreshold: sourceProduct.lowStockThreshold
      });
    } else {
      destProduct.stockQuantity += quantity;
    }
    await destProduct.save();

    // Log transfer
    const transfer = new StoreTransfer({
      fromStoreId,
      toStoreId,
      productId: sourceProduct._id,
      quantity,
      transferredBy: (req as any).user._id
    });
    await transfer.save();

    res.json({ message: 'Stock transferred successfully', transfer });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};
