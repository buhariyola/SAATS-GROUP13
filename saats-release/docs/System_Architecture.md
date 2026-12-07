# System Architecture

SAATS is a three-tier web application. The browser runs a React single-page app, which calls a REST API. The API reads and writes PostgreSQL, sends email through an SMTP provider, and writes every consequential action to an append-only audit table.

## 1. Component architecture

```mermaid
flowchart TB
    subgraph Client["Browser (student, lecturer, invigilator, admin)"]
        UI["React SPA<br/>Routes, pages, charts, QR scanner"]
        Store["Session token<br/>(localStorage)"]
    end

    subgraph Netlify["Frontend hosting: Netlify"]
        Static["Static build<br/>index.html, JS, CSS"]
        Proxy["Redirect rule<br/>/api/* to Render"]
    end

    subgraph Render["Backend hosting: Render"]
        API["Express 5 REST API"]
        AuthMW["Authentication middleware<br/>signature, account state, token version"]
        Zod["Zod validation"]
        Routes["Route modules<br/>auth, academic, extended, admin"]
        Upload["Multer uploads<br/>type, size and signature checks"]
        Jobs["Reminder job<br/>hourly"]
        Notify["Notification service"]
    end

    subgraph Neon["Database: Neon PostgreSQL 16"]
        DB[("18 tables<br/>constraints, indexes")]
        Audit[("audit_logs<br/>append-only trigger")]
        Triggers["Triggers<br/>lecturer rule, audit protection"]
    end

    Mail["Email service<br/>SMTP provider"]

    UI -->|"HTTPS, JSON, Bearer token"| Static
    UI -->|"HTTPS /api/*"| Proxy
    Proxy --> API
    API --> AuthMW --> Zod --> Routes
    Routes --> Upload
    Routes -->|"parameterised SQL"| DB
    Routes -->|"every change"| Audit
    DB --- Triggers
    Routes --> Notify -->|"SMTP"| Mail
    Jobs -->|"due-soon assignments"| DB
    Jobs --> Notify
    Store -. "sent with each request" .-> UI
```

## 2. Sign-in and request authorisation

Every protected request follows the same path. The token is verified cryptographically, then the account is checked against the database. This is what makes logout, password reset and account disabling take effect immediately.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant P as Netlify proxy
    participant A as Express API
    participant D as PostgreSQL
    participant L as audit_logs

    B->>P: POST /api/auth/login (email, password)
    P->>A: forward request
    A->>D: read user by email
    A->>A: bcrypt compare (dummy hash if unknown)
    alt wrong password or unknown email
        A->>L: insert login_failed
        A-->>B: 401 Invalid email or password
    else valid, account disabled
        A-->>B: 403 account disabled
    else valid
        A->>L: insert login
        A-->>B: 200 token (id, version, 8-hour expiry)
    end

    B->>P: GET /api/grades/me (Bearer token)
    P->>A: forward request
    A->>A: verify signature (HS256 only)
    A->>D: SELECT role, is_active, token_version
    alt account inactive or version changed
        A-->>B: 401 session no longer valid
    else role not allowed
        A-->>B: 403 Forbidden
    else allowed
        A->>D: scoped query (parameterised)
        A-->>B: 200 JSON
    end
```

## 3. Layers and responsibilities

| Layer | Technology | Responsibility |
|---|---|---|
| Presentation | React 18, Vite, Tailwind CSS v4, Framer Motion | Screens by role, forms, charts, QR scanning, accessibility basics |
| Client data | TanStack Query, Axios | Caching, retries, optimistic messages, token attachment |
| API | Express 5, TypeScript | Routing, authentication, authorisation, validation, error mapping |
| Validation | Zod | Shape and range checks before any database call |
| Persistence | PostgreSQL 16, `pg` | Normalised data, constraints, triggers, indexes |
| Files | Multer, local disk | Submissions and appeal evidence, with random names and signature checks |
| Email | Nodemailer over SMTP | Notifications, reminders, password reset |
| Accountability | `audit_logs` table | Who did what, when, from which IP, with before and after values |

## 4. Deployment topology

| Component | Host | Notes |
|---|---|---|
| Frontend | Netlify | Static build from `frontend/dist`; `netlify.toml` sets SPA fallback, `/api` proxy and security headers |
| Backend | Render | Node web service from `backend/`; health check at `/api/health` |
| Database | Neon | Managed PostgreSQL 16 with TLS required (`DATABASE_SSL=true`) |
| Local development | Docker Compose | Three containers: `db`, `api`, `web` (nginx) |

The browser only talks to the Netlify origin. Netlify forwards `/api` calls to Render, so no CORS configuration is needed for the browser. CORS is still configured on the API for direct calls during development.

## 5. Security boundaries

- **Browser to API:** HTTPS only in deployment. Bearer token in the `Authorization` header.
- **API to database:** parameterised queries only. The database user has no privileges beyond the application schema.
- **Audit log:** inserts only. A trigger rejects UPDATE and DELETE, even for application code.
- **Uploads:** stored outside the web root, under random names, served only through authorised download routes.
- **Secrets:** `JWT_SECRET`, `DATABASE_URL` and SMTP credentials are environment variables and never committed.
