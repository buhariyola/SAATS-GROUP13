# SAATS: Student Academic Accountability and Transparency System

**Northwest University Kano · Group 13 · User Centric Computing: Group Programming Project (2026/2027)**

| Member | Matric number |
|---|---|
| Buhari Dalhatu | UG22CSC1043 |
| Charles Udechukwu | UG22CSC1044 |
| Anas Abdullahi | UG22CSC1016 |
| Sadiya Abdulkarim Suraj | UG22CSC2096 |
| Imrana Haruna Abdullah | UG22CSC1018 |

SAATS records CA scores, exam scores, attendance, assignment submissions, grade appeals and complaints in one system, and writes every change to an audit trail that shows who made it, when, and what the previous value was.

## Documentation

All project documents are in [`docs/`](docs/README.md):

- [Project report](docs/Project_Report.md)
- [User manual](docs/User_Manual.md)
- [Deployment guide](docs/Deployment_Guide.md)
- [API documentation](docs/API_Documentation.md)
- [System architecture](docs/System_Architecture.md)
- [ER diagram](docs/ER_Diagram.md)
- [Use case diagrams](docs/Use_Case_Diagram.md)
- [Testing report](docs/Testing_Report.md)
- [Demo accounts](docs/Demo_Accounts.md)
- [Presentation notes](docs/Presentation_Notes.md)

## Quick start (Docker)

```bash
cp .env.example .env          # set JWT_SECRET at least
docker compose up -d --build
docker compose exec api npm run seed
```

- Application: http://localhost:8080
- API documentation: http://localhost:4000/api/docs

Demo accounts are listed in [docs/Demo_Accounts.md](docs/Demo_Accounts.md).

## Quick start (local development)

```bash
psql -d saats -f db/schema.sql
cd backend && npm install && DATABASE_URL=postgres://USER:PASS@localhost:5432/saats JWT_SECRET=dev npm run seed && npm run dev
cd frontend && npm install && npm run dev       # http://localhost:5173
```

## Tests

```bash
cd backend && npm test        # 53 tests; integration tests need the seeded database
```

## Technology

React 18, Vite, TypeScript, Tailwind CSS v4 · Node.js, Express 5, TypeScript, Zod · PostgreSQL 16 · Docker · Netlify, Render, Neon.

## Repository layout

```
backend/        Express API, tests, seed script
frontend/       React application
db/             schema.sql and migrations
docs/           project documentation
scripts/        documentation generator
netlify.toml    frontend hosting configuration
render.yaml     backend hosting configuration
```

## Licence

Academic project. All rights reserved by the authors. Shared for assessment and review.
