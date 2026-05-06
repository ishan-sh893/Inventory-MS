import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

export const createPurchaseSchema = z.object({
  product: objectId,
  supplier: objectId,
  quantity: z.coerce.number().int().min(1),
  costPrice: z.coerce.number().nonnegative().finite(),
  totalCost: z.coerce.number().nonnegative().finite().optional(),
  invoiceNo: z.string().trim().max(200).optional().or(z.literal('')),
});

export const createPurchaseReturnSchema = z.object({
  purchase: objectId,
  returnQty: z.coerce.number().int().min(1),
  reason: z.enum(['Defective', 'Wrong Item', 'Overstock', 'Supplier Error', 'Other']),
  notes: z.string().max(5000).optional().or(z.literal('')),
});

export const updatePurchaseReturnStatusSchema = z.object({
  status: z.enum(['Approved', 'Rejected']),
});
