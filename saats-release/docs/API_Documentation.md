# SAATS API Documentation

The SAATS REST API is built on Express 5 and returns JSON. Interactive documentation is served at `/api/docs` (Swagger UI) when the API is running. This page lists every endpoint, generated from the route source by `scripts/gen-api-docs.py`, so access rules here match the code.

## Conventions

- **Base URL:** `https://<api-host>/api` (in deployment, the frontend proxies `/api` to the Render service).
- **Authentication:** send `Authorization: Bearer <token>`. Tokens are issued by `POST /api/auth/login` or `POST /api/auth/register` and expire after 8 hours.
- **Session validity:** every authenticated request re-checks the account. Logout, password reset and account disabling take effect immediately.
- **Content types:** JSON for most endpoints. File uploads use `multipart/form-data` (`file` for submissions, `evidence` for appeals).
- **Validation errors (400):** `{ "error": "Validation failed", "issues": [{ "path": "...", "message": "..." }] }`
- **Other error shape:** `{ "error": "message" }`
- **Status codes:** 200 success, 201 created, 204 no content, 400 invalid input, 401 not signed in or session revoked, 403 signed in but not allowed, 404 not found, 409 conflict (duplicate), 413 file too large, 429 rate limited (sign-in), 500 unexpected server error.
- **Rate limit:** `/api/auth/*` allows 300 requests per 15 minutes per client IP.
- **Pagination:** not implemented. Audit log returns up to 500 rows (`?limit=`). Lists return all matching rows.
- **Downloads:** CSV exports and file downloads are returned with `Content-Disposition: attachment`.

## Endpoints

Access column: *Public* requires no token. *Any signed-in user* requires a valid token. Role names require a token belonging to that role.

| Method | Path | Access | Defined in |
|---|---|---|---|
| `GET` | `/api/admin/audit` | Administrator | `admin.ts` |
| `GET` | `/api/admin/complaints` | Administrator | `admin.ts` |
| `GET` | `/api/admin/courses` | Administrator | `admin.ts` |
| `POST` | `/api/admin/courses` | Administrator | `admin.ts` |
| `GET` | `/api/admin/stats` | Administrator | `admin.ts` |
| `GET` | `/api/admin/users` | Administrator | `admin.ts` |
| `POST` | `/api/admin/users` | Administrator | `admin.ts` |
| `PATCH` | `/api/admin/users/:id` | Administrator | `admin.ts` |
| `GET` | `/api/analytics/course/:id` | Lecturer, Admin | `extended.ts` |
| `GET` | `/api/analytics/overview` | Admin | `extended.ts` |
| `POST` | `/api/appeals` | Student | `academic.ts` |
| `PATCH` | `/api/appeals/:id` | Lecturer, Admin | `academic.ts` |
| `POST` | `/api/appeals/:id/escalate` | Student | `academic.ts` |
| `GET` | `/api/appeals/:id/evidence` | Student, Lecturer, Admin | `extended.ts` |
| `GET` | `/api/appeals/me` | Student | `academic.ts` |
| `GET` | `/api/appeals/review` | Lecturer, Admin | `academic.ts` |
| `POST` | `/api/assignments` | Lecturer, Admin | `academic.ts` |
| `GET` | `/api/assignments/:id/submissions` | Lecturer, Admin | `extended.ts` |
| `POST` | `/api/assignments/:id/submissions` | Student | `academic.ts` |
| `GET` | `/api/assignments/me` | Student | `extended.ts` |
| `POST` | `/api/attendance` | Lecturer, Admin | `academic.ts` |
| `POST` | `/api/attendance/check-in` | Student | `extended.ts` |
| `GET` | `/api/attendance/me` | Student | `academic.ts` |
| `GET` | `/api/attendance/sessions` | Lecturer, Admin | `extended.ts` |
| `POST` | `/api/attendance/sessions` | Lecturer, Admin | `extended.ts` |
| `POST` | `/api/auth/forgot-password` | Public | `auth.ts` |
| `POST` | `/api/auth/login` | Public | `auth.ts` |
| `POST` | `/api/auth/logout` | Any signed-in user | `auth.ts` |
| `GET` | `/api/auth/me` | Any signed-in user | `auth.ts` |
| `POST` | `/api/auth/register` | Public | `auth.ts` |
| `POST` | `/api/auth/reset-password` | Public | `auth.ts` |
| `GET` | `/api/complaints` | Lecturer, Admin | `extended.ts` |
| `POST` | `/api/complaints` | Student | `academic.ts` |
| `GET` | `/api/complaints/:id` | Student, Lecturer, Admin | `academic.ts` |
| `POST` | `/api/complaints/:id/updates` | Lecturer, Admin | `academic.ts` |
| `GET` | `/api/complaints/me` | Student | `academic.ts` |
| `GET` | `/api/courses` | Any signed-in user | `academic.ts` |
| `GET` | `/api/courses/:id/assignments` | Lecturer, Admin, Student | `extended.ts` |
| `POST` | `/api/courses/:id/enrollments` | Lecturer, Admin | `extended.ts` |
| `GET` | `/api/courses/:id/students` | Lecturer, Invigilator, Admin | `extended.ts` |
| `GET` | `/api/dashboard/student` | Student | `academic.ts` |
| `GET` | `/api/departments` | Public | `extended.ts` |
| `GET` | `/api/exam-attendance` | Invigilator, Admin, Lecturer | `extended.ts` |
| `POST` | `/api/exam-attendance` | Invigilator, Admin | `academic.ts` |
| `GET` | `/api/exam-attendance/export` | Invigilator, Admin, Lecturer | `academic.ts` |
| `POST` | `/api/grades` | Lecturer, Admin | `academic.ts` |
| `GET` | `/api/grades/me` | Student | `academic.ts` |
| `POST` | `/api/notifications/:id/read` | Any signed-in user | `academic.ts` |
| `GET` | `/api/notifications/me` | Any signed-in user | `academic.ts` |
| `GET` | `/api/reports/transcript/me` | Student | `extended.ts` |
| `GET` | `/api/reports/transcript/me.csv` | Student | `extended.ts` |
| `GET` | `/api/submissions/:id/download` | Any signed-in user | `academic.ts` |
| `GET` | `/api/submissions/me` | Student | `academic.ts` |

## Examples

```bash
# Sign in
curl -X POST https://<api>/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"buhari@saats.test","password":"Password123!"}'

# Record a score (lecturer)
curl -X POST https://<api>/api/grades \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"courseId":1,"studentId":4,"component":"quiz","score":8,"maxScore":10}'

# Submit an assignment (student)
curl -X POST https://<api>/api/assignments/1/submissions \
  -H "Authorization: Bearer $TOKEN" -F "file=@report.pdf"
```

## Error handling

Database errors caused by bad input (invalid types, numeric overflow, check or not-null violations) are returned as 400 with a generic message. Internal details are logged on the server and never returned to the client.

