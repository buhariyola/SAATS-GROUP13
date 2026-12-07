import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { query, withTx } from '../db';
import { audit, checkPassword, DUMMY_HASH, hashPassword, me, requireAuth, signToken } from '../auth';
import { validate } from '../validate';
import { sendMail } from '../notify';

export const authRouter = Router();
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(8).max(72),
  matricNo: z.string().trim().toUpperCase().regex(/^[A-Z0-9/]{5,20}$/),
  level: z.number().int().min(100).max(700),
  departmentId: z.number().int().positive(),
});

authRouter.post('/register', validate(registerSchema), async (req, res) => {
  const b = req.body;
  const pwd = await hashPassword(b.password);
  const user = await withTx(async (c) => {
    const u = await c.query(
      `INSERT INTO users (full_name, email, password_hash, role, department_id)
       VALUES ($1,$2,$3,'student',$4) RETURNING id, full_name, email, role`,
      [b.fullName, b.email, pwd, b.departmentId],
    );
    await c.query('INSERT INTO students (user_id, matric_no, level) VALUES ($1,$2,$3)', [u.rows[0].id, b.matricNo, b.level]);
    return u.rows[0];
  });
  await audit(user.id, 'register', 'user', user.id, { matricNo: b.matricNo }, req.ip);
  res.status(201).json({ user, token: signToken({ id: user.id, tokenVersion: 0 }) });
});

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) });

authRouter.post('/login', validate(loginSchema), async (req, res) => {
  const { rows } = await query(
    'SELECT id, full_name, role, password_hash, is_active, token_version FROM users WHERE email = $1',
    [req.body.email],
  );
  const u = rows[0];
  // A bcrypt comparison always runs, so unknown emails and wrong passwords take the same time.
  const passwordOk = await checkPassword(req.body.password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !passwordOk) {
    await audit(null, 'login_failed', 'user', null, { email: req.body.email }, req.ip);
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (!u.is_active) return res.status(403).json({ error: 'This account has been disabled' });
  await audit(u.id, 'login', 'user', u.id, {}, req.ip);
  res.json({
    token: signToken({ id: u.id, tokenVersion: u.token_version }),
    user: { id: u.id, fullName: u.full_name, role: u.role },
  });
});

authRouter.get('/me', requireAuth(), async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.role, d.name AS department, s.matric_no, s.level, l.staff_no
     FROM users u
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN students s ON s.user_id = u.id
     LEFT JOIN lecturers l ON l.user_id = u.id
     WHERE u.id = $1`,
    [me(req).id],
  );
  res.json(rows[0]);
});

authRouter.post('/logout', requireAuth(), async (req, res) => {
  const u = me(req);
  // Bumping the version invalidates every token this account has been issued.
  await query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [u.id]);
  await audit(u.id, 'logout', 'user', u.id, {}, req.ip);
  res.status(204).end();
});

authRouter.post('/forgot-password', validate(z.object({ email: z.string().trim().toLowerCase().email() })), async (req, res) => {
  const { rows } = await query('SELECT id FROM users WHERE email = $1', [req.body.email]);
  if (rows[0]) {
    const token = crypto.randomBytes(32).toString('hex');
    await query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '30 minutes')`,
      [rows[0].id, sha(token)],
    );
    const link = `${process.env.APP_URL ?? 'http://localhost:5173'}/reset-password?token=${token}`;
    // Sent in the background so response time does not reveal whether the address is registered.
    sendMail(req.body.email, 'SAATS password reset', `Reset your password within 30 minutes: ${link}`)
      .catch((err) => console.error('Reset email failed:', err.message));
  }
  // Same response whether or not the email exists, to prevent account enumeration.
  res.json({ message: 'If that email exists, a reset link has been sent.' });
});

authRouter.post(
  '/reset-password',
  validate(z.object({ token: z.string().length(64), password: z.string().min(8).max(72) })),
  async (req, res) => {
    const { rows } = await query(
      'SELECT id, user_id FROM password_resets WHERE token_hash = $1 AND used = false AND expires_at > now()',
      [sha(req.body.token)],
    );
    if (!rows[0]) return res.status(400).json({ error: 'Reset link is invalid or expired' });
    await withTx(async (c) => {
      await c.query(
        'UPDATE users SET password_hash = $1, token_version = token_version + 1 WHERE id = $2',
        [await hashPassword(req.body.password), rows[0].user_id],
      );
      await c.query('UPDATE password_resets SET used = true WHERE id = $1', [rows[0].id]);
    });
    await audit(rows[0].user_id, 'password_reset', 'user', rows[0].user_id, {}, req.ip);
    res.json({ message: 'Password updated' });
  },
);
