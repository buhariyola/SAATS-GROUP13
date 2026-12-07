import { Router } from 'express';
import { z } from 'zod';
import { query, withTx } from '../db';
import { audit, hashPassword, me, requireAuth } from '../auth';
import { validate } from '../validate';

export const adminRouter = Router();
adminRouter.use(requireAuth(['admin']));

adminRouter.get('/stats', async (_req, res) => {
  const [users, complaints, appeals] = await Promise.all([
    query('SELECT role, COUNT(*)::int AS n FROM users GROUP BY role'),
    query('SELECT status, COUNT(*)::int AS n FROM complaints GROUP BY status'),
    query('SELECT status, COUNT(*)::int AS n FROM appeals GROUP BY status'),
  ]);
  res.json({ users: users.rows, complaints: complaints.rows, appeals: appeals.rows });
});

adminRouter.get('/users', async (_req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.role, u.is_active, d.name AS department, s.matric_no, s.level, l.staff_no, u.created_at
     FROM users u
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN students s ON s.user_id = u.id
     LEFT JOIN lecturers l ON l.user_id = u.id
     ORDER BY u.created_at DESC`,
  );
  res.json(rows);
});

const createUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email().max(120),
    password: z.string().min(8).max(72),
    role: z.enum(['student', 'lecturer', 'invigilator', 'admin']),
    departmentId: z.number().int().positive(),
    staffNo: z.string().trim().min(3).max(30).optional(),
    matricNo: z.string().trim().toUpperCase().regex(/^[A-Z0-9/]{5,20}$/).optional(),
    level: z.number().int().min(100).max(700).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.role === 'lecturer' && !d.staffNo) ctx.addIssue({ code: 'custom', path: ['staffNo'], message: 'staffNo is required for lecturers' });
    if (d.role === 'student' && (!d.matricNo || !d.level)) ctx.addIssue({ code: 'custom', path: ['matricNo'], message: 'matricNo and level are required for students' });
  });

adminRouter.post('/users', validate(createUserSchema), async (req, res) => {
  const b = req.body;
  const pwd = await hashPassword(b.password);
  const user = await withTx(async (c) => {
    const u = await c.query(
      'INSERT INTO users (full_name, email, password_hash, role, department_id) VALUES ($1,$2,$3,$4,$5) RETURNING id, full_name, email, role',
      [b.fullName, b.email, pwd, b.role, b.departmentId],
    );
    const id = u.rows[0].id;
    if (b.role === 'lecturer') await c.query('INSERT INTO lecturers (user_id, staff_no) VALUES ($1,$2)', [id, b.staffNo]);
    if (b.role === 'student') await c.query('INSERT INTO students (user_id, matric_no, level) VALUES ($1,$2,$3)', [id, b.matricNo, b.level]);
    return u.rows[0];
  });
  await audit(me(req).id, 'user_created', 'user', user.id, { role: b.role }, req.ip);
  res.status(201).json(user);
});

adminRouter.patch('/users/:id', validate(z.object({ isActive: z.boolean() })), async (req, res) => {
  const id = Number(req.params.id);
  if (id === me(req).id) return res.status(400).json({ error: 'You cannot disable your own account' });
  const { rows } = await query('UPDATE users SET is_active = $1 WHERE id = $2 RETURNING id, full_name, is_active', [req.body.isActive, id]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await audit(me(req).id, 'user_status_changed', 'user', id, { isActive: req.body.isActive }, req.ip);
  res.json(rows[0]);
});

adminRouter.get('/courses', async (_req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.code, c.title, c.credit_units, c.semester, u.full_name AS lecturer,
            (SELECT COUNT(*)::int FROM course_enrollments e WHERE e.course_id = c.id) AS students
     FROM courses c LEFT JOIN users u ON u.id = c.lecturer_id ORDER BY c.code`,
  );
  res.json(rows);
});

const courseSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(12),
  title: z.string().trim().min(3).max(150),
  creditUnits: z.number().int().min(1).max(6),
  semester: z.string().trim().min(3).max(60),
  lecturerId: z.number().int().positive().optional(),
});

adminRouter.post('/courses', validate(courseSchema), async (req, res) => {
  const b = req.body;
  if (b.lecturerId) {
    const lec = await query('SELECT 1 FROM lecturers WHERE user_id = $1', [b.lecturerId]);
    if (!lec.rows.length) return res.status(400).json({ error: 'lecturerId does not belong to a lecturer' });
  }
  const dept = await query('SELECT department_id FROM users WHERE id = $1', [me(req).id]);
  const { rows } = await query(
    `INSERT INTO courses (code, title, credit_units, department_id, lecturer_id, semester)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [b.code, b.title, b.creditUnits, dept.rows[0]?.department_id ?? null, b.lecturerId ?? null, b.semester],
  );
  await audit(me(req).id, 'course_created', 'course', rows[0].id, { code: b.code }, req.ip);
  res.status(201).json(rows[0]);
});

adminRouter.get('/complaints', async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : null;
  const { rows } = await query(
    `SELECT c.*, u.full_name, s.matric_no
     FROM complaints c
     JOIN students s ON s.user_id = c.student_id
     JOIN users u ON u.id = c.student_id
     WHERE ($1::text IS NULL OR c.status = $1)
     ORDER BY c.created_at DESC`,
    [status],
  );
  res.json(rows);
});

adminRouter.get('/audit', async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  const { rows } = await query(
    `SELECT al.id, al.action, al.entity, al.entity_id, al.detail, al.ip, al.created_at, u.full_name AS actor
     FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id
     ORDER BY al.created_at DESC LIMIT $1`,
    [limit],
  );
  res.json(rows);
});
