# Use Case Diagrams

These diagrams show what each actor can do. Mermaid does not have a native use-case notation, so actors are drawn on the left, use cases in the boxes on the right, and `include`-style steps are shown as arrows.

## Overview: all actors

```mermaid
flowchart LR
    Student(["Student"])
    Lecturer(["Lecturer"])
    Invig(["Invigilator"])
    Admin(["Administrator"])
    Auth(["Authentication service"])

    subgraph SAATS["SAATS use cases"]
        UC1["Sign in, sign out, reset password"]
        UC2["View dashboard and transcript"]
        UC3["Submit assignment and get receipt"]
        UC4["Scan attendance QR code"]
        UC5["File appeal with evidence"]
        UC6["Raise complaint and track it"]
        UC7["Enter scores and attendance"]
        UC8["Start QR session and publish assignments"]
        UC9["Review appeals and respond"]
        UC10["Respond to complaints"]
        UC11["Verify students for exams and export roster"]
        UC12["Manage accounts and courses"]
        UC13["Resolve escalated appeals"]
        UC14["View analytics and audit log"]
    end

    Student --> UC1
    Student --> UC2
    Student --> UC3
    Student --> UC4
    Student --> UC5
    Student --> UC6
    Lecturer --> UC1
    Lecturer --> UC7
    Lecturer --> UC8
    Lecturer --> UC9
    Lecturer --> UC10
    Lecturer --> UC14
    Invig --> UC1
    Invig --> UC11
    Admin --> UC1
    Admin --> UC12
    Admin --> UC13
    Admin --> UC14
    Admin --> UC9
    UC1 -.-> Auth
    UC5 -.->|"escalate"| UC13
```

## Student

```mermaid
flowchart LR
    S(["Student"])
    subgraph Student_UC["Student use cases"]
        A["View grades and GPA"]
        B["View attendance percentage"]
        C["Submit assignment"]
        D["View receipts and history"]
        E["Scan QR code"]
        F["File grade appeal"]
        G["Escalate appeal"]
        H["Raise complaint"]
        I["Track complaint updates"]
        J["Download transcript"]
        K["Receive notifications and reminders"]
    end
    S --> A & B & C & D & E & F & G & H & I & J & K
    C -.->|"include"| D
    F -.->|"include"| Notify["Send email"]
    E -.->|"include"| Audit["Write audit entry"]
```

## Lecturer

```mermaid
flowchart LR
    L(["Lecturer"])
    subgraph Lecturer_UC["Lecturer use cases (own courses only)"]
        A["Enter component scores"]
        B["Record manual attendance"]
        C["Start QR attendance session"]
        D["Publish assignment"]
        E["Review submissions and download"]
        F["Review appeals and respond"]
        G["Post complaint update"]
        H["View course analytics"]
        I["Enrol students by matric number"]
    end
    L --> A & B & C & D & E & F & G & H & I
    A -.->|"include"| Notify["Notify student"]
    F -.->|"include"| Notify
    G -.->|"include"| Notify
    A -.->|"include"| Audit["Write audit entry"]
    B -.->|"include"| Audit
```

## Invigilator

```mermaid
flowchart LR
    V(["Invigilator"])
    subgraph Invig_UC["Invigilator use cases"]
        A["Browse courses"]
        B["View student identity list"]
        C["Verify student for exam"]
        D["Export exam roster as CSV"]
    end
    V --> A & B & C & D
    B -.->|"does not include"| Grades["Grades and attendance (not visible)"]
    C -.->|"include"| Audit["Write audit entry"]
```

## Administrator

```mermaid
flowchart LR
    AD(["Administrator"])
    subgraph Admin_UC["Administrator use cases"]
        A["Create staff and student accounts"]
        B["Disable or enable accounts"]
        C["Create courses and assign lecturers"]
        D["View platform statistics"]
        E["Resolve escalated appeals"]
        F["Review and manage complaints"]
        G["Read full audit log"]
        H["View overview analytics"]
    end
    AD --> A & B & C & D & E & F & G & H
    B -.->|"include"| Revoke["Revoke active sessions"]
    G -.->|"read only"| Audit["audit_logs (append-only)"]
```
