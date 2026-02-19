'use strict';

const request = require('supertest');
const { app, server } = require('../../src/index');

afterAll((done) => server.close(done));

// ── Health Routes ─────────────────────────────────────────────────────────────
describe('Health Routes', () => {
  it('GET /health → 200', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'healthy');
  });

  it('GET /health/live → 200', async () => {
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('alive');
  });

  it('GET /health/ready → 200', async () => {
    const res = await request(app).get('/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body).toHaveProperty('uptime');
  });
});

// ── API Routes ────────────────────────────────────────────────────────────────
describe('Items API', () => {
  let createdId;

  it('GET /api/v1/items → 200 empty list', async () => {
    const res = await request(app).get('/api/v1/items');
    expect(res.status).toBe(200);
    expect(res.body.data).toBeInstanceOf(Array);
    expect(res.body.meta).toHaveProperty('total');
  });

  it('POST /api/v1/items → 201 creates item', async () => {
    const res = await request(app)
      .post('/api/v1/items')
      .send({ name: 'Test Item', description: 'A test description' });

    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.name).toBe('Test Item');
    createdId = res.body.data.id;
  });

  it('POST /api/v1/items → 422 missing name', async () => {
    const res = await request(app).post('/api/v1/items').send({ description: 'No name' });
    expect(res.status).toBe(422);
    expect(res.body).toHaveProperty('errors');
  });

  it('GET /api/v1/items/:id → 200 returns item', async () => {
    const res = await request(app).get(`/api/v1/items/${createdId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(createdId);
  });

  it('GET /api/v1/items/:id → 404 not found', async () => {
    const res = await request(app).get('/api/v1/items/99999');
    expect(res.status).toBe(404);
  });

  it('PUT /api/v1/items/:id → 200 updates item', async () => {
    const res = await request(app)
      .put(`/api/v1/items/${createdId}`)
      .send({ name: 'Updated Name' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Updated Name');
    expect(res.body.data).toHaveProperty('updatedAt');
  });

  it('DELETE /api/v1/items/:id → 204', async () => {
    const res = await request(app).delete(`/api/v1/items/${createdId}`);
    expect(res.status).toBe(204);
  });

  it('DELETE /api/v1/items/:id → 404 after deletion', async () => {
    const res = await request(app).delete(`/api/v1/items/${createdId}`);
    expect(res.status).toBe(404);
  });
});

// ── 404 handler ───────────────────────────────────────────────────────────────
describe('404 Handler', () => {
  it('Unknown route → 404', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error', 'Not Found');
  });
});

// ── Metrics ───────────────────────────────────────────────────────────────────
describe('Metrics endpoint', () => {
  it('GET /metrics → 200 with prometheus format', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('http_requests_total');
  });
});
