-- Upgrade a database created from the first schema version.
-- Fresh installs do not need this: db/schema.sql already contains these changes.
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS attendance_sessions (
  id          SERIAL PRIMARY KEY,
  course_id   INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_by  INT REFERENCES users(id),
  token       TEXT UNIQUE NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE attendance ADD COLUMN IF NOT EXISTS session_id INT REFERENCES attendance_sessions(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_sessions_course ON attendance_sessions(course_id);
