import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const variantOptionGroupSchema = z.object({
  name: z.string().trim().min(1).max(80),
  values: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  sku: z.string().trim().min(1).max(80),
  barcode: z.string().trim().max(80).optional().or(z.literal('')),
  description: z.string().max(5000).optional().or(z.literal('')),
  image: z.string().max(2000).optional().or(z.literal('')),
  price: z.coerce.number().nonnegative().finite(),
  costPrice: z.coerce.number().nonnegative().finite(),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(10),
  category: objectId,
  supplier: objectId,
  storeId: objectId.optional().or(z.literal('')),
  variantOptions: z.array(variantOptionGroupSchema).max(20).optional(),
});

export const updateProductSchema = createProductSchema.partial();

export const updateStockSchema = z.object({
  stockQuantity: z.coerce.number().int().min(0),
});
