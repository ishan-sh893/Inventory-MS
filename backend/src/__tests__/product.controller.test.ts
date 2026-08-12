import express from 'express';
import request from 'supertest';
import bodyParser from 'body-parser';
import Product from '../models/Product';
import User from '../models/User';
// ensure related models are registered for populate()
import '../models/Supplier';
import '../models/Category';

import * as productController from '../controllers/productController';

describe('Product Controller (partial)', () => {
  let app: express.Express;
  let adminToken: string;

  beforeAll(async () => {
    app = express();
    app.use(bodyParser.json());
    // create admin user and capture id
    const admin = await User.create({ name: 'A', email: 'a@p', passwordHash: 'h', role: 'admin' });

    // minimal routes
    app.get('/api/products', productController.getProducts);
    app.post('/api/products', (req, res, next) => { (req as any).user = { userId: admin._id.toString(), role: 'admin' }; next(); }, productController.createProduct);
    app.delete('/api/products/:id', (req, res, next) => { (req as any).user = { userId: admin._id.toString(), role: 'admin' }; next(); }, productController.deleteProduct);
  });

  afterEach(async () => {
    await Product.deleteMany({});
  });

  it('PROD-02: GET /api/products with no products -> empty list', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('PROD-05: POST /api/products admin valid body -> 201', async () => {
    const body = { name: 'P', price: 10, costPrice: 5, sku: 'S1', category: new (require('mongoose').Types.ObjectId)(), supplier: new (require('mongoose').Types.ObjectId)() };
    const res = await request(app).post('/api/products').send(body);
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('P');
  });

  it('PROD-10: DELETE /api/products/:id admin deletes -> 200', async () => {
    const p = await Product.create({ name: 'Del', price: 1, costPrice: 1, sku: 'D1', category: new (require('mongoose').Types.ObjectId)(), supplier: new (require('mongoose').Types.ObjectId)(), createdBy: new (require('mongoose').Types.ObjectId)() });
    const res = await request(app).delete(`/api/products/${p._id.toString()}`);
    expect(res.status).toBe(200);
  });
});
