import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const orderItemSchema = z.object({
  product: objectId,
  quantity: z.coerce.number().int().min(1).max(100_000),
  warehouse: objectId.optional(),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1).max(100),
  notes: z.string().max(2000).optional().or(z.literal('')),
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']).optional(),
  customer: objectId.optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']),
});

export const updateOrderSchema = z
  .object({
    notes: z.string().max(2000).optional().or(z.literal('')),
    status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']).optional(),
    items: z.array(orderItemSchema).min(1).max(100).optional(),
  })
  .refine((d) => d.notes !== undefined || d.status !== undefined || d.items !== undefined, {
    message: 'At least one of notes, status, or items is required',
  });
