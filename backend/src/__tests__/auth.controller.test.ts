import express from 'express';
import request from 'supertest';
import bodyParser from 'body-parser';
import mongoose from 'mongoose';
import User from '../models/User';
import * as authController from '../controllers/authController';

// Mock external services
jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue({ sendMail: jest.fn().mockResolvedValue({ messageId: 'test-id' }) }),
  getTestMessageUrl: jest.fn().mockReturnValue(null),
}));

jest.mock('googleapis', () => ({
  google: { auth: { OAuth2: jest.fn().mockReturnValue({ setCredentials: jest.fn(), getAccessToken: jest.fn().mockResolvedValue({ token: 'mock-token' }) }) } },
}));

describe('Auth Controller - register', () => {
  let app: express.Express;

  beforeAll(() => {
    app = express();
    app.use(bodyParser.json());
    app.post('/api/auth/register', authController.register);
  });

  afterEach(async () => {
    await User.deleteMany({});
  });

  it('BUG02-T1: POST /api/auth/register with empty body -> 400', async () => {
    const res = await request(app).post('/api/auth/register').send({});
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Name, email, and password are required/);
  });

  it('BUG02-T2: POST /api/auth/register missing password -> 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'X', email: 'x@test.com' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Name, email, and password are required/);
  });

  it('BUG02-T3: POST /api/auth/register with valid fields -> 201', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'User', email: 'user@test.com', password: 'pass1234' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe('user@test.com');
  });
});
