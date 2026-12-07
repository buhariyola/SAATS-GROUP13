import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/index';
import { query } from '../src/db';

const PASSWORD = 'Password123!';
const HAS_DB = !!process.env.DATABASE_URL;

async function login(email: string, password = PASSWORD): Promise<string> {
  const r = await request(app).post('/api/auth/login').send({ email, password });
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${r.status}`);
  return r.body.token;
}
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

describe.skipIf(!HAS_DB)('integration (seeded database)', () => {
  let student: string;
  let otherStudent: string;
  let lecturer: string;
  let invigilator: string;
  let admin: string;
  let studentId: number;
  let courseId: number;

  beforeAll(async () => {
    student = await login('buhari@saats.test');
    otherStudent = await login('charles@saats.test');
    lecturer = await login('lecturer@saats.test');
    invigilator = await login('invigilator@saats.test');
    admin = await login('admin@saats.test');
    studentId = (await request(app).get('/api/auth/me').set(auth(student))).body.id;
    const courses = await request(app).get('/api/courses').set(auth(lecturer));
    courseId = courses.body.find((c: any) => c.code === 'CSC301').id;
  });

  describe('security', () => {
    it('rejects an SQL injection payload in the login email', async () => {
      const r = await request(app).post('/api/auth/login').send({ email: "' OR '1'='1", password: 'x' });
      expect(r.status).toBe(400);
    });

    it('rejects an SQL injection payload in the password field', async () => {
      const r = await request(app).post('/api/auth/login').send({ email: 'buhari@saats.test', password: "x' OR '1'='1" });
      expect(r.status).toBe(401);
    });

    it('stops a student from calling admin endpoints', async () => {
      const r = await request(app).get('/api/admin/stats').set(auth(student));
      expect(r.status).toBe(403);
    });

    it('stops a lecturer from calling the analytics overview', async () => {
      const r = await request(app).get('/api/analytics/overview').set(auth(lecturer));
      expect(r.status).toBe(403);
    });

  });

  describe('grades', () => {
    it('lets a lecturer record a score and writes an audit entry', async () => {
      const r = await request(app)
        .post('/api/grades')
        .set(auth(lecturer))
        .send({ courseId, studentId, component: 'quiz', score: 9, maxScore: 10 });
      expect(r.status).toBe(201);
      const audit = await request(app).get('/api/admin/audit?limit=200').set(auth(admin));
      const hit = audit.body.find((row: any) => row.entity === 'grade' && row.detail?.studentId === studentId);
      expect(hit).toBeTruthy();
    });

    it('rejects a score above the maximum', async () => {
      const r = await request(app)
        .post('/api/grades')
        .set(auth(lecturer))
        .send({ courseId, studentId, component: 'quiz', score: 11, maxScore: 10 });
      expect(r.status).toBe(400);
    });

    it('stops a lecturer from grading a course they do not teach', async () => {
      const email = `lec-${crypto.randomBytes(3).toString('hex')}@saats.test`;
      const created = await request(app).post('/api/admin/users').set(auth(admin)).send({
        fullName: 'Other Lecturer', email, password: PASSWORD, role: 'lecturer',
        departmentId: 1, staffNo: `STF/${crypto.randomBytes(2).toString('hex')}`,
      });
      expect(created.status).toBe(201);
      const otherLec = await login(email);
      const courses = await request(app).get('/api/courses').set(auth(lecturer));
      const otherCourse = courses.body.find((c: any) => c.code !== 'CSC301') ?? courses.body[0];
      const r = await request(app)
        .post('/api/grades')
        .set(auth(otherLec))
        .send({ courseId: otherCourse.id, studentId, component: 'quiz', score: 5, maxScore: 10 });
      expect(r.status).toBe(403);
    });

    it('returns a weighted total and letter grade to the student', async () => {
      const r = await request(app).get('/api/grades/me').set(auth(student));
      expect(r.status).toBe(200);
      expect(r.body[0]).toHaveProperty('letter');
      expect(typeof r.body[0].total).toBe('number');
    });
  });

  describe('QR attendance', () => {
    it('records a student check-in once and reports duplicates', async () => {
      // Reset today's QR record for this student so the test is repeatable.
      await query(
        "DELETE FROM attendance WHERE course_id = $1 AND student_id = $2 AND session_date = CURRENT_DATE AND method = 'qr'",
        [courseId, studentId],
      );
      const s = await request(app)
        .post('/api/attendance/sessions')
        .set(auth(lecturer))
        .send({ courseId, durationMinutes: 5 });
      expect(s.status).toBe(201);

      const first = await request(app).post('/api/attendance/check-in').set(auth(student)).send({ token: s.body.token });
      expect(first.status).toBe(201);
      expect(first.body.alreadyRecorded).toBe(false);

      const second = await request(app).post('/api/attendance/check-in').set(auth(student)).send({ token: s.body.token });
      expect(second.status).toBe(200);
      expect(second.body.alreadyRecorded).toBe(true);
    });

    it('rejects an unknown QR token', async () => {
      const r = await request(app)
        .post('/api/attendance/check-in')
        .set(auth(otherStudent))
        .send({ token: crypto.randomBytes(16).toString('hex') });
      expect(r.status).toBe(400);
    });

    it('rejects an expired QR token', async () => {
      const s = await request(app).post('/api/attendance/sessions').set(auth(lecturer)).send({ courseId, durationMinutes: 5 });
      await query("UPDATE attendance_sessions SET expires_at = now() - interval '1 minute' WHERE token = $1", [s.body.token]);
      const r = await request(app).post('/api/attendance/check-in').set(auth(otherStudent)).send({ token: s.body.token });
      expect(r.status).toBe(400);
    });
  });

  describe('exams', () => {
    it('lets an invigilator check a student in and exports the roster as CSV', async () => {
      const charlesId = (await request(app).get('/api/auth/me').set(auth(otherStudent))).body.id;
      const r = await request(app)
        .post('/api/exam-attendance')
        .set(auth(invigilator))
        .send({ courseId, studentId: charlesId });
      expect([201, 409]).toContain(r.status);
      const csv = await request(app).get(`/api/exam-attendance/export?courseId=${courseId}`).set(auth(invigilator));
      expect(csv.status).toBe(200);
      expect(csv.headers['content-type']).toContain('text/csv');
      expect(csv.text).toContain('Matric No');
    });
  });

  describe('assignments and submissions', () => {
    it('accepts an upload, returns a receipt, and restricts download to the owner', async () => {
      const list = await request(app).get('/api/assignments/me').set(auth(student));
      const assignment = list.body[0];
      expect(assignment).toBeTruthy();
      const up = await request(app)
        .post(`/api/assignments/${assignment.id}/submissions`)
        .set(auth(student))
        .attach('file', Buffer.from('%PDF-1.4 test document'), 'report.pdf');
      expect(up.status).toBe(201);
      expect(up.body.receipt_code).toMatch(/^SAATS-[A-F0-9]{8}$/);

      const mine = await request(app).get('/api/submissions/me').set(auth(student));
      const subId = mine.body[0].id;
      const ok = await request(app).get(`/api/submissions/${subId}/download`).set(auth(student));
      expect(ok.status).toBe(200);
      const denied = await request(app).get(`/api/submissions/${subId}/download`).set(auth(otherStudent));
      expect(denied.status).toBe(403);
    });

    it('rejects a disallowed file type', async () => {
      const list = await request(app).get('/api/assignments/me').set(auth(student));
      const r = await request(app)
        .post(`/api/assignments/${list.body[0].id}/submissions`)
        .set(auth(student))
        .attach('file', Buffer.from('MZ'), 'malware.exe');
      expect(r.status).toBe(400);
    });
  });

  describe('appeals', () => {
    it('runs the full lifecycle: file, duplicate guard, lecturer response, escalate, resolve', async () => {
      const grades = await request(app).get('/api/grades/me').set(auth(student));
      const gradeId = grades.body[0].components[0].gradeId;

      const filed = await request(app)
        .post('/api/appeals')
        .set(auth(student))
        .field('gradeId', String(gradeId))
        .field('reason', 'I believe my script was marked against the wrong total.');
      if (filed.status === 409) {
        // A previous run left an active appeal. Continue with it.
      } else {
        expect(filed.status).toBe(201);
      }

      const dup = await request(app)
        .post('/api/appeals')
        .set(auth(student))
        .field('gradeId', String(gradeId))
        .field('reason', 'Filing the same appeal again should be blocked.');
      expect(dup.status).toBe(409);

      const mine = await request(app).get('/api/appeals/me').set(auth(student));
      const appeal = mine.body.find((a: any) => ['submitted', 'under_review', 'rejected', 'escalated'].includes(a.status));
      expect(appeal).toBeTruthy();

      const review = await request(app)
        .patch(`/api/appeals/${appeal.id}`)
        .set(auth(lecturer))
        .send({ status: 'rejected', response: 'Reviewed. Score stands.' });
      expect(review.status).toBe(200);

      const esc = await request(app).post(`/api/appeals/${appeal.id}/escalate`).set(auth(student));
      expect(esc.status).toBe(200);
      expect(esc.body.status).toBe('escalated');

      const resolved = await request(app)
        .patch(`/api/appeals/${appeal.id}`)
        .set(auth(admin))
        .send({ status: 'resolved', response: 'Escalation reviewed by department.' });
      expect(resolved.status).toBe(200);
    });
  });

  describe('complaints', () => {
    it('lets a student file a complaint that staff can see and respond to', async () => {
      const c = await request(app).post('/api/complaints').set(auth(student)).send({
        category: 'missing_marks',
        subject: 'Quiz score missing',
        description: 'My quiz score from week 4 does not appear in my grade breakdown.',
      });
      expect(c.status).toBe(201);

      const staff = await request(app).get('/api/complaints').set(auth(lecturer));
      expect(staff.body.some((x: any) => x.id === c.body.id)).toBe(true);

      const upd = await request(app)
        .post(`/api/complaints/${c.body.id}/updates`)
        .set(auth(lecturer))
        .send({ message: 'Thanks, I have checked the record and corrected it.', status: 'in_progress' });
      expect(upd.status).toBe(201);

      const view = await request(app).get(`/api/complaints/${c.body.id}`).set(auth(student));
      expect(view.body.status).toBe('in_progress');
      expect(view.body.updates.length).toBeGreaterThan(0);
    });
  });

  describe('analytics and reports', () => {
    it('gives the lecturer course analytics with a six-band grade distribution', async () => {
      const r = await request(app).get(`/api/analytics/course/${courseId}`).set(auth(lecturer));
      expect(r.status).toBe(200);
      expect(r.body.gradeDistribution).toHaveLength(6);
    });

    it('gives the admin an overview', async () => {
      const r = await request(app).get('/api/analytics/overview').set(auth(admin));
      expect(r.status).toBe(200);
      expect(Array.isArray(r.body.submissionsByDay)).toBe(true);
    });

    it('produces a transcript CSV for the student', async () => {
      const r = await request(app).get('/api/reports/transcript/me.csv').set(auth(student));
      expect(r.status).toBe(200);
      expect(r.text.startsWith('Course Code')).toBe(true);
    });
  });

  describe('administration', () => {
    it('reports unknown matric numbers when enrolling students', async () => {
      const r = await request(app)
        .post(`/api/courses/${courseId}/enrollments`)
        .set(auth(lecturer))
        .send({ matricNos: ['UG22CSC1043', 'NOPE/999'] });
      expect(r.status).toBe(201);
      expect(r.body.notFound).toContain('NOPE/999');
    });

    it('blocks a disabled account from logging in', async () => {
      const email = `off-${crypto.randomBytes(3).toString('hex')}@saats.test`;
      const created = await request(app).post('/api/admin/users').set(auth(admin)).send({
        fullName: 'Disabled Tester', email, password: PASSWORD, role: 'invigilator', departmentId: 1,
      });
      expect(created.status).toBe(201);
      const off = await request(app).patch(`/api/admin/users/${created.body.id}`).set(auth(admin)).send({ isActive: false });
      expect(off.status).toBe(200);
      const r = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
      expect(r.status).toBe(403);
    });

    it('lets the admin create a course', async () => {
      const r = await request(app).post('/api/admin/courses').set(auth(admin)).send({
        code: `TST${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        title: 'Testing Fundamentals', creditUnits: 2, semester: '2026/2027 First Semester',
      });
      expect(r.status).toBe(201);
    });
  });
});
