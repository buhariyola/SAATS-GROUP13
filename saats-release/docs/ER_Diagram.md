# Entity Relationship Diagram

The database has **18 physical tables** in PostgreSQL 16. The diagram below shows all 16 entities named in the brief, plus three supporting tables the design needed (`attendance_sessions` for QR check-ins, `complaint_updates` for complaint history, and `password_resets` for password recovery).

The source is `ER_Diagram.mmd` and is embedded below. GitHub and most Markdown viewers render it directly.

```mermaid
erDiagram
    departments ||--o{ users : "belongs to"
    roles ||--o{ users : "assigned via role CHECK"
    users ||--o| students : "is a"
    users ||--o| lecturers : "is a"
    users ||--o{ password_resets : "requests"
    users ||--o{ courses : "teaches"
    departments ||--o{ courses : "offers"
    students ||--o{ course_enrollments : "enrolled in"
    courses ||--o{ course_enrollments : "has"
    courses ||--o{ assignments : "sets"
    assignments ||--o{ submissions : "receives"
    students ||--o{ submissions : "makes"
    courses ||--o{ attendance_sessions : "opens"
    attendance_sessions |o--o{ attendance : "check-ins"
    courses ||--o{ attendance : "records"
    students ||--o{ attendance : "has"
    courses ||--o{ exam_attendance : "examines"
    students ||--o{ exam_attendance : "verified for"
    courses ||--o{ grades : "assesses"
    students ||--o{ grades : "receives"
    grades ||--o{ appeals : "challenged by"
    students ||--o{ appeals : "files"
    students ||--o{ complaints : "raises"
    complaints ||--o{ complaint_updates : "has"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "performs"
```

## Note on the `roles` entity

`roles` is a **logical entity**, not a physical table. The brief lists it, but the design stores the role on `users.role` and constrains it with a `CHECK` that allows exactly four values: `student`, `lecturer`, `invigilator`, `admin`. Every authorisation check reads that column, so a separate table would add a join to every request without adding a rule. A lookup table with a foreign key is a reasonable future change if roles need to be configurable.

## Entities

| Entity | Purpose | Key constraints |
|---|---|---|
| `users` | Every account, regardless of role | `email` unique; `role` CHECK; `token_version` supports session revocation |
| `departments` | Academic departments | `name` unique |
| `students` | Student profile | `user_id` is primary key and FK; `matric_no` unique; `level` 100–700 |
| `lecturers` | Staff profile for lecturers | `user_id` is primary key and FK; `staff_no` unique |
| `courses` | Course catalogue | `code` unique; `credit_units` > 0; `lecturer_id` must reference a lecturer (trigger) |
| `course_enrollments` | Student-to-course link | composite primary key |
| `assignments` | Coursework with due dates | `max_score` > 0 |
| `submissions` | Uploaded student work | `receipt_code` unique; file stored under a random name |
| `attendance_sessions` | Time-limited QR sessions | `token` unique; `expires_at` |
| `attendance` | Per-session attendance mark | unique per course, student and date |
| `exam_attendance` | Invigilator verification | unique per course and student |
| `grades` | Component scores | unique per course, student and component; `score` ≤ `max_score` |
| `appeals` | Grade challenges | at most one live appeal per grade and student (partial unique index) |
| `complaints` | Student complaints | category and status CHECK |
| `complaint_updates` | Complaint history | FK to complaint |
| `notifications` | In-app messages | per user |
| `audit_logs` | Accountability trail | append-only (UPDATE and DELETE blocked by trigger) |

## Relationships in words

- A **department** has many users and courses.
- A **user** is one of four roles. Students and lecturers have an extra profile row.
- A **student** enrols in many **courses** through `course_enrollments`.
- A **course** sets many **assignments**, and each assignment receives many **submissions**.
- A **course** opens many **attendance sessions**. Each QR check-in creates an **attendance** row that points back to its session.
- A **course** holds many **grades**, one per student per component. An **appeal** challenges one grade.
- A **complaint** raised by a student collects many **complaint updates**.
- Every consequential action writes an **audit_logs** row that names the acting user.

## Indexes

All 18 foreign-key columns are indexed. The schema also has indexes on frequently filtered fields: `appeals.status`, `complaints.status`, `notifications(user_id, created_at)`, and `audit_logs(created_at)`. Migration 003 added the foreign-key indexes after an audit found 18 of them missing.
