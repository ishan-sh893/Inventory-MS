import { Response } from 'express';
import mongoose from 'mongoose';
import Order from '../models/Order';
import Product from '../models/Product';
import { AuthRequest } from '../middleware/auth';
import { escapeRegex } from '../utils/escapeRegex';
import { recordActivity } from '../services/activityLog.service';
import {
  deductStockForLines,
  restoreStockForLines,
  toOrderLines,
} from '../services/orderInventory.service';
import { notifyLowStockIfNeeded } from '../services/inventory.service';
import { runWithTransactionSafe } from '../utils/runTransaction';

function routeId(req: AuthRequest): string {
  const v = req.params['id'] as string | string[] | undefined;
  if (v == null) return '';
  return Array.isArray(v) ? String(v[0]) : String(v);
}

const ALLOWED_SORT = new Set([
  'createdAt',
  '-createdAt',
  'orderDate',
  '-orderDate',
  'totalAmount',
  '-totalAmount',
  'status',
  '-status',
  'orderNumber',
  '-orderNumber',
]);

async function buildLineItemsFromCatalog(
  items: Array<{ product: string; quantity: number; warehouse?: string }>,
): Promise<{
  lineItems: {
    product: mongoose.Types.ObjectId;
    quantity: number;
    price: number;
    warehouse?: mongoose.Types.ObjectId;
  }[];
  totalAmount: number;
}> {
  const lineItems: {
    product: mongoose.Types.ObjectId;
    quantity: number;
    price: number;
    warehouse?: mongoose.Types.ObjectId;
  }[] = [];
  let totalAmount = 0;

  for (const item of items) {
    const p = await Product.findById(item.product).lean();
    if (!p) {
      throw new Error(`PRODUCT_NOT_FOUND:${item.product}`);
    }
    const price = p.price;
    const qty = item.quantity;
    lineItems.push({
      product: new mongoose.Types.ObjectId(item.product),
      quantity: qty,
      price,
      warehouse: item.warehouse ? new mongoose.Types.ObjectId(item.warehouse) : undefined,
    });
    totalAmount += price * qty;
  }

  return { lineItems, totalAmount };
}

function linesFromOrderDoc(
  items: Array<{ product: unknown; quantity: number; warehouse?: unknown }>,
): import('../services/orderInventory.service').OrderLine[] {
  return items.map((i) => ({
    product:
      i.product instanceof mongoose.Types.ObjectId
        ? i.product
        : new mongoose.Types.ObjectId(String(i.product)),
    quantity: i.quantity,
    warehouse: i.warehouse
      ? i.warehouse instanceof mongoose.Types.ObjectId
        ? i.warehouse
        : new mongoose.Types.ObjectId(String(i.warehouse))
      : undefined,
  }));
}

async function populateOrder(id: string) {
  return Order.findById(id)
    .populate('user', 'name email')
    .populate('supplier', 'name email phone address contactPerson contactInfo')
    .populate('items.product', 'name price sku')
    .populate('items.warehouse', 'name code')
    .lean();
}

export const getOrders = async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 10));
    const skip = (page - 1) * limit;

    const search = ((req.query.search as string) || '').trim();
    const status = ((req.query.status as string) || '').trim();
    const supplierId = ((req.query.supplier as string) || '').trim();
    let sort = (req.query.sort as string) || '-createdAt';
    if (!ALLOWED_SORT.has(sort)) sort = '-createdAt';

    const query: Record<string, unknown> = {};

    if (supplierId) {
      query.supplier = supplierId;
    }

    const currentUserId = req.user?.userId;
    const role = req.user?.role;
    if (currentUserId && role !== 'admin') {
      query.createdBy = currentUserId;
    }

    if (search) {
      const escaped = escapeRegex(search);
      const objectIdSearch = /^[0-9a-fA-F]{24}$/.test(search) ? search : null;
      const orClause: object[] = [{ notes: { $regex: escaped, $options: 'i' } }, { orderNumber: { $regex: escaped, $options: 'i' } }];
      if (objectIdSearch) orClause.push({ _id: objectIdSearch });
      query.$or = orClause;
    }

    if (status) {
      query.status = status;
    }

    const totalRecords = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .populate('user', 'name email')
      .populate('supplier', 'name email phone contactPerson contactInfo')
      .populate('items.product', 'name price sku')
      .populate('items.warehouse', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({ data: orders, page, limit, totalRecords, totalPages: Math.ceil(totalRecords / limit) });
  } catch (err: unknown) {
    console.error('getOrders error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getOrderById = async (req: AuthRequest, res: Response) => {
  try {
    const order = await Order.findById(routeId(req))
      .populate('user', 'name email')
      .populate('supplier', 'name email phone address contactPerson contactInfo panNumber country')
      .populate('items.product', 'name price sku')
      .populate('items.warehouse', 'name code')
      .lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const uid = req.user?.userId;
    const role = req.user?.role;
    const createdBy = order.createdBy ? String(order.createdBy) : '';
    const userRef = order.user ? String(order.user) : '';
    if (role !== 'admin' && uid !== createdBy && uid !== userRef) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(order);
  } catch (err: unknown) {
    console.error('getOrderById error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createOrder = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ message: 'Unauthorized' });

  const { items, notes, status, customer, supplier } = req.body;
  const initialStatus = status || 'pending';

  let lineItems: {
    product: mongoose.Types.ObjectId;
    quantity: number;
    price: number;
    warehouse?: mongoose.Types.ObjectId;
  }[] = [];
  let totalAmount = 0;
  try {
    const built = await buildLineItemsFromCatalog(items);
    lineItems = built.lineItems;
    totalAmount = built.totalAmount;
  } catch (e) {
    const msg = (e as Error).message;
    if (msg.startsWith('PRODUCT_NOT_FOUND:')) {
      return res.status(400).json({ message: 'One or more products were not found' });
    }
    console.error('createOrder error:', msg);
    return res.status(400).json({ message: 'Failed to create order' });
  }

  let orderId: string | undefined;
  try {
    await runWithTransactionSafe(async (session: mongoose.ClientSession | null) => {
      const order = new Order({
        user: customer || userId,
        supplier: supplier || undefined,
        createdBy: userId,
        items: lineItems,
        totalAmount,
        status: initialStatus,
        notes,
      });
      if (initialStatus !== 'cancelled') {
        const batchResults = await deductStockForLines(toOrderLines(lineItems), session, {
          actorId: userId,
          orderId: String(order._id),
        });

        // Map batch results back to order items
        for (const item of order.items) {
            const res = batchResults.find(r => r.productId === String(item.product));
            if (res) {
                item.cogs = res.totalCOGS;
                item.batchesUsed = res.batchesUsed;
            }
        }
      }
      await order.save(session ? { session } : undefined);
      orderId = String(order._id);
    });
  } catch (e) {
    const msg = (e as Error).message;
    if (msg.startsWith('INSUFFICIENT_STOCK')) {
      const parts = msg.split(':');
      if (parts.length > 1) {
        return res.status(400).json({ message: `Insufficient stock. Only ${parts[1]} available.` });
      }
      return res.status(400).json({ message: 'Insufficient stock for one or more products' });
    }
    console.error('createOrder transaction error:', msg);
    return res.status(400).json({ message: 'Failed to create order' });
  }

  const populated = await populateOrder(orderId!);

  for (const line of lineItems) {
    notifyLowStockIfNeeded(String(line.product));
  }

  await recordActivity(userId, 'order.create', 'Order', orderId!, {
    totalAmount,
    lines: items.length,
    orderNumber: (populated as { orderNumber?: string })?.orderNumber,
  });

  res.status(201).json(populated);
};

export const updateOrderStatus = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  const { status: nextStatus } = req.body;
  const id = routeId(req);

  const existing = await Order.findById(id).lean();
  if (!existing) return res.status(404).json({ message: 'Order not found' });
  if (existing.status === nextStatus) {
    const populated = await populateOrder(id);
    return res.json(populated);
  }

  try {
    await runWithTransactionSafe(async (session: mongoose.ClientSession | null) => {
      const q = session ? Order.findById(id).session(session) : Order.findById(id);
      const order = await q;
      if (!order) throw new Error('NOT_FOUND');
      const prevStatus = order.status;
      if (prevStatus === nextStatus) return;

      const lines = linesFromOrderDoc(order.items as Parameters<typeof linesFromOrderDoc>[0]);

      if (prevStatus !== 'cancelled' && nextStatus === 'cancelled') {
        await restoreStockForLines(lines, session, { actorId: userId, orderId: id });
      } else if (prevStatus === 'cancelled' && nextStatus !== 'cancelled') {
        const batchResults = await deductStockForLines(lines, session, { actorId: userId, orderId: id });
        
        // Update COGS for re-activated order
        for (const item of order.items) {
            const res = batchResults.find(r => r.productId === String(item.product));
            if (res) {
                item.cogs = res.totalCOGS;
                item.batchesUsed = res.batchesUsed;
            }
        }
      }

      order.status = nextStatus;
      await order.save(session ? { session } : undefined);
    });
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'NOT_FOUND') return res.status(404).json({ message: 'Order not found' });
    if (msg.startsWith('INSUFFICIENT_STOCK')) {
      const parts = msg.split(':');
      if (parts.length > 1) {
        return res.status(400).json({ message: `Insufficient stock to re-activate this order. Only ${parts[1]} available.` });
      }
      return res.status(400).json({ message: 'Insufficient stock to re-activate this order' });
    }
    console.error('updateOrderStatus error:', msg);
    return res.status(400).json({ message: 'Failed to update order status' });
  }

  const populated = await populateOrder(id);
  const pidSet = new Set(
    ((existing.items || []) as { product?: { toString(): string } }[]).map((i) => String(i.product)),
  );
  pidSet.forEach((pid) => notifyLowStockIfNeeded(pid));
  if (userId) {
    await recordActivity(userId, 'order.status', 'Order', id, { status: nextStatus });
  }
  res.json(populated);
};

export const updateOrder = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  const { notes, status, items } = req.body;
  const id = routeId(req);

  const before = await Order.findById(id).lean();
  if (!before) return res.status(404).json({ message: 'Order not found' });

  const hasItems = Array.isArray(items);
  const hasStatus = status !== undefined;
  const hasNotes = notes !== undefined;
  if (!hasItems && !hasStatus && !hasNotes) {
    return res.status(400).json({ message: 'No updates provided' });
  }

  let builtLineItems: {
    product: mongoose.Types.ObjectId;
    quantity: number;
    price: number;
    warehouse?: mongoose.Types.ObjectId;
  }[] | null = null;
  let builtTotal = 0;
  if (hasItems) {
    try {
      const built = await buildLineItemsFromCatalog(items);
      builtLineItems = built.lineItems;
      builtTotal = built.totalAmount;
    } catch (e) {
      const msg = (e as Error).message;
      if (msg.startsWith('PRODUCT_NOT_FOUND:')) {
        return res.status(400).json({ message: 'One or more products were not found' });
      }
      console.error('updateOrder error:', msg);
      return res.status(400).json({ message: 'Failed to update order' });
    }
  }

  try {
    await runWithTransactionSafe(async (session: mongoose.ClientSession | null) => {
      const q = session ? Order.findById(id).session(session) : Order.findById(id);
      const order = await q;
      if (!order) throw new Error('NOT_FOUND');

      const prevStatus = order.status;

      if (hasItems && builtLineItems) {
        if (prevStatus !== 'cancelled') {
          await restoreStockForLines(linesFromOrderDoc(order.items as Parameters<typeof linesFromOrderDoc>[0]), session, {
            actorId: userId,
            orderId: id,
          });
        }
        order.items = builtLineItems as typeof order.items;
        order.totalAmount = builtTotal;
      }

      if (hasNotes) order.notes = notes;

      const nextStatus = hasStatus ? status : order.status;

      if (!hasItems && hasStatus) {
        const lines = linesFromOrderDoc(order.items as Parameters<typeof linesFromOrderDoc>[0]);
        if (prevStatus !== 'cancelled' && nextStatus === 'cancelled') {
          await restoreStockForLines(lines, session, { actorId: userId, orderId: id });
        } else if (prevStatus === 'cancelled' && nextStatus !== 'cancelled') {
          await deductStockForLines(lines, session, { actorId: userId, orderId: id });
        }
      }

      if (hasStatus) order.status = nextStatus;

      if (hasItems && builtLineItems) {
        const effectiveStatus = hasStatus ? nextStatus : prevStatus;
        if (effectiveStatus !== 'cancelled') {
          const batchResults = await deductStockForLines(toOrderLines(builtLineItems), session, { actorId: userId, orderId: id });
          
          // Map batch results back to order items
          for (const item of order.items) {
              const res = batchResults.find(r => r.productId === String(item.product));
              if (res) {
                  item.cogs = res.totalCOGS;
                  item.batchesUsed = res.batchesUsed;
              }
          }
        }
      }

      await order.save(session ? { session } : undefined);
    });
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'NOT_FOUND') return res.status(404).json({ message: 'Order not found' });
    if (msg.startsWith('INSUFFICIENT_STOCK')) {
      const parts = msg.split(':');
      if (parts.length > 1) {
        return res.status(400).json({ message: `Insufficient stock for one or more products. Only ${parts[1]} available.` });
      }
      return res.status(400).json({ message: 'Insufficient stock for one or more products' });
    }
    console.error('updateOrder transaction error:', msg);
    return res.status(400).json({ message: 'Failed to update order' });
  }

  const populated = await populateOrder(id);
  const touched = new Set<string>();
  (before.items || []).forEach((i: { product?: unknown }) => touched.add(String(i.product)));
  if (builtLineItems) builtLineItems.forEach((i) => touched.add(String(i.product)));
  touched.forEach((pid) => notifyLowStockIfNeeded(pid));
  if (userId) {
    await recordActivity(userId, 'order.update', 'Order', id, {
      fields: [...(hasItems ? ['items', 'totalAmount'] : []), ...(hasStatus ? ['status'] : []), ...(hasNotes ? ['notes'] : [])],
    });
  }
  res.json(populated);
};

export const deleteOrder = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  const id = routeId(req);

  let deletedProductIds: string[] = [];
  try {
    await runWithTransactionSafe(async (session: mongoose.ClientSession | null) => {
      const q = session ? Order.findById(id).session(session) : Order.findById(id);
      const order = await q;
      if (!order) throw new Error('NOT_FOUND');
      deletedProductIds = (order.items || []).map((i: { product: unknown }) => String(i.product));
      if (order.status !== 'cancelled') {
        await restoreStockForLines(linesFromOrderDoc(order.items as Parameters<typeof linesFromOrderDoc>[0]), session, {
          actorId: userId,
          orderId: id,
          ledgerSource: 'order.delete_restore',
        });
      }
      await order.deleteOne(session ? { session } : undefined);
    });
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'NOT_FOUND') return res.status(404).json({ message: 'Order not found' });
    console.error('deleteOrder error:', msg);
    return res.status(500).json({ message: 'Failed to delete order' });
  }

  deletedProductIds.forEach((pid) => notifyLowStockIfNeeded(pid));

  if (userId) {
    await recordActivity(userId, 'order.delete', 'Order', id, {});
  }
  res.json({ message: 'Order deleted' });
};
