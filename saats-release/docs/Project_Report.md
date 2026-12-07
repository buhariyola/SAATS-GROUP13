# Student Academic Accountability and Transparency System (SAATS)

**Northwest University Kano · Department of Computer Science**
**User Centric Computing: Group Programming Project (2026/2027)**
**Group 13**

| Member | Matric number |
|---|---|
| Buhari Dalhatu | UG22CSC1043 |
| Charles Udechukwu | UG22CSC1044 |
| Anas Abdullahi | UG22CSC1016 |
| Sadiya Abdulkarim Suraj | UG22CSC2096 |
| Imrana Haruna Abdullah | UG22CSC1018 |

*Supervisor's name, certification and declaration pages are to be completed by the team before submission.*

---

## Contents

- Chapter 1: Introduction
- Chapter 2: Problem Statement
- Chapter 3: System Analysis
- Chapter 4: System Design
- Chapter 5: Implementation
- Chapter 6: Testing
- Chapter 7: Conclusion
- Appendix A: Screenshot list
- Appendix B: Related documents

---

## Chapter 1: Introduction

### 1.1 Background

Academic records decide much of a student's future: whether they can progress, graduate, or qualify for an award. In many universities, those records are still produced through a chain of paper forms, departmental spreadsheets and verbal assurances. A student who believes a continuous-assessment (CA) mark is wrong usually has to prove it from memory, from a receipt they may not have kept, or from a classmate's notes.

Digital systems exist, but many are built for administrative convenience rather than accountability. They show the current score but not the history of changes, and they rarely give students a formal route to challenge a result.

### 1.2 The project

SAATS is a web platform for recording and tracking academic assessment and attendance. It gives each stakeholder a view that matches their responsibility:

- **Students** see their grades, attendance, deadlines and complaints, and can challenge results.
- **Lecturers** enter scores, record attendance, publish assignments and respond to appeals and complaints for their own courses.
- **Invigilators** verify students at examination halls and export the attendance roster.
- **Administrators** manage accounts and courses, resolve escalated appeals, and review the audit trail.

Every change that affects a record is written to an audit log that stores the acting user, the time, the source IP address, and the previous and new values.

### 1.3 Objectives

1. Provide a single, authoritative record of CA scores, exam scores and attendance.
2. Make every change to a record traceable to a person, a time and a previous value.
3. Give students a structured route for appeals and complaints, with status visible at each step.
4. Confirm exam attendance with a verifiable roster.
5. Enforce role-based access so each user sees only what they need.
6. Deliver the system as a deployable web application with documentation and tests.

### 1.4 Scope

SAATS covers assessment, attendance, submissions, appeals, complaints, notifications and audit. It does not cover fee payment, timetabling, admissions, or the integration with the university's existing student information system. Those are listed as future work in Chapter 7.

### 1.5 Methodology

The team worked iteratively. Requirements were drawn from the course brief, the database was designed before the interface, and each feature was built with tests. A dedicated review stage then audited security, data integrity and accessibility, and the audit findings were fixed and re-tested before the final release.

---

## Chapter 2: Problem Statement

### 2.1 The problem

Three problems recur in university assessment, and each one is hard to prove after the fact:

1. **Missing or incorrect marks.** A CA score entered on the wrong line, or not entered, is discovered late. There is no record of who entered what.
2. **Lost or unacknowledged work.** A submitted assignment cannot be proven to have arrived, because there is no receipt.
3. **Informal disputes.** Appeals and complaints are made in person or by letter. Their progress is invisible, and outcomes are not recorded.

### 2.2 Who is affected

Students bear most of the cost. Lecturers lose time on disputes that a clear record would settle. Administrators cannot answer questions about who changed a result without manual investigation.

### 2.3 Why existing approaches fall short

Spreadsheets have no audit trail, no access control and no workflow for disputes. Paper records cannot be searched or shared. Generic course-management systems often lack the grade-weighting, appeal and accountability features this problem needs.

### 2.4 Project aim

To build a system in which every academic record has an owner, a history, and a route to challenge it, and in which the system itself is designed to resist the most common ways such records are tampered with.

---

## Chapter 3: System Analysis

### 3.1 Stakeholders

| Stakeholder | Interest |
|---|---|
| Student | Accurate record, timely feedback, a fair route to challenge results |
| Lecturer | Efficient score entry, fair appeals process, clear course analytics |
| Invigilator | Reliable verification of students at examinations |
| Department administrator | Oversight, statistics, escalations, accountability |
| University management | Trustworthy records, reduced disputes, auditability |

### 3.2 Functional requirements

| ID | Requirement | Actor |
|---|---|---|
| FR-01 | Register as a student; sign in and out; reset a forgotten password by email | All |
| FR-02 | View dashboard with GPA, attendance, grades, deadlines and notifications | Student |
| FR-03 | Compute weighted totals (quiz 10%, assignment 10%, test 20%, exam 60%) and letter grades | System |
| FR-04 | Enter or change a score for an enrolled student; the student is notified | Lecturer |
| FR-05 | Record manual attendance by date; students see their percentage per course | Lecturer, Student |
| FR-06 | Start a time-limited QR attendance session; students check in by scanning | Lecturer, Student |
| FR-07 | Publish assignments with due dates; students upload work and receive a receipt | Lecturer, Student |
| FR-08 | Verify students for an exam and export the roster as CSV | Invigilator |
| FR-09 | File an appeal against a grade with optional evidence; receive a lecturer response; escalate | Student, Lecturer, Admin |
| FR-10 | Raise a categorised complaint; staff post updates and change its status | Student, Lecturer, Admin |
| FR-11 | Create accounts, courses and enrolments; enable or disable accounts | Admin |
| FR-12 | View platform statistics, analytics and the full audit log | Admin, Lecturer |
| FR-13 | Send email for grade entries, appeal decisions, complaint updates, password resets and reminders | System |
| FR-14 | Download a transcript as printable page or CSV | Student |

### 3.3 Non-functional requirements

| ID | Requirement | How it is addressed |
|---|---|---|
| NFR-01 | Security: resist injection, broken access control and session misuse | Parameterised SQL, role and ownership checks, revocable sessions (Chapter 4.6) |
| NFR-02 | Integrity: no silent change to a record | Audit log, append-only trigger, database constraints |
| NFR-03 | Usability: each role sees a focused interface | Role-based navigation and landing pages |
| NFR-04 | Accessibility and responsiveness | Responsive layout, dark and light themes, labelled form controls |
| NFR-05 | Maintainability | Typed code (TypeScript), route modules, schema under version control, documentation |
| NFR-06 | Deployability | Docker Compose for local use; Netlify, Render and Neon configuration for hosting |
| NFR-07 | Testability | 53 automated tests against a real database |

### 3.4 Use cases

Use case diagrams for each actor are in `Use_Case_Diagram.md`. The main scenarios are:

- **UC-1 Score entry.** Lecturer selects a course, chooses a student and component, enters a score. The system validates the score against the maximum, saves it, records before and after values in the audit log, and notifies the student.
- **UC-2 QR attendance.** Lecturer starts a session with a validity window. Students scan the code. The system checks that the session is live and the student is enrolled, records a single attendance mark for the day, and reports duplicates.
- **UC-3 Appeal.** Student files an appeal against a grade. Only one live appeal may exist per grade. The lecturer responds. The student may escalate. The administrator resolves escalations.
- **UC-4 Exam verification.** Invigilator selects the exam course, verifies each student's identity against the roster, and exports the verified list.

---

## Chapter 4: System Design

### 4.1 Architecture

SAATS uses a three-tier architecture:

1. **Presentation tier:** a React single-page application built with Vite and styled with Tailwind CSS. It calls the API with Axios and manages server state with TanStack Query.
2. **Application tier:** an Express 5 REST API in TypeScript. It authenticates each request, checks permissions, validates input with Zod, runs parameterised queries, writes audit entries, and sends notifications.
3. **Data tier:** PostgreSQL 16. Business rules that must hold regardless of which code path writes the data are enforced in the database: uniqueness, value ranges, foreign keys, the one-live-appeal rule, the lecturer rule, and the append-only audit trail.

The full diagrams, including deployment topology and the sign-in sequence, are in `System_Architecture.md`.

### 4.2 Technology choices

| Choice | Reason |
|---|---|
| React and Vite | Fast development, component reuse, strong ecosystem |
| TypeScript on both sides | Shared vocabulary for roles and statuses; catches errors before runtime |
| Express 5 | Mature, minimal, and well understood; the brief specifies a REST API using Express |
| PostgreSQL | Relational integrity, constraints and triggers, which the audit and rule requirements depend on |
| Zod | Single schema definition for validation with clear error messages |
| JSON Web Tokens with bcrypt | Stateless sessions with password hashing; the brief specifies both |
| Docker Compose | Reproducible local environment for the team and examiners |

### 4.3 Database design

The database is normalised to third normal form. It has **18 tables**, a set of CHECK constraints for allowed values, and 56 indexes. The full entity-relationship diagram and table-by-table notes are in `ER_Diagram.md`.

Key design decisions:

- **Role as an attribute, not a table.** Four fixed roles are enforced with a CHECK constraint on `users.role`. This keeps every authorisation check to one column read. The brief lists `roles` as an entity; the report and the diagram treat it as a logical entity for this reason.
- **Separate profile tables.** `students` and `lecturers` hold data that only those roles need, linked one-to-one to `users`.
- **Composite and natural keys where they fit.** `course_enrollments` uses the pair (student, course). `attendance` is unique per course, student and date, which is the rule the business needs.
- **Constraints that match business rules.** `grades.score` cannot exceed `max_score`. An appeal can only be live once per grade (partial unique index). A course can only be assigned to a lecturer (trigger).
- **Append-only audit.** The `audit_logs` table has a trigger that rejects updates and deletes. An auditor can rely on the history because the application cannot rewrite it.

### 4.4 API design

The API is organised by resource: `/api/auth`, `/api/courses`, `/api/grades`, `/api/attendance`, `/api/assignments`, `/api/appeals`, `/api/complaints`, `/api/analytics`, `/api/admin`, and others. It uses standard HTTP methods and status codes. It returns JSON with a consistent error shape. The complete list of 53 endpoints, generated from the source, is in `API_Documentation.md`.

### 4.5 User interface design

The interface uses one design system throughout: a deep navy and indigo palette with emerald accents, rounded cards with soft shadows, gradient highlights, and a light and dark theme. Each role has its own navigation and landing page. Loading uses skeleton placeholders, empty states explain what will appear and why, and errors offer a retry. Charts use Recharts with consistent colours.

Screen-by-screen guidance for users is in `User_Manual.md`. Screenshot locations are listed in Appendix A.

### 4.6 Security design

| Threat | Control |
|---|---|
| SQL injection | Every query uses parameterised placeholders. Injection payloads are tested. |
| Cross-site scripting | React escapes rendered output. The API returns JSON only. A Content Security Policy is set at the web tier. |
| Cross-site request forgery | Not applicable as designed: the API authenticates with a bearer token in a header, which browsers do not attach automatically. |
| Broken authentication | Passwords hashed with bcrypt (cost 12). Tokens are signed with HS256 and expire after 8 hours. |
| Session misuse | Each request checks the account in the database. Logout, password reset and disabling take effect at once. |
| Account enumeration | Sign-in takes the same time for unknown and known emails. Password-reset responses are identical. |
| Broken access control | Role checks on every route. Ownership checks: lecturers see only students they teach, students see only their own records and files. |
| Insecure file upload | Extension allow-list, 10 MB limit, file-signature check, random storage names, authorised download only. |
| Sensitive data exposure | Invigilators receive identity fields only. Errors are logged on the server and not returned in detail. |
| Brute force | Rate limit of 300 sign-in requests per 15 minutes per client IP. |
| Tampering with records | Audit log is append-only at database level. Grade and attendance changes store before and after values. |
| Unsafe redirects | Only same-site paths are accepted after sign-in. |
| Transport | HTTPS in deployment, HSTS, and frame and content-type protections. |

### 4.7 Known design trade-offs

- Tokens are stored in the browser's local storage. This is convenient but means a successful cross-site scripting attack could steal a token. The mitigation is the CSP and React's escaping. The stronger alternative, an HTTP-only cookie with CSRF protection, is recorded as future work.
- QR codes are valid for a time window rather than tied to a location. This keeps the flow simple for lecture halls, and the one-check-in-per-day rule limits the benefit of sharing a code.

---

## Chapter 5: Implementation

### 5.1 Project structure

```
saats/
├── backend/            Express API (TypeScript)
│   ├── src/routes/     auth, academic, extended, admin modules
│   ├── src/jobs/       scheduled reminders
│   └── tests/          unit, integration, regression and app tests
├── frontend/           React application (TypeScript)
│   └── src/pages/      screens grouped by role, plus About
├── db/                 schema.sql and migrations
├── docs/               this documentation set
├── scripts/            documentation generator
├── docker-compose.yml  local environment
├── netlify.toml        frontend hosting
└── render.yaml         backend hosting
```

### 5.2 Key modules

- **Authentication and session control** (`backend/src/auth.ts`). Signs and verifies tokens, re-checks accounts on each request, and writes audit entries.
- **Academic records** (`backend/src/routes/academic.ts`). Grades, attendance, assignments, submissions, appeals, complaints and notifications, with ownership checks.
- **Assessment extensions** (`backend/src/routes/extended.ts`). Rosters, QR sessions, exam verification, analytics, transcripts and evidence downloads.
- **Administration** (`backend/src/routes/admin.ts`). Accounts, courses, statistics and the audit viewer.
- **Reminder job** (`backend/src/jobs/reminders.ts`). Hourly, sends one reminder per student per assignment per day.
- **Notifications** (`backend/src/notify.ts`). Writes an in-app notification and sends email when SMTP is configured.
- **Interface** (`frontend/src/`). Role-based shell, guards, charts, the QR scanner, and the About page.

### 5.3 Implementation highlights

**Grade weighting.** Each component's percentage is multiplied by its weight, and the sum gives the weighted total. The letter grade and grade points come from fixed bands. GPA is the credit-weighted average of grade points. The bands are covered by unit tests at every boundary.

**QR attendance.** A lecturer creates a session with a random 128-bit token and an expiry time. The QR code encodes a link containing the token. A student who scans it is checked against the live session and their enrolment. The attendance row is inserted with `ON CONFLICT DO NOTHING`, so a second scan on the same day reports "already recorded" rather than creating a duplicate.

**Appeal lifecycle.** Filing checks that the grade belongs to the student and that no live appeal exists. The database also enforces this with a partial unique index, which closes the race between two simultaneous submissions. The lecturer responds with a status. The student may escalate from submitted, under review or rejected. The administrator resolves escalations.

**Audit trail.** Each consequential action calls one audit function, which records the actor, action, entity, identifier, a JSON detail object and IP address. Grade and attendance changes store the previous and new values. The table cannot be modified after insertion.

**Session revocation.** The token carries the user identifier and a version number. The user's current version and status are read from the database on each request. Logout and password reset increment the version, and disabling sets the status to inactive. Any token issued before the change is refused.

### 5.4 Challenges and how they were resolved

| Challenge | Resolution |
|---|---|
| A complete role model with ownership rules is easy to get subtly wrong | Route-level role checks plus ownership checks in the query or a helper; regression tests for each rule |
| Stateless tokens could not be revoked | Version number and account check on each request (Section 5.3) |
| Duplicate appeals could be submitted at the same moment | Partial unique index in the database, in addition to the application check |
| Audit history could be edited by a code path or by a database user | Append-only trigger on `audit_logs` |
| Bad input reached the database and produced server errors | Zod validation plus mapping of database input errors to 400 responses |
| Uploads could hide executable content behind a document extension | File-signature check on the first bytes, not just the name |
| Dashboard showed charts that were hard to read in dark mode | Shared chart palette and explicit axis and tooltip styling |

### 5.5 Build and environment

The frontend builds to static files with `vite build`. The backend runs with `tsx` in production and is started with `npx tsx src/index.ts`. Local development uses Docker Compose or the commands in `User_Manual.md` and `Deployment_Guide.md`.

---

## Chapter 6: Testing

The testing strategy has four layers. Details, results and limitations are in `Testing_Report.md`.

| Layer | Count | Purpose |
|---|---|---|
| Unit | 12 | Grade bands at every boundary |
| Application | 6 | Health check, access guard, forged tokens, validation |
| Integration | 22 | Full workflows against a seeded PostgreSQL database |
| Regression | 13 | One test per security or integrity finding from the audit |
| **Total** | **53** | All passing on the release build |

Before the release, an audit found 13 issues that the regression tests described. Those tests were written first and confirmed to fail against the earlier code. After the fixes, all 53 tests pass.

The release was also checked by live probes against the running API. Each probe reproduced one finding before the fix and confirmed the fix afterwards.

---

## Chapter 7: Conclusion

### 7.1 What was achieved

SAATS delivers the core requirements in the brief: four roles with separate interfaces, a normalised relational database with more than four related tables, a REST API built on Express, AJAX updates through Axios and TanStack Query, and responsive design. Security is designed in rather than added later. It includes parameterised queries, role and ownership checks, revocable sessions, validated uploads and an append-only audit trail. The project includes Swagger documentation, Docker configuration, scheduled reminder emails, and an automated test suite.

The most useful outcome is the accountability model. A student who disputes a score can see the grade history, file an appeal, and follow its progress. An administrator can see who changed what.

### 7.2 Limitations

- Email delivery depends on an external SMTP provider. Without one, messages are logged rather than sent.
- Uploaded files are stored on local disk. On hosted platforms with ephemeral storage they are lost when the service restarts.
- The frontend has no automated tests. Its behaviour is checked by type checking, a production build, and manual review.
- Accessibility has been reviewed in code, not with a screen reader or an automated audit tool.
- The system has not been used by real students or staff, so usability findings are based on design review rather than observation.
- Tokens are held in browser storage. The stronger alternative is documented in Section 4.7.

### 7.3 Future work

- Move session tokens to HTTP-only cookies with CSRF protection.
- Store uploads in object storage with virus scanning.
- Add bulk grade import from spreadsheets.
- Add student announcements and an attendance report export.
- Integrate with the university's student information system.
- Add frontend end-to-end tests with a browser automation tool.
- Replace the in-process reminder job with a scheduled worker that is safe across multiple instances.

---

## Appendix A: Screenshot list

Screenshots are to be captured from the deployed or local application and inserted at the locations below. The team should use a consistent browser window size and the seeded demo accounts in `Demo_Accounts.md`.

| Figure | Screen | Capture from | Suggested file |
|---|---|---|---|
| 1 | Sign-in page | `/login` | `docs/screenshots/01-login.png` |
| 2 | Student dashboard | Student account, `/` | `docs/screenshots/02-student-dashboard.png` |
| 3 | Grades with weighted totals | Student, Records → Grades | `docs/screenshots/03-grades.png` |
| 4 | QR attendance check-in | Student, Scan QR | `docs/screenshots/04-qr-scan.png` |
| 5 | Lecturer course hub, roster and grade grid | Lecturer, My courses | `docs/screenshots/05-lecturer-roster.png` |
| 6 | Lecturer live QR session | Lecturer, Attendance & QR | `docs/screenshots/06-live-qr.png` |
| 7 | Appeal review | Lecturer, Reviews | `docs/screenshots/07-appeal-review.png` |
| 8 | Invigilator exam check-in | Invigilator, Exam check-in | `docs/screenshots/08-invigilator.png` |
| 9 | Administrator overview charts | Admin, Overview | `docs/screenshots/09-admin-overview.png` |
| 10 | Audit log | Admin, Audit log | `docs/screenshots/10-audit-log.png` |
| 11 | About page | `/about` | `docs/screenshots/11-about.png` |
| 12 | Mobile view of the dashboard | Browser at 390 px width | `docs/screenshots/12-mobile.png` |

*Status: not yet captured. The screenshot files do not exist in the repository yet; add them before the report is printed.*

## Appendix B: Related documents

- `System_Architecture.md`: component, sequence and deployment diagrams
- `ER_Diagram.md` and `ER_Diagram.mmd`: entity-relationship diagram
- `Use_Case_Diagram.md`: use cases for each actor
- `API_Documentation.md`: all endpoints with access rules
- `Testing_Report.md`: test inventory, results and probes
- `User_Manual.md`: step-by-step use for each role
- `Deployment_Guide.md`: Neon, Render and Netlify setup
- `Demo_Accounts.md`: accounts for demonstration
- `Presentation_Notes.md`: talk track and likely questions
