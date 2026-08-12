import mongoose, { type ClientSession } from 'mongoose';
import Product from '../models/Product';
import Warehouse from '../models/Warehouse';
import InventoryBalance from '../models/InventoryBalance';
import StockLedger, { type StockLedgerSource } from '../models/StockLedger';
import { enqueueLowStockCheck } from './notification.queue';

let defaultWarehouseIdCache: mongoose.Types.ObjectId | null = null;

export function clearDefaultWarehouseCache(): void {
  defaultWarehouseIdCache = null;
}

export async function getDefaultWarehouseId(session: ClientSession | null): Promise<mongoose.Types.ObjectId> {
  let q = Warehouse.findOne({ isDefault: true });
  if (session) q = q.session(session);
  let w = await q;
  if (w) {
    defaultWarehouseIdCache = w._id as mongoose.Types.ObjectId;
    return defaultWarehouseIdCache;
  }

  try {
    const doc = new Warehouse({ name: 'Main', code: 'MAIN', isDefault: true });
    await doc.save(session ? { session } : undefined);
    defaultWarehouseIdCache = doc._id as mongoose.Types.ObjectId;
    return defaultWarehouseIdCache;
  } catch (err: unknown) {
    const msg = ((err as Error).message || '').toLowerCase();
    if (!msg.includes('e11000') && !msg.includes('duplicate')) {
      throw err;
    }
    let q2 = Warehouse.findOne({ $or: [{ isDefault: true }, { code: 'MAIN' }] });
    if (session) q2 = q2.session(session);
    w = await q2;
    if (!w) throw err;
    defaultWarehouseIdCache = w._id as mongoose.Types.ObjectId;
    return defaultWarehouseIdCache;
  }
}

export async function sumBalancesForProduct(
  productId: mongoose.Types.ObjectId,
  session: ClientSession | null,
): Promise<number> {
  let agg = InventoryBalance.aggregate([
    { $match: { product: productId } },
    { $group: { _id: null, t: { $sum: '$quantity' } } },
  ]);
  if (session) agg = agg.session(session);
  const r = await agg.exec();
  return r[0]?.t ?? 0;
}

async function syncProductTotalFromBalances(
  productId: mongoose.Types.ObjectId,
  session: ClientSession | null,
): Promise<number> {
  const total = await sumBalancesForProduct(productId, session);
  await Product.findByIdAndUpdate(productId, { $set: { stockQuantity: total } }, { session: session || undefined });
  return total;
}

/**
 * When no per-warehouse row exists, seed one from Product.stockQuantity (migration / legacy).
 */
export async function ensureBalanceRowFromLegacy(
  productId: mongoose.Types.ObjectId,
  session: ClientSession | null,
): Promise<void> {
  let countQ = InventoryBalance.countDocuments({ product: productId });
  if (session) countQ = countQ.session(session);
  if ((await countQ) > 0) return;

  let pQ = Product.findById(productId);
  if (session) pQ = pQ.session(session);
  const p = await pQ.lean();
  if (!p) throw new Error('PRODUCT_NOT_FOUND');

  const wh = await getDefaultWarehouseId(session);
  await InventoryBalance.findOneAndUpdate(
    { product: productId, warehouse: wh },
    { $setOnInsert: { quantity: Math.max(0, Number(p.stockQuantity) || 0) } },
    { upsert: true, session: session || undefined },
  );
}

export interface ApplyDeltaParams {
  session: ClientSession | null;
  productId: mongoose.Types.ObjectId;
  warehouseId: mongoose.Types.ObjectId;
  delta: number;
  source: StockLedgerSource;
  sourceId?: mongoose.Types.ObjectId;
  actorId?: string;
  meta?: Record<string, unknown>;
  notifyLowStock?: boolean;
}

export async function applyInventoryDelta(params: ApplyDeltaParams): Promise<{
  productTotal: number;
  warehouseQty: number;
}> {
  const {
    session,
    productId,
    warehouseId,
    delta,
    source,
    sourceId,
    actorId,
    meta,
  } = params;

  const notifyLowStock = params.notifyLowStock ?? !session;

  const deltaNum = Number(delta);
  if (!Number.isFinite(deltaNum)) {
    throw new Error('INVALID_DELTA');
  }

  await ensureBalanceRowFromLegacy(productId, session);

  if (deltaNum === 0) {
    let rowQ = InventoryBalance.findOne({ product: productId, warehouse: warehouseId });
    if (session) rowQ = rowQ.session(session);
    const row = await rowQ.lean();
    const productTotal = await syncProductTotalFromBalances(productId, session);
    if (notifyLowStock) {
      enqueueLowStockCheck(String(productId));
    }
    return { productTotal, warehouseQty: row?.quantity ?? 0 };
  }

  if (deltaNum < 0) {
    const updated = await InventoryBalance.findOneAndUpdate(
      { product: productId, warehouse: warehouseId, quantity: { $gte: -deltaNum } },
      { $inc: { quantity: deltaNum } },
      { session: session || undefined, new: true },
    );
    if (!updated) {
      let rowQ = InventoryBalance.findOne({ product: productId, warehouse: warehouseId });
      if (session) rowQ = rowQ.session(session);
      const row = await rowQ.lean();
      const avail = row?.quantity ?? 0;
      throw new Error(`INSUFFICIENT_STOCK:${avail}`);
    }
  } else if (deltaNum > 0) {
    await InventoryBalance.findOneAndUpdate(
      { product: productId, warehouse: warehouseId },
      { $inc: { quantity: deltaNum } },
      { session: session || undefined, new: true, upsert: true },
    );
  }

  let rowQ = InventoryBalance.findOne({ product: productId, warehouse: warehouseId });
  if (session) rowQ = rowQ.session(session);
  const row = await rowQ.lean();
  const warehouseQty = row?.quantity ?? 0;

  const productTotal = await syncProductTotalFromBalances(productId, session);

  let actorOid: mongoose.Types.ObjectId | undefined;
  if (actorId && mongoose.Types.ObjectId.isValid(actorId)) {
    try {
      actorOid = new mongoose.Types.ObjectId(actorId);
    } catch {
      actorOid = undefined;
    }
  }

  await StockLedger.create(
    [
      {
        product: productId,
        warehouse: warehouseId,
        delta: deltaNum,
        quantityAfter: warehouseQty,
        productTotalAfter: productTotal,
        source,
        sourceId,
        actor: actorOid,
        meta,
      },
    ],
    { session: session || undefined },
  );

  if (notifyLowStock) {
    enqueueLowStockCheck(String(productId));
  }

  return { productTotal, warehouseQty };
}

export function notifyLowStockIfNeeded(productId: string): void {
  enqueueLowStockCheck(productId);
}

/**
 * Match legacy PATCH /stock: set global on-hand total by applying delta on the default warehouse bucket.
 */
export async function applyAbsoluteProductTotal(
  productId: mongoose.Types.ObjectId,
  newTotal: number,
  session: ClientSession | null,
  actorId?: string,
  notifyLowStock?: boolean,
): Promise<number> {
  await ensureBalanceRowFromLegacy(productId, session);
  const wh = await getDefaultWarehouseId(session);
  const sum = await sumBalancesForProduct(productId, session);
  const delta = newTotal - sum;
  if (delta === 0) {
    return sum;
  }
  const { productTotal } = await applyInventoryDelta({
    session,
    productId,
    warehouseId: wh,
    delta,
    source: 'adjustment.set',
    actorId,
    notifyLowStock: notifyLowStock ?? !session,
  });
  return productTotal;
}

export async function deleteBalancesForProduct(
  productId: mongoose.Types.ObjectId,
  session: ClientSession | null,
): Promise<void> {
  let q = InventoryBalance.deleteMany({ product: productId });
  if (session) q = q.session(session);
  await q;
}
