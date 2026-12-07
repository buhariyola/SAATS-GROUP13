-- Upgrade a database created from schema v2 (after 002). Fresh installs already include this.
-- Before running: confirm there are no duplicate live appeals, or the unique index will fail:
--   SELECT grade_id, student_id, count(*) FROM appeals
--   WHERE status IN ('submitted','under_review','escalated') GROUP BY 1,2 HAVING count(*) > 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0;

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
