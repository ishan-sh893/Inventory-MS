import mongoose, { type ClientSession } from 'mongoose';
import { applyInventoryDelta, getDefaultWarehouseId } from './inventory.service';
import type { StockLedgerSource } from '../models/StockLedger';
import { processSaleFIFO, restoreStockToBatches } from './batch.service';
import Batch from '../models/Batch';

export type OrderLine = {
  product: mongoose.Types.ObjectId;
  quantity: number;
  warehouse?: mongoose.Types.ObjectId;
};

export async function deductStockForLines(
  lines: OrderLine[],
  session: ClientSession | null,
  opts?: { actorId?: string; orderId?: string },
): Promise<{ productId: string; totalCOGS: number; batchesUsed: any[] }[]> {
  const sourceId = opts?.orderId ? new mongoose.Types.ObjectId(opts.orderId) : undefined;
  const results = [];
  for (const line of lines) {
    const qty = Number(line.quantity);
    if (!Number.isFinite(qty) || qty < 1) {
      throw new Error('INVALID_LINE_QTY');
    }
    const wh = line.warehouse ?? (await getDefaultWarehouseId(session));
    
    // 1. Update general inventory balance
    await applyInventoryDelta({
      session,
      productId: line.product,
      warehouseId: wh,
      delta: -qty,
      source: 'order.reserve',
      sourceId,
      actorId: opts?.actorId,
      notifyLowStock: !session,
    });

    // 2. Process FIFO batches
    try {
        const fifo = await processSaleFIFO(line.product, qty, session);
        results.push({
            productId: line.product.toString(),
            totalCOGS: fifo.totalCOGS,
            batchesUsed: fifo.batchesUsed
        });
    } catch (e) {
        if ((e as Error).message === 'INSUFFICIENT_BATCH_STOCK') {
            // For backward compatibility: if no batches exist but stock does, 
            // we might want to allow it or create a "legacy batch".
            // The user said "Prevent selling more than available stock" and 
            // "Validate batch availability". 
            // So we throw.
            throw new Error('INSUFFICIENT_STOCK'); 
        }
        throw e;
    }
  }
  return results;
}

export async function restoreStockForLines(
  lines: OrderLine[],
  session: ClientSession | null,
  opts?: { actorId?: string; orderId?: string; ledgerSource?: StockLedgerSource },
): Promise<void> {
  const source: StockLedgerSource = opts?.ledgerSource ?? 'order.release';
  const sourceId = opts?.orderId ? new mongoose.Types.ObjectId(opts.orderId) : undefined;
  for (const line of lines) {
    const qty = Number(line.quantity);
    if (!Number.isFinite(qty) || qty < 1) continue;
    const wh = line.warehouse ?? (await getDefaultWarehouseId(session));
    await applyInventoryDelta({
      session,
      productId: line.product,
      warehouseId: wh,
      delta: qty,
      source,
      sourceId,
      actorId: opts?.actorId,
      notifyLowStock: !session,
    });

    // 2. Restore to FIFO batches
    await restoreStockToBatches(line.product, qty, session);
  }
}

export function toOrderLines(
  items: Array<{ product: mongoose.Types.ObjectId; quantity: number; warehouse?: mongoose.Types.ObjectId }>,
): OrderLine[] {
  return items.map((i) => ({
    product: i.product,
    quantity: i.quantity,
    warehouse: i.warehouse,
  }));
}
