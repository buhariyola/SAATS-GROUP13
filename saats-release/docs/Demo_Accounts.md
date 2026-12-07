# Demo Accounts

These accounts are created by `npm run seed` and are intended only for demonstration and marking.

| Role | Name | Email | Password | Matric or staff number | Good for |
|---|---|---|---|---|---|
| Student | Buhari Dalhatu | `buhari@saats.test` | `Password123!` | UG22CSC1043 | Dashboard, grades, QR check-in, appeals, transcript |
| Student | Charles Udechukwu | `charles@saats.test` | `Password123!` | UG22CSC1044 | Second student for access-control demonstrations |
| Student | Anas Abdullahi | `anas@saats.test` | `Password123!` | UG22CSC1016 | Additional student data |
| Student | Sadiya Abdulkarim Suraj | `sadiya@saats.test` | `Password123!` | UG22CSC2096 | Additional student data |
| Student | Imrana Haruna Abdullah | `imrana@saats.test` | `Password123!` | UG22CSC1018 | Additional student data |
| Lecturer | Dr. Aisha Bello | `lecturer@saats.test` | `Password123!` | STF/CS/001 | Grade entry, QR sessions, analytics, reviews |
| Invigilator | Mr. Yusuf Ibrahim | `invigilator@saats.test` | `Password123!` | (none) | Exam check-in and roster export |
| Administrator | Department Administrator | `admin@saats.test` | `Password123!` | (none) | Overview, accounts, courses, audit log |

## Seeded data

- Department: Computer Science
- Courses: CSC301 Software Engineering (3 units), CSC305 Database Systems (3 units), CSC311 Operating Systems (2 units), all taught by the lecturer account
- Every sample student is enrolled in all three courses
- Each student has quiz, assignment, test and exam scores, and five attendance sessions per course
- One assignment, *Requirements Specification Report*, due in two days
- One exam verification already recorded for Buhari Dalhatu in CSC305

## Important

- Use these accounts for the demonstration only.
- The public deployment shares these passwords with anyone who reads this file. Before submitting the project for public access, either change the passwords or disable these accounts from the administrator's **Users** tab.
- Create a real administrator account for ongoing use, and disable the demo accounts afterwards.
