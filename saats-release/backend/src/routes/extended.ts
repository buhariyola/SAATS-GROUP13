import { Router } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { query } from '../db';
import { audit, me, requireAuth } from '../auth';
import { validate } from '../validate';
import { ownsCourse, isEnrolled, studentCourses, letterFor, WEIGHTS } from './academic';

export const extendedRouter = Router();
const r1 = (n: number) => Math.round(n * 10) / 10;

// ---------- Roster and grade grid ----------
extendedRouter.get('/courses/:id/students', requireAuth(['lecturer', 'invigilator', 'admin']), async (req, res) => {
  const u = me(req);
  const courseId = Number(req.params.id);
  if (u.role === 'lecturer' && !(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
  const [roster, grades] = await Promise.all([
    query(
      `SELECT s.user_id AS student_id, s.matric_no, s.level, u.full_name, u.email,
              EXISTS (SELECT 1 FROM exam_attendance ea WHERE ea.course_id = $1 AND ea.student_id = s.user_id) AS exam_checked,
              (SELECT COUNT(*)::int FROM attendance a WHERE a.course_id = $1 AND a.student_id = s.user_id) AS sessions,
              (SELECT COUNT(*)::int FROM attendance a WHERE a.course_id = $1 AND a.student_id = s.user_id AND a.status IN ('present','late')) AS attended
       FROM course_enrollments e
       JOIN students s ON s.user_id = e.student_id
       JOIN users u ON u.id = s.user_id
       WHERE e.course_id = $1
       ORDER BY s.matric_no`,
      [courseId],
    ),
    query('SELECT student_id, component, score, max_score FROM grades WHERE course_id = $1', [courseId]),
  ]);
  const gmap = new Map<number, Record<string, { score: number; maxScore: number }>>();
  for (const g of grades.rows) {
    if (!gmap.has(g.student_id)) gmap.set(g.student_id, {});
    gmap.get(g.student_id)![g.component] = { score: Number(g.score), maxScore: Number(g.max_score) };
  }
  if (u.role === 'invigilator') {
    // Invigilators verify identity only. Grades, attendance and contact details are not shared with them.
    return res.json(
      roster.rows.map((s) => ({
        student_id: s.student_id,
        matric_no: s.matric_no,
        level: s.level,
        full_name: s.full_name,
        exam_checked: s.exam_checked,
      })),
    );
  }
  res.json(
    roster.rows.map((s) => ({
      ...s,
      grades: gmap.get(s.student_id) ?? {},
      attendancePct: s.sessions ? r1((s.attended / s.sessions) * 100) : null,
    })),
  );
});

const enrollSchema = z.object({
  matricNos: z.array(z.string().trim().toUpperCase().min(5).max(20)).min(1).max(300),
});

extendedRouter.post('/courses/:id/enrollments', requireAuth(['lecturer', 'admin']), validate(enrollSchema), async (req, res) => {
  const u = me(req);
  const courseId = Number(req.params.id);
  if (!(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
  const wanted = [...new Set<string>(req.body.matricNos)];
  const found = await query<{ user_id: number; matric_no: string }>(
    'SELECT user_id, matric_no FROM students WHERE matric_no = ANY($1)',
    [wanted],
  );
  for (const s of found.rows) {
    await query('INSERT INTO course_enrollments (student_id, course_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [s.user_id, courseId]);
  }
  const foundSet = new Set(found.rows.map((r) => r.matric_no));
  const notFound = wanted.filter((m) => !foundSet.has(m));
  await audit(u.id, 'enrollment_added', 'course', courseId, { enrolled: found.rows.length, notFound }, req.ip);
  res.status(201).json({ enrolled: found.rows.length, notFound });
});

// ---------- Assignments ----------
extendedRouter.get('/courses/:id/assignments', requireAuth(['lecturer', 'admin', 'student']), async (req, res) => {
  const u = me(req);
  const courseId = Number(req.params.id);
  if (u.role === 'student' && !(await isEnrolled(u.id, courseId))) return res.status(403).json({ error: 'Not enrolled in this course' });
  if (u.role === 'lecturer' && !(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
  const { rows } = await query(
    `SELECT a.id, a.title, a.due_at, a.max_score,
            (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id) AS submissions
     FROM assignments a WHERE a.course_id = $1 ORDER BY a.due_at`,
    [courseId],
  );
  res.json(rows);
});

extendedRouter.get('/assignments/me', requireAuth(['student']), async (req, res) => {
  const id = me(req).id;
  const { rows } = await query(
    `SELECT a.id, a.title, a.due_at, a.max_score, c.code,
            COALESCE((
              SELECT json_agg(json_build_object('id', s.id, 'receipt', s.receipt_code, 'file', s.original_name,
                                                'submittedAt', s.submitted_at, 'late', s.submitted_at > a.due_at)
                              ORDER BY s.submitted_at DESC)
              FROM submissions s WHERE s.assignment_id = a.id AND s.student_id = $1
            ), '[]'::json) AS submissions
     FROM assignments a
     JOIN course_enrollments e ON e.course_id = a.course_id AND e.student_id = $1
     JOIN courses c ON c.id = a.course_id
     ORDER BY a.due_at`,
    [id],
  );
  res.json(rows);
});

extendedRouter.get('/assignments/:id/submissions', requireAuth(['lecturer', 'admin']), async (req, res) => {
  const u = me(req);
  const id = Number(req.params.id);
  const a = await query('SELECT course_id FROM assignments WHERE id = $1', [id]);
  if (!a.rows[0]) return res.status(404).json({ error: 'Assignment not found' });
  if (!(await ownsCourse(u, a.rows[0].course_id))) return res.status(403).json({ error: 'Not your course' });
  const { rows } = await query(
    `SELECT s.id, s.receipt_code, s.original_name, s.submitted_at, st.matric_no, us.full_name
     FROM submissions s
     JOIN students st ON st.user_id = s.student_id
     JOIN users us ON us.id = s.student_id
     WHERE s.assignment_id = $1 ORDER BY st.matric_no`,
    [id],
  );
  res.json(rows);
});

// ---------- QR attendance ----------
extendedRouter.post(
  '/attendance/sessions',
  requireAuth(['lecturer', 'admin']),
  validate(z.object({ courseId: z.number().int().positive(), durationMinutes: z.number().int().min(1).max(240).default(15) })),
  async (req, res) => {
    const u = me(req);
    const { courseId, durationMinutes } = req.body;
    if (!(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
    const token = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + durationMinutes * 60_000).toISOString();
    const { rows } = await query(
      'INSERT INTO attendance_sessions (course_id, created_by, token, expires_at) VALUES ($1,$2,$3,$4) RETURNING id, token, expires_at',
      [courseId, u.id, token, expiresAt],
    );
    await audit(u.id, 'attendance_session_created', 'attendance_session', rows[0].id, { courseId, durationMinutes }, req.ip);
    res.status(201).json(rows[0]);
  },
);

extendedRouter.get('/attendance/sessions', requireAuth(['lecturer', 'admin']), async (req, res) => {
  const u = me(req);
  const courseId = Number(req.query.courseId);
  if (!Number.isInteger(courseId)) return res.status(400).json({ error: 'courseId is required' });
  if (!(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
  const { rows } = await query(
    `SELECT s.id, s.token, s.expires_at, s.created_at, s.expires_at > now() AS live,
            (SELECT COUNT(*)::int FROM attendance a WHERE a.session_id = s.id) AS checkins
     FROM attendance_sessions s WHERE s.course_id = $1 ORDER BY s.created_at DESC LIMIT 20`,
    [courseId],
  );
  res.json(rows);
});

extendedRouter.post(
  '/attendance/check-in',
  requireAuth(['student']),
  validate(z.object({ token: z.string().regex(/^[a-f0-9]{32}$/) })),
  async (req, res) => {
    const u = me(req);
    const s = await query(
      'SELECT id, course_id, created_by, expires_at > now() AS live FROM attendance_sessions WHERE token = $1',
      [req.body.token],
    );
    const sess = s.rows[0];
    if (!sess || !sess.live) return res.status(400).json({ error: 'This QR code is invalid or has expired' });
    if (!(await isEnrolled(u.id, sess.course_id))) return res.status(403).json({ error: 'You are not enrolled in this course' });
    const code = (await query('SELECT code FROM courses WHERE id = $1', [sess.course_id])).rows[0].code;
    const ins = await query(
      `INSERT INTO attendance (course_id, student_id, session_date, status, method, recorded_by, session_id)
       VALUES ($1,$2,CURRENT_DATE,'present','qr',$3,$4)
       ON CONFLICT (course_id, student_id, session_date) DO NOTHING RETURNING id`,
      [sess.course_id, u.id, sess.created_by, sess.id],
    );
    if (!ins.rows[0]) return res.status(200).json({ alreadyRecorded: true, course: code });
    await audit(u.id, 'attendance_checkin', 'attendance', ins.rows[0].id, { courseId: sess.course_id, sessionId: sess.id }, req.ip);
    res.status(201).json({ alreadyRecorded: false, course: code, status: 'present' });
  },
);

// ---------- Exam roster helpers ----------
extendedRouter.get('/exam-attendance', requireAuth(['invigilator', 'admin', 'lecturer']), async (req, res) => {
  const u = me(req);
  const courseId = Number(req.query.courseId);
  if (!Number.isInteger(courseId)) return res.status(400).json({ error: 'courseId is required' });
  if (u.role === 'lecturer' && !(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
  const { rows } = await query(
    `SELECT ea.id, ea.student_id, ea.checked_in_at, s.matric_no, us.full_name
     FROM exam_attendance ea JOIN students s ON s.user_id = ea.student_id JOIN users us ON us.id = ea.student_id
     WHERE ea.course_id = $1 ORDER BY ea.checked_in_at DESC`,
    [courseId],
  );
  res.json(rows);
});

// ---------- Analytics ----------
extendedRouter.get('/analytics/course/:id', requireAuth(['lecturer', 'admin']), async (req, res) => {
  const u = me(req);
  const courseId = Number(req.params.id);
  if (!(await ownsCourse(u, courseId))) return res.status(403).json({ error: 'Not your course' });
  const [enrolled, grades, att, subs, appeals] = await Promise.all([
    query('SELECT COUNT(*)::int AS n FROM course_enrollments WHERE course_id = $1', [courseId]),
    query('SELECT student_id, component, score, max_score FROM grades WHERE course_id = $1', [courseId]),
    query(
      `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status IN ('present','late'))::int AS attended
       FROM attendance WHERE course_id = $1`,
      [courseId],
    ),
    query(
      `SELECT (SELECT COUNT(*)::int FROM assignments WHERE course_id = $1) AS assignments,
              (SELECT COUNT(*)::int FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.course_id = $1) AS submissions`,
      [courseId],
    ),
    query(
      `SELECT COUNT(*) FILTER (WHERE ap.status IN ('submitted','under_review','escalated'))::int AS open,
              COUNT(*)::int AS total
       FROM appeals ap JOIN grades g ON g.id = ap.grade_id WHERE g.course_id = $1`,
      [courseId],
    ),
  ]);

  const perStudent = new Map<number, number>();
  const compSum: Record<string, { sum: number; n: number }> = {};
  for (const g of grades.rows) {
    const pct = Number(g.score) / Number(g.max_score);
    perStudent.set(g.student_id, (perStudent.get(g.student_id) ?? 0) + pct * WEIGHTS[g.component]);
    compSum[g.component] ??= { sum: 0, n: 0 };
    compSum[g.component].sum += pct * 100;
    compSum[g.component].n += 1;
  }
  const dist: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
  for (const t of perStudent.values()) dist[letterFor(r1(t)).letter]++;
  const a = att.rows[0];
  res.json({
    enrolled: enrolled.rows[0].n,
    gradedStudents: perStudent.size,
    gradeDistribution: Object.entries(dist).map(([letter, count]) => ({ letter, count })),
    componentAverages: Object.entries(compSum).map(([component, v]) => ({ component, average: r1(v.sum / v.n) })),
    attendanceRate: a.total ? r1((a.attended / a.total) * 100) : null,
    assignments: subs.rows[0].assignments,
    submissions: subs.rows[0].submissions,
    appeals: appeals.rows[0],
  });
});

extendedRouter.get('/analytics/overview', requireAuth(['admin']), async (_req, res) => {
  const [cats, appeals, att, courses, daily] = await Promise.all([
    query('SELECT category, COUNT(*)::int AS n FROM complaints GROUP BY category'),
    query('SELECT status, COUNT(*)::int AS n FROM appeals GROUP BY status'),
    query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status IN ('present','late'))::int AS attended FROM attendance`),
    query('SELECT COUNT(*)::int AS n FROM courses'),
    query(
      `SELECT to_char(date_trunc('day', submitted_at), 'YYYY-MM-DD') AS day, COUNT(*)::int AS n
       FROM submissions WHERE submitted_at > now() - interval '14 days' GROUP BY 1 ORDER BY 1`,
    ),
  ]);
  const a = att.rows[0];
  res.json({
    complaintsByCategory: cats.rows,
    appealsByStatus: appeals.rows,
    attendanceRate: a.total ? r1((a.attended / a.total) * 100) : null,
    courseCount: courses.rows[0].n,
    submissionsByDay: daily.rows,
  });
});

// ---------- Complaints (staff view) ----------
extendedRouter.get('/complaints', requireAuth(['lecturer', 'admin']), async (req, res) => {
  const u = me(req);
  const filter =
    u.role === 'admin'
      ? 'TRUE'
      : `EXISTS (SELECT 1 FROM course_enrollments e JOIN courses co ON co.id = e.course_id
                 WHERE e.student_id = c.student_id AND co.lecturer_id = $1)`;
  const { rows } = await query(
    `SELECT c.id, c.category, c.subject, c.description, c.status, c.created_at, us.full_name, s.matric_no
     FROM complaints c
     JOIN students s ON s.user_id = c.student_id
     JOIN users us ON us.id = c.student_id
     WHERE ${filter} ORDER BY c.created_at DESC`,
    u.role === 'admin' ? [] : [u.id],
  );
  res.json(rows);
});

// ---------- Transcript ----------
async function transcript(userId: number) {
  const profile = await query(
    `SELECT u.full_name, s.matric_no, s.level, d.name AS department
     FROM users u JOIN students s ON s.user_id = u.id LEFT JOIN departments d ON d.id = u.department_id
     WHERE u.id = $1`,
    [userId],
  );
  const courses = await studentCourses(userId);
  const units = courses.reduce((s, c) => s + c.creditUnits, 0);
  const gpa = units ? Math.round((courses.reduce((s, c) => s + c.points * c.creditUnits, 0) / units) * 100) / 100 : null;
  return { profile: profile.rows[0], generatedAt: new Date().toISOString(), gpa, totalUnits: units, courses };
}

extendedRouter.get('/reports/transcript/me', requireAuth(['student']), async (req, res) => {
  res.json(await transcript(me(req).id));
});

extendedRouter.get('/reports/transcript/me.csv', requireAuth(['student']), async (req, res) => {
  const t = await transcript(me(req).id);
  const lines = [
    'Course Code,Title,Units,Total,Grade,Points',
    ...t.courses.map((c: any) => [c.code, `"${c.title.replace(/"/g, '""')}"`, c.creditUnits, c.total, c.letter, c.points].join(',')),
    '',
    `GPA,${t.gpa ?? 'n/a'}`,
  ];
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="transcript-${t.profile.matric_no}.csv"`);
  res.send(lines.join('\n'));
});

// ---------- Public reference data ----------
extendedRouter.get('/departments', async (_req, res) => {
  res.json((await query('SELECT id, name FROM departments ORDER BY name')).rows);
});

// ---------- Appeal evidence ----------
const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.resolve('uploads');
extendedRouter.get('/appeals/:id/evidence', requireAuth(['student', 'lecturer', 'admin']), async (req, res) => {
  const u = me(req);
  const { rows } = await query(
    `SELECT ap.student_id, ap.evidence_path, ap.evidence_name, c.lecturer_id
     FROM appeals ap JOIN grades g ON g.id = ap.grade_id JOIN courses c ON c.id = g.course_id
     WHERE ap.id = $1`,
    [Number(req.params.id)],
  );
  const a = rows[0];
  if (!a || !a.evidence_path) return res.status(404).json({ error: 'No evidence attached' });
  const allowed =
    u.role === 'admin' ||
    (u.role === 'student' && u.id === a.student_id) ||
    (u.role === 'lecturer' && u.id === a.lecturer_id);
  if (!allowed) return res.status(403).json({ error: 'Forbidden' });
  res.download(path.join(UPLOAD_DIR, path.basename(a.evidence_path)), a.evidence_name ?? 'evidence');
});
