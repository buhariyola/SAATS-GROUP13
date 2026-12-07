# User Manual

This manual explains how to use SAATS in each role. Screens are described by name and location; screenshot placeholders are listed in the Project Report, Appendix A.

## 1. Getting started

1. Open the SAATS address in a modern browser (Chrome, Edge, Firefox or Safari).
2. Choose **Sign in**. Enter your email and password.
3. You land on the page for your role. The left sidebar on a computer, or the scrolling bar on a phone, shows the pages you can use.

**Forgotten your password?** Choose *Forgot password?* on the sign-in page, enter your email, and follow the link in the message. The link expires after 30 minutes and works once. Signing in again is then required on all devices.

**New student?** Choose *Create student account*, fill in your name, email, matric number, level and department, and choose a password of at least 8 characters. Staff accounts are created by the administrator.

**Theme.** Use the moon or sun button in the sidebar to switch between dark and light themes. Your choice is remembered on that device.

**About.** The *About SAATS* link in the sidebar, or on the sign-in page, describes the system and the project team.

## 2. Student

### Dashboard
Shows your GPA, attendance percentage, active appeals and open complaints, a chart of weighted totals by course, upcoming deadlines, courses and notifications. Choose **Mark read** to clear a notification.

### Records
- **Grades:** each course with its letter grade, every component's score, and the weighted total out of 100.
- **Attendance:** percentage per course, shown as a chart and a table. Below 75% is highlighted.
- **Appeals:** choose a grade component, explain your reason in at least 20 characters, optionally attach evidence (PDF, DOCX, PNG or JPG up to 10 MB), and submit. Your lecturer is notified. You can download your evidence, and **Escalate to department** sends the appeal to the administrator if you are not satisfied.
- **Complaints:** choose a category, write a subject and a description, and submit. Staff updates appear on the complaint with its status.

### Assignments
Each assignment shows its due date and a status badge (Open, Due soon or Closed). Choose a file and press **Submit**. You receive a receipt code such as `SAATS-1A2B3C4D`. Keep it: the receipts list shows every submission with its time, and a late submission is marked.

### Scan QR (attendance)
1. Ask your lecturer to start a QR session.
2. Open **Scan QR** and choose **Open camera**. Allow camera access when your browser asks.
3. Point the camera at the code. You are marked present, and the screen confirms the course.
4. If the camera does not work, paste the link or code into *Enter code manually* and press **Check in**.

A code can be used once per day per course. A second scan reports that attendance is already recorded. An expired code is refused.

### Transcript
Shows every course, its units, total and grade, and your GPA, with a printable layout. **Print** opens the browser print dialog. **CSV** downloads the same data as a spreadsheet file.

## 3. Lecturer

### My courses
Choose a course at the top right. Five tabs are available.

**Roster & grades.** Record a score by choosing the student, component (quiz 10%, assignment 10%, test 20%, exam 60%), score and maximum. The student is notified. The grade grid below shows every student's scores and attendance percentage. Every change is recorded in the audit log.

**Attendance & QR.**
- *Manual attendance:* choose the date, then press Present, Late or Absent beside each student.
- *Live QR check-in:* enter how many minutes the code should last and press **Start QR session**. Display the QR code to the class. Recent sessions show how many students checked in. A live session shows a green badge.

**Assignments.** Publish an assignment with a title, due date and maximum score; enrolled students see it immediately. Choose an assignment in the list to see submissions, with each student's receipt code, and download any file.

**Analytics.** Enrolled and graded counts, attendance rate, submissions against tasks, a grade distribution chart and average percentage by component.

**Enrolment.** Paste matric numbers separated by commas or new lines and press **Enrol**. The result lists any numbers that do not match a student.

### Reviews
- **Grade appeals:** each open appeal shows the reason, the student's score and any evidence. Choose a decision (under review, resolved or rejected), write a response to the student, and press **Save**. The student is notified.
- **Complaints:** for complaints from students you teach, post an update and optionally change the status to in progress, resolved or closed.

You can only see and act on students enrolled in your courses.

## 4. Invigilator

### Exam check-in
1. Choose the course at the top.
2. The student list shows name, matric number and level. Search by matric number or name.
3. When a student presents their identity, press **Verify & check in**. A verified student shows a green badge.
4. The counter at the top shows verified against enrolled students.
5. **Export CSV** downloads the verified roster for the exam file.

You see identity fields only. Grades and attendance are not shown to invigilators.

## 5. Administrator

### Overview
Key figures for users, courses, attendance and open appeals, with charts for complaints by category, appeals by status, and submissions over the last 14 days.

### Users
- **Create account:** choose a role. Lecturers need a staff number. Students need a matric number and level. Enter a temporary password of at least 8 characters, then ask the person to change it through the password reset link.
- **Disable / Enable:** a disabled account cannot sign in, and any session it already has stops working on its next request. You cannot disable your own account.

### Courses
Create a course with a code, title, units, semester and optional lecturer. Lecturers then enrol students from their own course page.

### Audit log
Every sign-in, failed sign-in, grade or attendance change (with previous and new values), appeal and complaint action, enrolment and account change is listed with time, actor and IP address. Use the filter box to search by person, action or record. The log cannot be edited or deleted.

## 6. Troubleshooting

| Problem | What to do |
|---|---|
| "Session is no longer valid" | Sign in again. Your session ended, or your account was changed. |
| Sign-in says too many attempts | Wait 15 minutes, or ask the administrator. |
| Camera does not start on a phone | Use the HTTPS address and allow camera access in the browser settings. Use manual code entry as a fallback. |
| "This QR code is invalid or has expired" | Ask the lecturer to show the current code. |
| "File content does not match its extension" | Export the document again as a real PDF, DOCX or image. Renamed files are rejected. |
| The page shows "cannot be reached" | Check your connection and press Retry. If it continues, the service may be starting up after a period of inactivity; wait a minute and retry. |
| No emails arrive | Check your spam folder. Email requires the administrator to configure the mail provider. |
