import express from 'express';
import request from 'supertest';
import bodyParser from 'body-parser';
import mongoose from 'mongoose';
import Product from '../models/Product';
import User from '../models/User';

// Mock inventory.service and batch.service and activity log
jest.mock('../services/inventory.service', () => ({
  applyInventoryDelta: jest.fn().mockResolvedValue(undefined),
  getDefaultWarehouseId: jest.fn().mockResolvedValue(new mongoose.Types.ObjectId()),
  notifyLowStockIfNeeded: jest.fn(),
}));

jest.mock('../services/batch.service', () => ({
  processSaleFIFO: jest.fn().mockResolvedValue({ totalCOGS: 0, batchesUsed: [] }),
}));

jest.mock('../services/activityLog.service', () => ({ recordActivity: jest.fn().mockResolvedValue(undefined) }));

// Import controller after mocks
import { createSale } from '../controllers/salesController';

describe('Sales controller transaction safety', () => {
  let app: express.Express;
  let productId: string;
  let userId: string;

  beforeAll(async () => {
    app = express();
    app.use(bodyParser.json());

    // route that injects user and calls controller
    app.post('/api/sales', (req, res, next) => {
      (req as any).user = { userId, role: 'staff' };
      next();
    }, createSale);

    // create a user and product
    const user = await User.create({ name: 'S', email: 's@test', passwordHash: 'h', role: 'staff' });
    userId = user._id.toString();

    const prod = await Product.create({
      name: 'Widget', price: 10, costPrice: 5, lowStockThreshold: 1, stockQuantity: 100, sku: 'W1', category: new mongoose.Types.ObjectId(), supplier: new mongoose.Types.ObjectId(), createdBy: user._id,
    });
    productId = prod._id.toString();
  });

  afterEach(async () => {
    // restore startSession mock if any
    (mongoose.startSession as any).mockRestore?.();
    await Product.deleteMany({});
  });

  afterAll(async () => {
    await User.deleteMany({});
  });

  it('BUG03-T2: createSale called twice in sequence -> both succeed without session leak', async () => {
    // Mock startSession to simulate withTransaction throwing the specific error
    jest.spyOn(mongoose, 'startSession').mockImplementation(async () => {
      let closed = false;
      return {
        withTransaction: async (_fn: any) => {
          throw new Error('Transaction numbers are only allowed on a replica set');
        },
        endSession: () => {
          if (closed) throw new Error('Cannot call endSession twice');
          closed = true;
        },
      } as any;
    });

    // First call
    const res1 = await request(app).post('/api/sales').send({ product: productId, quantity: 1 });
    expect(res1.status).toBe(201);

    // Second call
    const res2 = await request(app).post('/api/sales').send({ product: productId, quantity: 1 });
    expect(res2.status).toBe(201);
  });
});
