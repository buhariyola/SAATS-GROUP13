# Presentation Notes

Target length: 12 minutes for the talk and demonstration, plus 5 minutes for questions. Practise the demonstration on the deployed site, not only on localhost.

## 1. Introduction script (about 90 seconds)

> Good morning. We are Group 13, and our project is the Student Academic Accountability and Transparency System, SAATS.
>
> The problem is simple to describe. A student finds out that a CA mark is missing, or that attendance is wrong, or that an assignment disappeared, usually after it is too late to fix it. Records live on paper or in spreadsheets, and nobody can show who changed what.
>
> SAATS puts every score, attendance mark, submission, appeal and complaint into one system. Each change is recorded with who made it, when, and what the previous value was. Students can see their record and challenge it. Staff see what they need. Administrators can audit everything.
>
> We built it as a React frontend, an Express API in TypeScript, and PostgreSQL. It has four roles, 53 automated tests, and it is deployed on Netlify, Render and Neon.

Introduce the team by name at this point.

## 2. Demo flow (about 6 minutes)

Use the accounts in `Demo_Accounts.md`. Have two browser windows or one normal window and one private window ready so that you can switch roles quickly.

1. **Sign-in and About (30 s).** Open the sign-in page. Mention the role-based landing pages. Show the About page briefly.
2. **Lecturer enters a score (90 s).** Sign in as the lecturer. Open *My courses*, choose CSC301, go to *Roster & grades*. Record a quiz score for Buhari. Point out the notification and the audit entry.
3. **Student sees it (60 s).** Sign in as Buhari in the private window. Show the dashboard, the grade breakdown and the weighted total. Mention that the score just entered is visible without any further action.
4. **QR attendance (90 s).** As the lecturer, open *Attendance & QR*, start a session for three minutes, and display the QR code on screen. As Buhari, open *Scan QR*, and check in. Show the duplicate message if time allows.
5. **Appeal (90 s).** As Buhari, open *Records → Appeals* and file an appeal on a grade with a reason. As the lecturer, open *Reviews*, respond, and save. Back as Buhari, show the status changing.
6. **Invigilator (45 s).** Sign in as the invigilator. Verify a student and export the CSV. Point out that grades are not visible.
7. **Administrator and audit (60 s).** Sign in as the admin. Show the overview charts. Open the audit log, filter for the grade change from step 2, and show the before and after values.
8. **Access control (30 s, optional but strong).** As the admin, disable a test account. Show that a session already open on that account stops working on the next click.

## 3. Key features to name

- Weighted grading with letter grades and GPA
- QR attendance with expiry and duplicate detection
- Assignment receipts and late flags
- Appeals with evidence, escalation and status tracking
- Complaints with a visible history
- Append-only audit trail with before and after values
- Four roles with ownership checks (a lecturer sees only their own students)
- Scheduled reminder emails
- Automated tests, Swagger documentation, Docker, and a hosted deployment

## 4. Likely examiner questions and suggested answers

**Q: Why did you choose PostgreSQL rather than MongoDB?**
Records have strong relationships: a student is enrolled in courses, a course has assignments, a grade belongs to a student and a course. Constraints such as "a score cannot exceed its maximum" and "one live appeal per grade" should be enforced by the database itself, not left to application code. PostgreSQL does that well and supports triggers for the audit rules.

**Q: How do you stop a lecturer from changing another lecturer's grades?**
Every grade route checks that the course belongs to the signed-in lecturer before anything is written. The database also enforces that a course's lecturer must be a registered lecturer. We tested this with a regression test that tries to grade another lecturer's course and expects a refusal.

**Q: What happens if someone changes a grade and then denies it?**
Each change writes an audit entry with the acting user, the time, the IP address, and the previous and new values. The audit table is append-only: a database trigger rejects any update or delete. Administrators can read it, and nobody can edit it.

**Q: How do you protect against SQL injection?**
Every query passes values as parameters, never as text joined into the SQL. We also tested login with injection payloads, and they are rejected.

**Q: Your tokens are stored in local storage. Isn't that a risk?**
Yes, it is a known trade-off. If a cross-site scripting bug existed, a token could be stolen. We mitigate that with React's escaping, a strict Content Security Policy, and short token lifetimes of eight hours, and sessions are revocable. The stronger design is an HTTP-only cookie with a CSRF token, and that is the first item in our future work.

**Q: Can a student who is disabled still use the system?**
No. Every request checks the account in the database. A disabled account, a logged-out session or a changed password stops the token working immediately. We have a regression test for each.

**Q: How do you know the QR code can't be shared?**
It can be shared within its time window, and we say so. The protection is that a student can check in only once per day per course, the code expires, and the student must be enrolled. Location and device binding would be stronger and are listed as future work.

**Q: Why are there no roles table in the database?**
Roles are fixed at four and are enforced by a CHECK constraint on the user table. Every permission check reads that column directly. A roles table would be sensible if roles needed to be created by administrators, and we note that in the report.

**Q: What does the audit log cost in performance?**
One insert per consequential action. The grade and attendance flows add one indexed write each. We have not run a load test, which we acknowledge as a limitation.

**Q: How would you scale this?**
The API is stateless apart from the database, so more instances can run behind a load balancer. The reminder job currently runs inside each instance, and we would move it to a scheduled worker so it runs once. Uploads would move from local disk to object storage.

**Q: What is not finished?**
Be direct. We did not add a frontend browser test suite, a student announcements feature, bulk grade import, or an attendance report export. We also did not run a formal usability study. Those are listed in the report.

**Q: Did you use AI tools?**
Be honest about what the team used and how. Explain which parts were designed and checked by the team, and how the tests verify the behaviour.

**Q: Why use Netlify, Render and Neon?**
They offer free tiers for student projects, HTTPS by default, automatic deployment from Git, and managed PostgreSQL. Netlify forwards API calls to Render so the browser sees one origin. The trade-off is that free Render services sleep when idle and free storage is temporary.

## 5. Closing (30 seconds)

> SAATS shows that academic records can be both easy to use and accountable. Students can see and challenge their record. Staff do their work with less friction. Administrators can answer the question "who changed this?" in one search. Thank you. We are happy to take questions and to show any part of the system in more detail.
