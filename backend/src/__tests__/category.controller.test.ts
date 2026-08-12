import express from 'express';
import request from 'supertest';
import bodyParser from 'body-parser';
import Category from '../models/Category';
import User from '../models/User';
import * as categoryController from '../controllers/categoryController';

describe('Category Controller', () => {
  let app: express.Express;
  let adminId: string;

  beforeAll(async () => {
    app = express();
    app.use(bodyParser.json());
    const admin = await User.create({ name: 'CAdmin', email: 'cat@p', passwordHash: 'h', role: 'admin' });
    adminId = admin._id.toString();

    app.get('/api/categories', categoryController.getCategories);
    app.post('/api/categories', (req, res, next) => { (req as any).user = { userId: adminId }; next(); }, categoryController.createCategory);
    app.put('/api/categories/:id', categoryController.updateCategory);
    app.delete('/api/categories/:id', categoryController.deleteCategory);
  });

  afterEach(async () => {
    await Category.deleteMany({});
  });

  it('CAT-01: GET /api/categories empty DB -> 200 empty array', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('CAT-03: POST /api/categories admin valid name -> 201', async () => {
    const res = await request(app).post('/api/categories').send({ name: 'Food' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Food');
  });

  it('CAT-06: DELETE /api/categories/:id valid ID -> 200', async () => {
    const c = await Category.create({ name: 'DelCat', createdBy: adminId as any });
    const res = await request(app).delete(`/api/categories/${c._id.toString()}`);
    expect(res.status).toBe(200);
  });
});
