import 'dotenv/config';
import { pool, query } from './db';
import { hashPassword } from './auth';

const PASSWORD = 'Password123!';

async function upsertUser(name: string, email: string, role: string, deptId: number, pwd: string) {
  const r = await query(
    `INSERT INTO users (full_name, email, password_hash, role, department_id) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id`,
    [name, email, pwd, role, deptId],
  );
  return r.rows[0].id as number;
}

async function main() {
  const pwd = await hashPassword(PASSWORD);
  const dept = (
    await query(`INSERT INTO departments (name) VALUES ('Computer Science') ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`)
  ).rows[0].id as number;

  const adminId = await upsertUser('Department Administrator', 'admin@saats.test', 'admin', dept, pwd);
  const invigId = await upsertUser('Mr. Yusuf Ibrahim', 'invigilator@saats.test', 'invigilator', dept, pwd);
  const lecId = await upsertUser('Dr. Aisha Bello', 'lecturer@saats.test', 'lecturer', dept, pwd);
  await query(`INSERT INTO lecturers (user_id, staff_no) VALUES ($1, 'STF/CS/001') ON CONFLICT (user_id) DO NOTHING`, [lecId]);

  // Sample students use the matric numbers of Group 13 members.
  const students = [
    ['Buhari Dalhatu', 'buhari@saats.test', 'UG22CSC1043', 300],
    ['Charles Udechukwu', 'charles@saats.test', 'UG22CSC1044', 300],
    ['Anas Abdullahi', 'anas@saats.test', 'UG22CSC1016', 300],
    ['Sadiya Abdulkarim Suraj', 'sadiya@saats.test', 'UG22CSC2096', 300],
    ['Imrana Haruna Abdullah', 'imrana@saats.test', 'UG22CSC1018', 300],
  ] as const;
  const studentIds: number[] = [];
  for (const [name, email, matric, level] of students) {
    const id = await upsertUser(name, email, 'student', dept, pwd);
    await query(`INSERT INTO students (user_id, matric_no, level) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO NOTHING`, [id, matric, level]);
    studentIds.push(id);
  }

  const courses = [
    ['CSC301', 'Software Engineering', 3],
    ['CSC305', 'Database Systems', 3],
    ['CSC311', 'Operating Systems', 2],
  ] as const;
  const courseIds: number[] = [];
  for (const [code, title, units] of courses) {
    const c = await query(
      `INSERT INTO courses (code, title, credit_units, department_id, lecturer_id, semester)
       VALUES ($1,$2,$3,$4,$5,'2026/2027 First Semester')
       ON CONFLICT (code) DO UPDATE SET title = EXCLUDED.title RETURNING id`,
      [code, title, units, dept, lecId],
    );
    courseIds.push(c.rows[0].id);
  }

  for (const [si, sid] of studentIds.entries()) {
    for (const cid of courseIds) {
      await query('INSERT INTO course_enrollments (student_id, course_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [sid, cid]);
      await query(
        `INSERT INTO grades (course_id, student_id, component, score, max_score, updated_by) VALUES
           ($1,$2,'quiz',$3,10,$4), ($1,$2,'assignment',$5,10,$4), ($1,$2,'test',$6,30,$4), ($1,$2,'exam',$7,70,$4)
         ON CONFLICT DO NOTHING`,
        [cid, sid, 6 + ((si + 1) % 4), lecId, 7 + (si % 3), 20 + (si % 6), 42 + ((si * 5) % 25)],
      );
      for (let d = 1; d <= 5; d++) {
        const date = `2026-10-${String(d * 3).padStart(2, '0')}`;
        const status = (si + d) % 5 === 0 ? 'absent' : (si + d) % 7 === 0 ? 'late' : 'present';
        await query(
          `INSERT INTO attendance (course_id, student_id, session_date, status, method, recorded_by)
           VALUES ($1,$2,$3,$4,'manual',$5) ON CONFLICT DO NOTHING`,
          [cid, sid, date, status, lecId],
        );
      }
    }
  }

  const due = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
  await query(
    `INSERT INTO assignments (course_id, title, due_at, max_score)
     SELECT $1, 'Requirements Specification Report', $2, 100
     WHERE NOT EXISTS (SELECT 1 FROM assignments WHERE course_id = $1 AND title = 'Requirements Specification Report')`,
    [courseIds[0], due],
  );
  await query(
    `INSERT INTO exam_attendance (course_id, student_id, verified_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
    [courseIds[1], studentIds[0], invigId],
  );
  void adminId;

  console.log('\nSeed complete. Sample accounts (password for all: ' + PASSWORD + '):');
  console.log('  Student      buhari@saats.test       (UG22CSC1043)');
  console.log('  Lecturer     lecturer@saats.test');
  console.log('  Invigilator  invigilator@saats.test');
  console.log('  Admin        admin@saats.test');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
