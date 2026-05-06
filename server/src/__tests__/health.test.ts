import request from 'supertest';
import express from 'express';

describe('smoke', () => {
  it('express responds on a minimal app', async () => {
    const app = express();
    app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
