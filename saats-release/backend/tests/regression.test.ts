import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/index';
import { query, pool } from '../src/db';

const HAS_DB = !!process.env.DATABASE_URL;
const PASSWORD = 'Password123!';
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const rnd = () => crypto.randomBytes(3).toString('hex');
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

async function login(email: string): Promise<string> {
  const r = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  if (r.status !== 200) throw new Error(`login failed for ${email}`);
  return r.body.token;
}

/** Creates a staff/student account through the admin API and returns its email. */
async function makeUser(admin: string, role: string, extra: Record<string, unknown> = {}) {
  const email = `${role}-${rnd()}@saats.test`;
  const r = await request(app).post('/api/admin/users').set(auth(admin)).send({
    fullName: `Regression ${role}`, email, password: PASSWORD, role, departmentId: 1, ...extra,
  });
  if (r.status !== 201) throw new Error(`could not create ${role}: ${r.status} ${JSON.stringify(r.body)}`);
  return { id: r.body.id as number, email };
}

/** Runs statements inside a transaction that is always rolled back. Returns true if any statement failed. */
async function txShouldFail(statements: Array<[string, unknown[]?]>): Promise<boolean> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    for (const [sql, params] of statements) {
      try {
        await c.query(sql, params);
      } catch {
        return true;
      }
    }
    return false;
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
}

describe.skipIf(!HAS_DB)('security regressions (each test describes a confirmed audit finding)', () => {
  let admin: string;
  let lecturer: string;
  let studentToken: string;
  let studentId: number;
  let courseId: number;

  beforeAll(async () => {
    admin = await login('admin@saats.test');
    lecturer = await login('lecturer@saats.test');
    studentToken = await login('buhari@saats.test');
    studentId = (await request(app).get('/api/auth/me').set(auth(studentToken))).body.id;
    courseId = (await request(app).get('/api/courses').set(auth(lecturer))).body.find((c: any) => c.code === 'CSC301').id;
  });

  // Finding 1: tokens survive logout, disabling and password reset (JWT is stateless and never checked).
  it('F1a: a token stops working after logout', async () => {
    const u = await makeUser(admin, 'invigilator');
    const t = await login(u.email);
    await request(app).post('/api/auth/logout').set(auth(t));
    expect((await request(app).get('/api/auth/me').set(auth(t))).status).toBe(401);
  });

  it('F1b: a disabled account loses access on its existing token', async () => {
    const u = await makeUser(admin, 'invigilator');
    const t = await login(u.email);
    await request(app).patch(`/api/admin/users/${u.id}`).set(auth(admin)).send({ isActive: false });
    expect((await request(app).get('/api/auth/me').set(auth(t))).status).toBe(401);
  });

  it('F1c: a password reset invalidates sessions opened before it', async () => {
    const u = await makeUser(admin, 'invigilator');
    const t = await login(u.email);
    const token = crypto.randomBytes(32).toString('hex');
    await query(`INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1,$2, now() + interval '30 minutes')`, [u.id, sha(token)]);
    const reset = await request(app).post('/api/auth/reset-password').send({ token, password: 'BrandNewPass123' });
    expect(reset.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(t))).status).toBe(401);
  });

  // Finding 2: a lecturer can read and write to complaints from students they do not teach (IDOR).
  it('F2a: a lecturer who does not teach the student cannot read the complaint', async () => {
    await request(app).post('/api/complaints').set(auth(studentToken)).send({
      category: 'other', subject: 'Regression probe', description: 'Regression probe complaint text for scoping.',
    });
    const mine = await request(app).get('/api/complaints/me').set(auth(studentToken));
    const cid = mine.body[0].id;
    const outsider = await makeUser(admin, 'lecturer', { staffNo: `STF/${rnd()}` });
    const outsiderToken = await login(outsider.email);
    expect((await request(app).get(`/api/complaints/${cid}`).set(auth(outsiderToken))).status).toBe(403);
  });

  it('F2b: a lecturer who does not teach the student cannot post a complaint update', async () => {
    const mine = await request(app).get('/api/complaints/me').set(auth(studentToken));
    const cid = mine.body[0].id;
    const outsider = await makeUser(admin, 'lecturer', { staffNo: `STF/${rnd()}` });
    const outsiderToken = await login(outsider.email);
    const r = await request(app).post(`/api/complaints/${cid}/updates`).set(auth(outsiderToken))
      .send({ message: 'Unauthorised update attempt', status: 'closed' });
    expect(r.status).toBe(403);
  });

  // Finding 3: invigilators receive grades and attendance for every student in the course.
  it('F3: an invigilator sees the roster without grades or attendance', async () => {
    const inv = await makeUser(admin, 'invigilator');
    const invToken = await login(inv.email);
    const r = await request(app).get(`/api/courses/${courseId}/students`).set(auth(invToken));
    expect(r.status).toBe(200);
    expect(r.body.length).toBeGreaterThan(0);
    expect(r.body[0]).not.toHaveProperty('grades');
    expect(r.body[0]).not.toHaveProperty('attendancePct');
  });

  // Finding 4: malformed or out-of-range input reaches PostgreSQL and comes back as HTTP 500.
  it('F4a: a non-numeric id returns 400, not 500', async () => {
    expect((await request(app).get('/api/submissions/abc/download').set(auth(studentToken))).status).toBe(400);
  });

  it('F4b: a negative audit page size returns 200 or 400, not 500', async () => {
    const s = (await request(app).get('/api/admin/audit?limit=-1').set(auth(admin))).status;
    expect([200, 400]).toContain(s);
  });

  it('F4c: a score that overflows NUMERIC(5,2) returns 400, not 500', async () => {
    const r = await request(app).post('/api/grades').set(auth(lecturer))
      .send({ courseId, studentId, component: 'quiz', score: 1000, maxScore: 1000 });
    expect(r.status).toBe(400);
  });

  // Finding 5: uploads are accepted based on the file name alone.
  it('F5: a file named .pdf whose content is HTML is rejected', async () => {
    const list = await request(app).get('/api/assignments/me').set(auth(studentToken));
    const r = await request(app).post(`/api/assignments/${list.body[0].id}/submissions`).set(auth(studentToken))
      .attach('file', Buffer.from('<html><script>alert(1)</script></html>'), 'disguised.pdf');
    expect(r.status).toBe(400);
  });

  // Finding 6: the database does not enforce the rules the application claims to enforce.
  it('F6a: the database refuses a second live appeal for the same grade', async () => {
    const failed = await txShouldFail([
      [`INSERT INTO appeals (grade_id, student_id, reason, status) SELECT id, student_id, 'regression probe reason', 'submitted' FROM grades ORDER BY id LIMIT 1`],
      [`INSERT INTO appeals (grade_id, student_id, reason, status) SELECT id, student_id, 'regression probe reason', 'submitted' FROM grades ORDER BY id LIMIT 1`],
    ]);
    expect(failed).toBe(true);
  });

  it('F6b: audit_logs rows cannot be updated', async () => {
    const failed = await txShouldFail([[`UPDATE audit_logs SET ip = ip WHERE id = (SELECT max(id) FROM audit_logs)`]]);
    expect(failed).toBe(true);
  });

  it('F6c: a course cannot be assigned to a user who is not a lecturer', async () => {
    const failed = await txShouldFail([[
      `INSERT INTO courses (code, title, credit_units, department_id, lecturer_id, semester)
       VALUES ('ZZZ999', 'Probe', 1, 1, (SELECT user_id FROM students LIMIT 1), 'probe')`,
    ]]);
    expect(failed).toBe(true);
  });
});
