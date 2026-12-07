# Testing Report

## 1. Summary

| Metric | Result |
|---|---|
| Automated tests | **53 tests**, all passing |
| Test files | 4 (`app`, `unit`, `integration`, `regression`) |
| Runner | Vitest 2 with Supertest for HTTP |
| Database used by tests | PostgreSQL 16, seeded with `npm run seed` |
| Repeat runs | Passed on repeated runs during development; integration tests reset their own daily state |
| Type checks | Backend and frontend compile with `tsc --noEmit` and no errors |
| Production build | Frontend `vite build` succeeds |
| Live probes | Run against the running API before and after the security fixes |

## 2. How to run

```bash
cd backend
export DATABASE_URL=postgres://USER:PASS@localhost:5432/saats
export JWT_SECRET=any-value-for-local-testing
npm run seed      # integration tests expect seeded accounts and courses
npm test
```

Unit and application tests run without a database. Integration and regression tests are skipped when `DATABASE_URL` is not set.

## 3. Test inventory

### 3.1 Unit tests (12)

`tests/unit.test.ts` checks the grade-band function at every boundary: 100, 70, 69.9, 60, 59.9, 50, 49.9, 45, 44.9, 40, 39.9 and 0, with the expected letter and grade points.

### 3.2 Application tests (6)

`tests/app.test.ts` checks the health endpoint, the authentication guard on protected routes (no token and a forged token), the admin area without a token, and input validation on registration and login.

### 3.3 Integration tests (22)

`tests/integration.test.ts` runs complete workflows against the seeded database:

| Area | Tests | What is checked |
|---|---|---|
| Security | 4 | SQL injection in login email and password; student blocked from admin; lecturer blocked from overview |
| Grades | 4 | Lecturer records a score and an audit entry is written; score above maximum rejected; lecturer cannot grade another lecturer's course; student sees weighted total |
| QR attendance | 3 | Check-in recorded once with duplicate reported; unknown token rejected; expired token rejected |
| Exams | 1 | Invigilator check-in and CSV export |
| Assignments | 2 | Upload returns a receipt and download is limited to the owner; disallowed file type rejected |
| Appeals | 1 | Full lifecycle: file, duplicate blocked, lecturer response, escalation, resolution |
| Complaints | 1 | Student files; staff sees and updates; student sees the update |
| Analytics and reports | 3 | Course analytics with six bands; admin overview; transcript CSV |
| Administration | 3 | Enrolment reports unknown matric numbers; disabled account cannot sign in; admin creates a course |

### 3.4 Regression tests (13)

`tests/regression.test.ts` contains one test per finding from the security audit. Each test was written to fail against the earlier code, and all pass in the release.

| Test | Finding | Expected result |
|---|---|---|
| F1a | Token survives logout | 401 after logout |
| F1b | Disabled account keeps access | 401 after disabling |
| F1c | Password reset leaves old sessions valid | 401 after reset |
| F2a | Lecturer reads complaint from a student they do not teach | 403 |
| F2b | Lecturer posts update to that complaint | 403 |
| F3 | Invigilator sees grades in the roster | roster has no grades or attendance fields |
| F4a | Non-numeric ID causes a server error | 400 |
| F4b | Negative audit page size causes a server error | handled, not 500 |
| F4c | Score overflow causes a server error | 400 |
| F5 | HTML file named `.pdf` accepted | 400 |
| F6a | Second live appeal for one grade accepted by the database | rejected |
| F6b | Audit log row can be updated | rejected |
| F6c | Non-lecturer assigned as course lecturer | rejected |

## 4. Live probes

The probes were run against the running API and database. They are reproducible with the commands in the audit notes.

| Probe | Before fixes | After fixes |
|---|---|---|
| Token after disabling the account | 200 | 401 |
| Token after logout | 200 | 401 |
| Unlinked lecturer reads complaint | 200 | 403 |
| Unlinked lecturer posts update | 201 | 403 |
| Invigilator roster includes grades | yes | no |
| Non-numeric ID | 500 | 400 |
| Score 1000 of 1000 | 500 | 400 |
| HTML disguised as PDF | 201 | 400 |
| Real PDF still accepted | 201 | 201 |
| Foreign-key columns without index | 18 | 0 |
| Sign-in response time: real account vs unknown email | 296 ms vs 4 ms | 283 ms vs 268 ms |

The sign-in timing result shows the difference between the two cases has closed to within normal variation.

## 5. Security testing

- **Injection:** payloads in login fields are rejected. All queries are parameterised.
- **Access control:** role and ownership rules are tested for each sensitive route. Ownership failures were the most serious findings and are now covered by regression tests.
- **Session control:** logout, disabling and password reset are each tested.
- **Input validation:** malformed IDs, out-of-range numbers, unsupported file types and disguised files are tested.
- **Headers:** HSTS, `X-Content-Type-Options` and `X-Frame-Options` are present on API responses. The Content Security Policy is set at the web tier.

## 6. Not yet tested

These gaps are known and are listed honestly for the examiners:

- **Frontend unit and component tests.** None exist. The interface is checked by type checking, the production build and manual review.
- **Browser end-to-end tests.** No automated browser run. Screens were not inspected in a browser by the automated process; this should be done manually before the demonstration.
- **Accessibility audit.** Not run with an automated tool or a screen reader.
- **Mobile devices.** Responsive layout is designed in, but has not been checked on physical phones.
- **Load and performance.** Not measured.
- **Email delivery.** Reminder and notification emails are tested through the logging fallback when SMTP is not configured. A live SMTP test has not been run.
- **Reminder job.** The hourly job is not covered by a test.
- **Docker Compose and hosted deployment.** Configuration exists, but the full stack has not been started end to end from a clean machine in this review.

## 7. Defects found and fixed

The full list is in the audit report accompanying the release. The most significant were:

1. Sessions remained valid after logout, disabling and password reset.
2. Lecturers could read and write complaints from students they do not teach.
3. Invigilators could see grades and attendance.
4. Malformed input caused server errors instead of validation errors.
5. Uploads were accepted based on file name alone.
6. The audit trail could be edited, two live appeals could coexist for one grade, and a course could be assigned to a non-lecturer.

Each was reproduced first, fixed, and then covered by a regression test.

## 8. Quality assessment

The automated suite is strongest where risk is highest: authorisation, data integrity, and input handling. It is weakest on the frontend, where the only checks are compilation and a successful build. The team recommends adding browser tests for the three most important flows (sign-in, grade entry, QR check-in) before any real deployment.
