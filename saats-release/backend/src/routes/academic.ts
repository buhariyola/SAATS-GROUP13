import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { query, withTx } from '../db';
import { audit, me, requireAuth, type AuthUser } from '../auth';
import { validate } from '../validate';
import { notify } from '../notify';

export const academicRouter = Router();

export const WEIGHTS: Record<string, number> = { quiz: 10, assignment: 10, test: 20, exam: 60 };
const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.resolve('uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Files get random UUID names so user-supplied names never touch the filesystem path.
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /\.(pdf|docx|pptx|zip|png|jpe?g)$/i.test(file.originalname)),
});

const round1 = (n: number) => Math.round(n * 10) / 10;

export function letterFor(total: number) {
  if (total >= 70) return { letter: 'A', points: 5 };
  if (total >= 60) return { letter: 'B', points: 4 };
  if (total >= 50) return { letter: 'C', points: 3 };
  if (total >= 45) return { letter: 'D', points: 2 };
  if (total >= 40) return { letter: 'E', points: 1 };
  return { letter: 'F', points: 0 };
}

export async function ownsCourse(u: AuthUser, courseId: number) {
  if (u.role === 'admin') return true;
  const { rows } = await query('SELECT 1 FROM courses WHERE id = $1 AND lecturer_id = $2', [courseId, u.id]);
  return rows.length > 0;
}

export async function isEnrolled(studentId: number, courseId: number) {
  const { rows } = await query('SELECT 1 FROM course_enrollments WHERE student_id = $1 AND course_id = $2', [studentId, courseId]);
  return rows.length > 0;
}

export async function studentCourses(studentId: number) {
  const { rows } = await query(
    `SELECT c.id AS course_id, c.code, c.title, c.credit_units, g.id AS grade_id, g.component, g.score, g.max_score
     FROM course_enrollments e
     JOIN courses c ON c.id = e.course_id
     LEFT JOIN grades g ON g.course_id = c.id AND g.student_id = e.student_id
     WHERE e.student_id = $1
     ORDER BY c.code`,
    [studentId],
  );
  const map = new Map<number, any>();
  for (const r of rows) {
    if (!map.has(r.course_id)) {
      map.set(r.course_id, { courseId: r.course_id, code: r.code, title: r.title, creditUnits: r.credit_units, components: [], total: 0, letter: 'F', points: 0 });
    }
    if (r.component) {
      map.get(r.course_id).components.push({
        gradeId: r.grade_id,
        component: r.component,
        score: Number(r.score),
        maxScore: Number(r.max_score),
        weight: WEIGHTS[r.component],
      });
    }
  }
  for (const c of map.values()) {
    // Weighted total over the components recorded so far.
    c.total = round1(c.components.reduce((s: number, x: any) => s + (x.score / x.maxScore) * x.weight, 0));
    Object.assign(c, letterFor(c.total));
  }
  return [...map.values()];
}

/** True when the lecturer teaches at least one course the student is enrolled in. */
export async function lecturerTeachesStudent(lecturerId: number, studentId: number) {
  const { rows } = await query(
    `SELECT 1 FROM course_enrollments e JOIN courses c ON c.id = e.course_id
     WHERE e.student_id = $1 AND c.lecturer_id = $2 LIMIT 1`,
    [studentId, lecturerId],
  );
  return rows.length > 0;
}

const SIGNATURES: Record<string, number[][]> = {
  '.pdf': [[0x25, 0x50, 0x44, 0x46]],
  '.png': [[0x89, 0x50, 0x4e, 0x47]],
  '.jpg': [[0xff, 0xd8, 0xff]],
  '.jpeg': [[0xff, 0xd8, 0xff]],
  '.zip': [[0x50, 0x4b, 0x03, 0x04]],
  '.docx': [[0x50, 0x4b, 0x03, 0x04]],
  '.pptx': [[0x50, 0x4b, 0x03, 0x04]],
};

/** Checks the file's leading bytes against its claimed type. The extension alone is not trusted. */
export async function hasValidSignature(filePath: string, originalName: string): Promise<boolean> {
  const sigs = SIGNATURES[path.extname(originalName).toLowerCase()];
  if (!sigs) return false;
  const fh = await fs.promises.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(8);
    await fh.read(buf, 0, 8, 0);
    return sigs.some((sig) => sig.every((byte, i) => buf[i] === byte));
  } finally {
    await fh.close();
  }
}

// ---------- Dashboard ----------
academicRouter.get('/dashboard/student', requireAuth(['student']), async (req, res) => {
  const id = me(req).id;
  const courses = await studentCourses(id);
  const units = courses.reduce((s, c) => s + c.creditUnits, 0);
  const gpa = units ? Math.round((courses.reduce((s, c) => s + c.points * c.creditUnits, 0) / units) * 100) / 100 : null;
  const [att, appeals, complaints, upcoming, notes] = await Promise.all([
    query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status IN (\'present\',\'late\'))::int AS attended FROM attendance WHERE student_id = $1', [id]),
    query('SELECT status, COUNT(*)::int AS n FROM appeals WHERE student_id = $1 GROUP BY status', [id]),
    query('SELECT status, COUNT(*)::int AS n FROM complaints WHERE student_id = $1 GROUP BY status', [id]),
    query(
      `SELECT a.id, a.title, a.due_at, c.code FROM assignments a
       JOIN course_enrollments e ON e.course_id = a.course_id
       JOIN courses c ON c.id = a.course_id
       WHERE e.student_id = $1 AND a.due_at > now() ORDER BY a.due_at LIMIT 5`,
      [id],
    ),
    query('SELECT id, message, read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5', [id]),
  ]);
  const a = att.rows[0];
  res.json({
    gpa,
    courses,
    attendancePct: a.total ? round1((a.attended / a.total) * 100) : null,
    appeals: appeals.rows,
    complaints: complaints.rows,
    upcomingAssignments: upcoming.rows,
    notifications: notes.rows,
  });
});

// ---------- Courses ----------
academicRouter.get('/courses', requireAuth(), async (req, res) => {
  const u = me(req);
  let sql = 'SELECT id, code, title, credit_units, semester FROM courses ORDER BY code';
  let params: unknown[] = [];
  if (u.role === 'student') {
    sql = `SELECT c.id, c.code, c.title, c.credit_units, c.semester FROM courses c
           JOIN course_enrollments e ON e.course_id = c.id WHERE e.student_id = $1 ORDER BY c.code`;
    params = [u.id];
  } else if (u.role === 'lecturer') {
    sql = 'SELECT id, code, title, credit_units, semester FROM courses WHERE lecturer_id = $1 ORDER BY code';
    params = [u.id];
  }
  res.json((await query(sql, params)).rows);
});

// ---------- Grades ----------
academicRouter.get('/grades/me', requireAuth(['student']), async (req, res) => {
  res.json(await studentCourses(me(req).id));
});

const gradeSchema = z
  .object({
    courseId: z.number().int().positive(),
    studentId: z.number().int().positive(),
    component: z.enum(['quiz', 'assignment', 'test', 'exam']),
    score: z.number().min(0).max(999.99),
    maxScore: z.number().positive().max(999.99),
  })
  .refine((d) => d.score <= d.maxScore, { message: 'Score cannot exceed max score' });

academicRouter.post('/grades', requireAuth(['lecturer', 'admin']), validate(gradeSchema), async (req, res) => {
  const u = me(req);
  const b = req.body;
  if (!(await ownsCourse(u, b.courseId))) return res.status(403).json({ error: 'Not your course' });
  if (!(await isEnrolled(b.studentId, b.courseId))) return res.status(400).json({ error: 'Student is not enrolled in this course' });

  const before = await query(
    'SELECT score, max_score FROM grades WHERE course_id = $1 AND student_id = $2 AND component = $3',
    [b.courseId, b.studentId, b.component],
  );
  const { rows } = await query(
    `INSERT INTO grades (course_id, student_id, component, score, max_score, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (course_id, student_id, component)
     DO UPDATE SET score = EXCLUDED.score, max_score = EXCLUDED.max_score, updated_by = EXCLUDED.updated_by, updated_at = now()
     RETURNING *`,
    [b.courseId, b.studentId, b.component, b.score, b.maxScore, u.id],
  );
  await audit(
    u.id,
    before.rows[0] ? 'grade_changed' : 'grade_created',
    'grade',
    rows[0].id,
    { before: before.rows[0] ?? null, after: { score: b.score, maxScore: b.maxScore }, studentId: b.studentId, courseId: b.courseId },
    req.ip,
  );
  const s = await query('SELECT email FROM users WHERE id = $1', [b.studentId]);
  await notify(b.studentId, `A ${b.component} score was recorded for one of your courses.`, s.rows[0]?.email);
  res.status(201).json(rows[0]);
});

// ---------- Attendance ----------
const attendanceSchema = z.object({
  courseId: z.number().int().positive(),
  studentId: z.number().int().positive(),
  sessionDate: z.string().date(),
  status: z.enum(['present', 'absent', 'late']),
});

academicRouter.post('/attendance', requireAuth(['lecturer', 'admin']), validate(attendanceSchema), async (req, res) => {
  const u = me(req);
  const b = req.body;
  if (!(await ownsCourse(u, b.courseId))) return res.status(403).json({ error: 'Not your course' });
  const before = await query(
    'SELECT status FROM attendance WHERE course_id = $1 AND student_id = $2 AND session_date = $3',
    [b.courseId, b.studentId, b.sessionDate],
  );
  const { rows } = await query(
    `INSERT INTO attendance (course_id, student_id, session_date, status, method, recorded_by)
     VALUES ($1,$2,$3,$4,'manual',$5)
     ON CONFLICT (course_id, student_id, session_date)
     DO UPDATE SET status = EXCLUDED.status, method = 'manual', recorded_by = EXCLUDED.recorded_by
     RETURNING *`,
    [b.courseId, b.studentId, b.sessionDate, b.status, u.id],
  );
  await audit(u.id, 'attendance_changed', 'attendance', rows[0].id, { before: before.rows[0]?.status ?? null, after: b.status }, req.ip);
  res.status(201).json(rows[0]);
});

academicRouter.get('/attendance/me', requireAuth(['student']), async (req, res) => {
  const { rows } = await query(
    `SELECT c.id AS course_id, c.code, c.title,
            COUNT(a.id)::int AS total,
            COUNT(a.id) FILTER (WHERE a.status IN ('present','late'))::int AS attended
     FROM course_enrollments e
     JOIN courses c ON c.id = e.course_id
     LEFT JOIN attendance a ON a.course_id = c.id AND a.student_id = e.student_id
     WHERE e.student_id = $1
     GROUP BY c.id, c.code, c.title
     ORDER BY c.code`,
    [me(req).id],
  );
  res.json(rows.map((r) => ({ ...r, percentage: r.total ? round1((r.attended / r.total) * 100) : null })));
});

// ---------- Exam attendance ----------
academicRouter.post(
  '/exam-attendance',
  requireAuth(['invigilator', 'admin']),
  validate(z.object({ courseId: z.number().int().positive(), studentId: z.number().int().positive() })),
  async (req, res) => {
    const u = me(req);
    const { courseId, studentId } = req.body;
    if (!(await isEnrolled(studentId, courseId))) return res.status(400).json({ error: 'Student is not enrolled in this course' });
    const { rows } = await query(
      `INSERT INTO exam_attendance (course_id, student_id, verified_by) VALUES ($1,$2,$3)
       ON CONFLICT (course_id, student_id) DO NOTHING RETURNING *`,
      [courseId, studentId, u.id],
    );
    if (!rows[0]) return res.status(409).json({ error: 'Already checked in for this exam' });
    await audit(u.id, 'exam_checkin', 'exam_attendance', rows[0].id, { courseId, studentId }, req.ip);
    res.status(201).json(rows[0]);
  },
);

academicRouter.get('/exam-attendance/export', requireAuth(['invigilator', 'admin', 'lecturer']), async (req, res) => {
  const u = me(req);
  const courseId = Number(req.query.courseId);
  if (!Number.isInteger(courseId)) return res.status(400).json({ error: 'courseId is required' });
  if (u.role === 'lecturer' && !(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
  const { rows } = await query(
    `SELECT s.matric_no, us.full_name, ea.checked_in_at
     FROM exam_attendance ea
     JOIN students s ON s.user_id = ea.student_id
     JOIN users us ON us.id = ea.student_id
     WHERE ea.course_id = $1 ORDER BY s.matric_no`,
    [courseId],
  );
  const csv = [
    'Matric No,Full Name,Checked In At',
    ...rows.map((r) => [r.matric_no, `"${String(r.full_name).replace(/"/g, '""')}"`, new Date(r.checked_in_at).toISOString()].join(',')),
  ].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="exam-attendance-${courseId}.csv"`);
  res.send(csv);
});

// ---------- Assignments and submissions ----------
academicRouter.post(
  '/assignments',
  requireAuth(['lecturer', 'admin']),
  validate(
    z.object({
      courseId: z.number().int().positive(),
      title: z.string().trim().min(3).max(150),
      dueAt: z.string().datetime(),
      maxScore: z.number().positive().default(100),
    }),
  ),
  async (req, res) => {
    const u = me(req);
    const b = req.body;
    if (!(await ownsCourse(u, b.courseId))) return res.status(403).json({ error: 'Not your course' });
    const { rows } = await query(
      'INSERT INTO assignments (course_id, title, due_at, max_score) VALUES ($1,$2,$3,$4) RETURNING *',
      [b.courseId, b.title, b.dueAt, b.maxScore],
    );
    await audit(u.id, 'assignment_created', 'assignment', rows[0].id, { courseId: b.courseId }, req.ip);
    res.status(201).json(rows[0]);
  },
);

academicRouter.post('/assignments/:id/submissions', requireAuth(['student']), upload.single('file'), async (req, res) => {
  const u = me(req);
  const assignmentId = Number(req.params.id);
  if (!req.file) return res.status(400).json({ error: 'Upload a PDF, DOCX, PPTX, ZIP or image file (max 10MB)' });
  if (!(await hasValidSignature(req.file.path, req.file.originalname))) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: 'File content does not match its extension' });
  }
  const a = await query('SELECT course_id, due_at FROM assignments WHERE id = $1', [assignmentId]);
  if (!a.rows[0] || !(await isEnrolled(u.id, a.rows[0].course_id))) {
    fs.unlink(req.file.path, () => {});
    return res.status(404).json({ error: 'Assignment not found' });
  }
  const receipt = 'SAATS-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const { rows } = await query(
    `INSERT INTO submissions (assignment_id, student_id, file_path, original_name, receipt_code)
     VALUES ($1,$2,$3,$4,$5) RETURNING id, receipt_code, submitted_at`,
    [assignmentId, u.id, req.file.filename, req.file.originalname, receipt],
  );
  await audit(u.id, 'submission_created', 'submission', rows[0].id, { assignmentId }, req.ip);
  res.status(201).json({ ...rows[0], late: new Date() > new Date(a.rows[0].due_at) });
});

academicRouter.get('/submissions/me', requireAuth(['student']), async (req, res) => {
  const { rows } = await query(
    `SELECT s.id, s.receipt_code, s.original_name, s.submitted_at, a.title, a.due_at, c.code
     FROM submissions s
     JOIN assignments a ON a.id = s.assignment_id
     JOIN courses c ON c.id = a.course_id
     WHERE s.student_id = $1 ORDER BY s.submitted_at DESC`,
    [me(req).id],
  );
  res.json(rows);
});

academicRouter.get('/submissions/:id/download', requireAuth(), async (req, res) => {
  const u = me(req);
  const { rows } = await query(
    `SELECT s.file_path, s.original_name, s.student_id, a.course_id
     FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.id = $1`,
    [Number(req.params.id)],
  );
  const s = rows[0];
  if (!s) return res.status(404).json({ error: 'Not found' });
  const allowed =
    u.role === 'admin' ||
    (u.role === 'student' && u.id === s.student_id) ||
    (u.role === 'lecturer' && (await ownsCourse(u, s.course_id)));
  if (!allowed) return res.status(403).json({ error: 'Forbidden' });
  res.download(path.join(UPLOAD_DIR, path.basename(s.file_path)), s.original_name);
});

// ---------- Appeals ----------
const appealSchema = z.object({
  gradeId: z.coerce.number().int().positive(),
  reason: z.string().trim().min(20).max(2000),
});

academicRouter.post('/appeals', requireAuth(['student']), upload.single('evidence'), validate(appealSchema), async (req, res) => {
  const u = me(req);
  const b = req.body;
  const discard = () => {
    if (req.file) fs.unlink(req.file.path, () => {});
  };
  if (req.file && !(await hasValidSignature(req.file.path, req.file.originalname))) {
    discard();
    return res.status(400).json({ error: 'Evidence content does not match its extension' });
  }
  const g = await query(
    `SELECT g.id, c.lecturer_id, c.code, lu.email AS lecturer_email
     FROM grades g JOIN courses c ON c.id = g.course_id
     LEFT JOIN users lu ON lu.id = c.lecturer_id
     WHERE g.id = $1 AND g.student_id = $2`,
    [b.gradeId, u.id],
  );
  if (!g.rows[0]) {
    discard();
    return res.status(404).json({ error: 'Grade not found' });
  }
  const active = await query(
    `SELECT 1 FROM appeals WHERE grade_id = $1 AND student_id = $2 AND status IN ('submitted','under_review','escalated')`,
    [b.gradeId, u.id],
  );
  if (active.rows.length) {
    discard();
    return res.status(409).json({ error: 'An active appeal already exists for this grade' });
  }

  const { rows } = await query(
    `INSERT INTO appeals (grade_id, student_id, reason, evidence_path, evidence_name)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [b.gradeId, u.id, b.reason, req.file?.filename ?? null, req.file?.originalname ?? null],
  );
  await audit(u.id, 'appeal_submitted', 'appeal', rows[0].id, { gradeId: b.gradeId }, req.ip);
  if (g.rows[0].lecturer_id) {
    await notify(g.rows[0].lecturer_id, `New grade appeal received for ${g.rows[0].code}.`, g.rows[0].lecturer_email);
  }
  res.status(201).json(rows[0]);
});

academicRouter.get('/appeals/me', requireAuth(['student']), async (req, res) => {
  const { rows } = await query(
    `SELECT ap.id, ap.status, ap.reason, ap.lecturer_response, ap.evidence_name, ap.created_at, ap.updated_at, c.code, g.component
     FROM appeals ap JOIN grades g ON g.id = ap.grade_id JOIN courses c ON c.id = g.course_id
     WHERE ap.student_id = $1 ORDER BY ap.created_at DESC`,
    [me(req).id],
  );
  res.json(rows);
});

academicRouter.get('/appeals/review', requireAuth(['lecturer', 'admin']), async (req, res) => {
  const u = me(req);
  const filter = u.role === 'admin' ? 'TRUE' : 'c.lecturer_id = $1';
  const params = u.role === 'admin' ? [] : [u.id];
  const { rows } = await query(
    `SELECT ap.id, ap.status, ap.reason, ap.lecturer_response, ap.evidence_name, ap.created_at,
            c.code, s.matric_no, us.full_name, g.component, g.score, g.max_score
     FROM appeals ap
     JOIN grades g ON g.id = ap.grade_id
     JOIN courses c ON c.id = g.course_id
     JOIN students s ON s.user_id = ap.student_id
     JOIN users us ON us.id = ap.student_id
     WHERE ${filter}
     ORDER BY ap.created_at`,
    params,
  );
  res.json(rows);
});

academicRouter.patch(
  '/appeals/:id',
  requireAuth(['lecturer', 'admin']),
  validate(
    z.object({
      status: z.enum(['under_review', 'resolved', 'rejected', 'escalated']),
      response: z.string().trim().max(2000).optional(),
    }),
  ),
  async (req, res) => {
    const u = me(req);
    const id = Number(req.params.id);
    const b = req.body;
    const cur = await query(
      `SELECT ap.id, ap.student_id, ap.status, c.lecturer_id, us.email AS student_email
       FROM appeals ap JOIN grades g ON g.id = ap.grade_id JOIN courses c ON c.id = g.course_id
       JOIN users us ON us.id = ap.student_id WHERE ap.id = $1`,
      [id],
    );
    const a = cur.rows[0];
    if (!a) return res.status(404).json({ error: 'Appeal not found' });
    if (u.role === 'lecturer' && (a.lecturer_id !== u.id || b.status === 'escalated')) {
      return res.status(403).json({ error: 'Not allowed' });
    }
    const { rows } = await query(
      `UPDATE appeals SET status = $1, lecturer_response = COALESCE($2, lecturer_response), updated_at = now()
       WHERE id = $3 RETURNING *`,
      [b.status, b.response ?? null, id],
    );
    await audit(u.id, 'appeal_updated', 'appeal', id, { from: a.status, to: b.status }, req.ip);
    await notify(a.student_id, `Your appeal status is now: ${b.status.replace('_', ' ')}.`, a.student_email);
    res.json(rows[0]);
  },
);

academicRouter.post('/appeals/:id/escalate', requireAuth(['student']), async (req, res) => {
  const u = me(req);
  const { rows } = await query(
    `UPDATE appeals SET status = 'escalated', updated_at = now()
     WHERE id = $1 AND student_id = $2 AND status IN ('submitted','under_review','rejected') RETURNING *`,
    [Number(req.params.id), u.id],
  );
  if (!rows[0]) return res.status(400).json({ error: 'Only open or rejected appeals can be escalated' });
  await audit(u.id, 'appeal_escalated', 'appeal', rows[0].id, {}, req.ip);
  res.json(rows[0]);
});

// ---------- Complaints ----------
const complaintSchema = z.object({
  category: z.enum(['missing_marks', 'attendance', 'submission', 'grading', 'other']),
  subject: z.string().trim().min(5).max(150),
  description: z.string().trim().min(20).max(4000),
});

academicRouter.post('/complaints', requireAuth(['student']), validate(complaintSchema), async (req, res) => {
  const u = me(req);
  const b = req.body;
  const { rows } = await query(
    'INSERT INTO complaints (student_id, category, subject, description) VALUES ($1,$2,$3,$4) RETURNING *',
    [u.id, b.category, b.subject, b.description],
  );
  await audit(u.id, 'complaint_created', 'complaint', rows[0].id, { category: b.category }, req.ip);
  res.status(201).json(rows[0]);
});

academicRouter.get('/complaints/me', requireAuth(['student']), async (req, res) => {
  res.json((await query('SELECT * FROM complaints WHERE student_id = $1 ORDER BY created_at DESC', [me(req).id])).rows);
});

academicRouter.get('/complaints/:id', requireAuth(['student', 'lecturer', 'admin']), async (req, res) => {
  const u = me(req);
  const id = Number(req.params.id);
  const c = await query('SELECT * FROM complaints WHERE id = $1', [id]);
  if (!c.rows[0]) return res.status(404).json({ error: 'Not found' });
  if (u.role === 'student' && c.rows[0].student_id !== u.id) return res.status(403).json({ error: 'Forbidden' });
  if (u.role === 'lecturer' && !(await lecturerTeachesStudent(u.id, c.rows[0].student_id))) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const updates = await query(
    `SELECT cu.message, cu.status, cu.created_at, us.full_name AS author
     FROM complaint_updates cu LEFT JOIN users us ON us.id = cu.author_id
     WHERE cu.complaint_id = $1 ORDER BY cu.created_at`,
    [id],
  );
  res.json({ ...c.rows[0], updates: updates.rows });
});

academicRouter.post(
  '/complaints/:id/updates',
  requireAuth(['lecturer', 'admin']),
  validate(
    z.object({
      message: z.string().trim().min(5).max(2000),
      status: z.enum(['in_progress', 'resolved', 'closed']).optional(),
    }),
  ),
  async (req, res) => {
    const u = me(req);
    const id = Number(req.params.id);
    const b = req.body;
    const c = await query(
      `SELECT c.student_id, us.email AS student_email FROM complaints c JOIN users us ON us.id = c.student_id WHERE c.id = $1`,
      [id],
    );
    if (!c.rows[0]) return res.status(404).json({ error: 'Not found' });
    if (u.role === 'lecturer' && !(await lecturerTeachesStudent(u.id, c.rows[0].student_id))) {
      return res.status(403).json({ error: 'You do not teach this student' });
    }
    await withTx(async (cl) => {
      await cl.query('INSERT INTO complaint_updates (complaint_id, author_id, message, status) VALUES ($1,$2,$3,$4)', [id, u.id, b.message, b.status ?? null]);
      if (b.status) await cl.query('UPDATE complaints SET status = $1 WHERE id = $2', [b.status, id]);
    });
    await audit(u.id, 'complaint_updated', 'complaint', id, { status: b.status ?? null }, req.ip);
    await notify(c.rows[0].student_id, 'There is an update on your complaint.', c.rows[0].student_email);
    res.status(201).json({ ok: true });
  },
);

// ---------- Notifications ----------
academicRouter.get('/notifications/me', requireAuth(), async (req, res) => {
  res.json((await query('SELECT id, message, read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50', [me(req).id])).rows);
});

academicRouter.post('/notifications/:id/read', requireAuth(), async (req, res) => {
  await query('UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2', [Number(req.params.id), me(req).id]);
  res.status(204).end();
});
