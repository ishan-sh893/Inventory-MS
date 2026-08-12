import mongoose from 'mongoose';
import Product from '../models/Product';
import Warehouse from '../models/Warehouse';
import InventoryBalance from '../models/InventoryBalance';
import {
  getDefaultWarehouseId,
  clearDefaultWarehouseCache,
  sumBalancesForProduct,
  applyInventoryDelta,
} from '../services/inventory.service';

describe('Inventory Service', () => {
  afterEach(async () => {
    clearDefaultWarehouseCache();
    await Warehouse.deleteMany({});
    await InventoryBalance.deleteMany({});
    await Product.deleteMany({});
  });

  it('INV-01: getDefaultWarehouseId creates warehouse on first call', async () => {
    const id = await getDefaultWarehouseId(null);
    expect(mongoose.Types.ObjectId.isValid(id)).toBe(true);
    const w = await Warehouse.findById(id);
    expect(w).toBeTruthy();
    expect(w!.isDefault).toBe(true);
  });

  it('INV-02: getDefaultWarehouseId reuses existing warehouse', async () => {
    const id1 = await getDefaultWarehouseId(null);
    const id2 = await getDefaultWarehouseId(null);
    expect(String(id1)).toBe(String(id2));
  });

  it('INV-03: After cache cleared and warehouse wiped, new warehouse is created', async () => {
    const id1 = await getDefaultWarehouseId(null);
    clearDefaultWarehouseCache();
    await Warehouse.deleteMany({});
    const id2 = await getDefaultWarehouseId(null);
    expect(String(id1)).not.toBe(String(id2));
  });

  it('INV-04: sumBalancesForProduct returns 0 when no balances', async () => {
    const pid = new mongoose.Types.ObjectId();
    const sum = await sumBalancesForProduct(pid, null);
    expect(sum).toBe(0);
  });

  it('INV-05: sumBalancesForProduct returns correct sum for multiple balances', async () => {
    const pid = new mongoose.Types.ObjectId();
    const wh1 = await getDefaultWarehouseId(null);
    const wh2 = new mongoose.Types.ObjectId();
    await InventoryBalance.create([{ product: pid, warehouse: wh1, quantity: 5 }, { product: pid, warehouse: wh2, quantity: 3 }]);
    const sum = await sumBalancesForProduct(pid, null);
    expect(sum).toBe(8);
  });

  it('INV-06: applyInventoryDelta with positive delta creates/updates balance', async () => {
    const p = await Product.create({ name: 'InvP', price: 1, costPrice: 1, lowStockThreshold: 1, stockQuantity: 0, sku: 'IP', category: new mongoose.Types.ObjectId(), supplier: new mongoose.Types.ObjectId(), createdBy: new mongoose.Types.ObjectId() });
    const wh = await getDefaultWarehouseId(null);
    const res = await applyInventoryDelta({ session: null, productId: p._id, warehouseId: wh, delta: 10, source: 'purchase', actorId: undefined, notifyLowStock: false });
    expect(res.warehouseQty).toBe(10);
    const row = await InventoryBalance.findOne({ product: p._id, warehouse: wh });
    expect(row).toBeTruthy();
    expect(row!.quantity).toBe(10);
  });

  it('INV-07: applyInventoryDelta with negative delta decrements correctly', async () => {
    const p = await Product.create({ name: 'InvP2', price: 1, costPrice: 1, lowStockThreshold: 1, stockQuantity: 0, sku: 'IP2', category: new mongoose.Types.ObjectId(), supplier: new mongoose.Types.ObjectId(), createdBy: new mongoose.Types.ObjectId() });
    const wh = await getDefaultWarehouseId(null);
    // seed balance
    await applyInventoryDelta({ session: null, productId: p._id, warehouseId: wh, delta: 5, source: 'purchase', actorId: undefined, notifyLowStock: false });
    const res = await applyInventoryDelta({ session: null, productId: p._id, warehouseId: wh, delta: -2, source: 'sale', actorId: undefined, notifyLowStock: false });
    expect(res.warehouseQty).toBe(3);
    const row = await InventoryBalance.findOne({ product: p._id, warehouse: wh });
    expect(row!.quantity).toBe(3);
  });
});
