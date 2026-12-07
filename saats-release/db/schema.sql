-- SAATS - Student Academic Accountability and Transparency System
-- Group 13, Northwest University Kano. PostgreSQL 16.

CREATE TABLE departments (
  id   SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE users (
  id             SERIAL PRIMARY KEY,
  full_name      TEXT NOT NULL,
  email          TEXT UNIQUE NOT NULL,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL CHECK (role IN ('student','lecturer','invigilator','admin')),
  department_id  INT REFERENCES departments(id),
  is_active      BOOLEAN NOT NULL DEFAULT true,
  token_version  INT NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE password_resets (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE students (
  user_id    INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  matric_no  TEXT UNIQUE NOT NULL,
  level      INT NOT NULL CHECK (level BETWEEN 100 AND 700)
);

CREATE TABLE lecturers (
  user_id   INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  staff_no  TEXT UNIQUE NOT NULL
);

CREATE TABLE courses (
  id            SERIAL PRIMARY KEY,
  code          TEXT UNIQUE NOT NULL,
  title         TEXT NOT NULL,
  credit_units  INT NOT NULL CHECK (credit_units > 0),
  department_id INT REFERENCES departments(id),
  lecturer_id   INT REFERENCES users(id),
  semester      TEXT NOT NULL
);

CREATE TABLE course_enrollments (
  student_id  INT NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  course_id   INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  PRIMARY KEY (student_id, course_id)
);

CREATE TABLE assignments (
  id         SERIAL PRIMARY KEY,
  course_id  INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  due_at     TIMESTAMPTZ NOT NULL,
  max_score  NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (max_score > 0)
);

CREATE TABLE submissions (
  id            SERIAL PRIMARY KEY,
  assignment_id INT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id    INT NOT NULL REFERENCES students(user_id),
  file_path     TEXT NOT NULL,
  original_name TEXT NOT NULL,
  receipt_code  TEXT UNIQUE NOT NULL,
  submitted_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE attendance_sessions (
  id          SERIAL PRIMARY KEY,
  course_id   INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_by  INT REFERENCES users(id),
  token       TEXT UNIQUE NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE attendance (
  id           SERIAL PRIMARY KEY,
  course_id    INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id   INT NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  session_id   INT REFERENCES attendance_sessions(id) ON DELETE SET NULL,
  status       TEXT NOT NULL CHECK (status IN ('present','absent','late')),
  method       TEXT NOT NULL CHECK (method IN ('manual','qr')),
  recorded_by  INT REFERENCES users(id),
  UNIQUE (course_id, student_id, session_date)
);

CREATE TABLE exam_attendance (
  id            SERIAL PRIMARY KEY,
  course_id     INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id    INT NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_by   INT REFERENCES users(id),
  UNIQUE (course_id, student_id)
);

CREATE TABLE grades (
  id          SERIAL PRIMARY KEY,
  course_id   INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id  INT NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  component   TEXT NOT NULL CHECK (component IN ('quiz','assignment','test','exam')),
  score       NUMERIC(5,2) NOT NULL CHECK (score >= 0),
  max_score   NUMERIC(5,2) NOT NULL CHECK (max_score > 0),
  updated_by  INT REFERENCES users(id),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (score <= max_score),
  UNIQUE (course_id, student_id, component)
);

CREATE TABLE appeals (
  id                SERIAL PRIMARY KEY,
  grade_id          INT NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
  student_id        INT NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  reason            TEXT NOT NULL,
  evidence_path     TEXT,
  evidence_name     TEXT,
  status            TEXT NOT NULL DEFAULT 'submitted'
                    CHECK (status IN ('submitted','under_review','rejected','resolved','escalated')),
  lecturer_response TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE complaints (
  id          SERIAL PRIMARY KEY,
  student_id  INT NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  category    TEXT NOT NULL CHECK (category IN ('missing_marks','attendance','submission','grading','other')),
  subject     TEXT NOT NULL,
  description TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE complaint_updates (
  id           SERIAL PRIMARY KEY,
  complaint_id INT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  author_id    INT REFERENCES users(id),
  message      TEXT NOT NULL,
  status       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message    TEXT NOT NULL,
  read       BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  actor_id   INT REFERENCES users(id),
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  TEXT,
  detail     JSONB,
  ip         TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for the hot query paths
CREATE INDEX idx_enrollments_course     ON course_enrollments(course_id);
CREATE INDEX idx_assignments_course_due ON assignments(course_id, due_at);
CREATE INDEX idx_attendance_student     ON attendance(student_id, course_id);
CREATE INDEX idx_grades_student         ON grades(student_id);
CREATE INDEX idx_appeals_status         ON appeals(status);
CREATE INDEX idx_complaints_status      ON complaints(status);
CREATE INDEX idx_notifications_user     ON notifications(user_id, created_at DESC);
CREATE INDEX idx_audit_created          ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_actor            ON audit_logs(actor_id);
CREATE INDEX idx_sessions_course        ON attendance_sessions(course_id);

-- ===== Hardening (audit fixes) =====
-- Indexes on every foreign-key column used in joins and ownership checks
CREATE INDEX IF NOT EXISTS idx_submissions_assignment  ON submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student     ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_appeals_grade           ON appeals(grade_id);
CREATE INDEX IF NOT EXISTS idx_appeals_student         ON appeals(student_id);
CREATE INDEX IF NOT EXISTS idx_complaints_student      ON complaints(student_id);
CREATE INDEX IF NOT EXISTS idx_complaint_updates_c     ON complaint_updates(complaint_id);
CREATE INDEX IF NOT EXISTS idx_complaint_updates_auth  ON complaint_updates(author_id);
CREATE INDEX IF NOT EXISTS idx_password_resets_user    ON password_resets(user_id);
CREATE INDEX IF NOT EXISTS idx_courses_lecturer        ON courses(lecturer_id);
CREATE INDEX IF NOT EXISTS idx_courses_department      ON courses(department_id);
CREATE INDEX IF NOT EXISTS idx_users_department        ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_exam_att_student        ON exam_attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_exam_att_verifier       ON exam_attendance(verified_by);
CREATE INDEX IF NOT EXISTS idx_attendance_session      ON attendance(session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_recorder     ON attendance(recorded_by);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_by  ON attendance_sessions(created_by);
CREATE INDEX IF NOT EXISTS idx_grades_updated_by       ON grades(updated_by);

-- At most one live appeal per grade and student (closes the check-then-insert race)
CREATE UNIQUE INDEX IF NOT EXISTS uq_live_appeal ON appeals(grade_id, student_id)
  WHERE status IN ('submitted', 'under_review', 'escalated');

-- The audit trail is append-only, even for the database owner acting through the application
CREATE OR REPLACE FUNCTION forbid_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only' USING ERRCODE = 'P0001';
END; $$;
DROP TRIGGER IF EXISTS audit_logs_append_only ON audit_logs;
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_audit_change();

-- A course can only be assigned to a user who is recorded as a lecturer
CREATE OR REPLACE FUNCTION check_course_lecturer() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.lecturer_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM lecturers WHERE user_id = NEW.lecturer_id) THEN
    RAISE EXCEPTION 'lecturer_id must reference a lecturer' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS courses_lecturer_check ON courses;
CREATE TRIGGER courses_lecturer_check BEFORE INSERT OR UPDATE OF lecturer_id ON courses
  FOR EACH ROW EXECUTE FUNCTION check_course_lecturer();
