import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import User from '../models/User';
import { signAccessToken } from '../utils/jwtTokens';
import { authenticate, requireRole } from '../middleware/auth';

describe('Auth middleware', () => {
  let app: express.Express;

  beforeAll(() => {
    app = express();
    app.get('/protected', authenticate, (req, res) => {
      res.json({ ok: true, user: (req as any).user });
    });

    app.get('/admin', authenticate, requireRole(['admin']), (req, res) => {
      res.json({ ok: true });
    });

    app.get('/require-only', requireRole(['admin']), (req, res) => {
      res.json({ ok: true });
    });
  });

  afterEach(async () => {
    await User.deleteMany({});
  });

  it('MW-01: No Authorization header -> 401', async () => {
    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/No token/);
  });

  it('MW-02: Malformed token -> 401', async () => {
    const res = await request(app).get('/protected').set('Authorization', 'Bearer badtoken');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Token is not valid/);
  });

  it('MW-03: Valid token, user exists, tokenVersion matches -> next()', async () => {
    const user = await User.create({ name: 'A', email: 'a@test', passwordHash: 'h', role: 'staff' });
    const token = signAccessToken(user._id.toString(), 'staff', user.tokenVersion ?? 0);
    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.userId).toBe(user._id.toString());
  });

  it('MW-04: Valid token but user deleted -> 401', async () => {
    const user = await User.create({ name: 'B', email: 'b@test', passwordHash: 'h', role: 'staff' });
    const token = signAccessToken(user._id.toString(), 'staff', user.tokenVersion ?? 0);
    await User.deleteMany({});
    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/User not found/);
  });

  it('MW-05: Valid token but tokenVersion mismatch -> 401', async () => {
    const user = await User.create({ name: 'C', email: 'c@test', passwordHash: 'h', role: 'staff', tokenVersion: 1 });
    const token = signAccessToken(user._id.toString(), 'staff', 0);
    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/invalidated/);
  });

  it('MW-06: requireRole admin with admin role -> next()', async () => {
    const user = await User.create({ name: 'D', email: 'd@test', passwordHash: 'h', role: 'admin' });
    const token = signAccessToken(user._id.toString(), 'admin', user.tokenVersion ?? 0);
    const res = await request(app).get('/admin').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('MW-07: requireRole admin with staff role -> 403', async () => {
    const user = await User.create({ name: 'E', email: 'e@test', passwordHash: 'h', role: 'staff' });
    const token = signAccessToken(user._id.toString(), 'staff', user.tokenVersion ?? 0);
    const res = await request(app).get('/admin').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('MW-08: requireRole admin|store with store role -> next()', async () => {
    const user = await User.create({ name: 'F', email: 'f@test', passwordHash: 'h', role: 'store' });
    const token = signAccessToken(user._id.toString(), 'store', user.tokenVersion ?? 0);
    const res = await request(app).get('/admin').set('Authorization', `Bearer ${token}`);
    // /admin requires admin, so store should be 403; test route below handles multiple allowed
    expect(res.status).toBe(403);

    // Now test allow list
    app.get('/multi', authenticate, requireRole(['admin', 'store']), (req, r) => r.json({ ok: true }));
    const res2 = await request(app).get('/multi').set('Authorization', `Bearer ${token}`);
    expect(res2.status).toBe(200);
  });

  it('MW-09: requireRole with no req.user -> 401', async () => {
    const res = await request(app).get('/require-only');
    expect(res.status).toBe(401);
  });
});
