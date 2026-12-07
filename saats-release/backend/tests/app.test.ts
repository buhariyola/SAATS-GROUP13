import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/index';

describe('health', () => {
  it('reports ok', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });
});

describe('access control', () => {
  it('blocks protected routes without a token', async () => {
    const r = await request(app).get('/api/grades/me');
    expect(r.status).toBe(401);
  });

  it('rejects forged tokens', async () => {
    const r = await request(app).get('/api/grades/me').set('Authorization', 'Bearer forged.token.value');
    expect(r.status).toBe(401);
  });

  it('blocks the admin area without a token', async () => {
    const r = await request(app).get('/api/admin/stats');
    expect(r.status).toBe(401);
  });
});

describe('input validation', () => {
  it('rejects a weak password at registration', async () => {
    const r = await request(app).post('/api/auth/register').send({
      fullName: 'Test User', email: 'test@example.com', password: 'short',
      matricNo: 'UG22CSC1043', level: 300, departmentId: 1,
    });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('Validation failed');
  });

  it('rejects a malformed login body', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(r.status).toBe(400);
  });
});
