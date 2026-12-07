import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BookOpen, Database, GraduationCap, Layers, Lock, Server, ShieldCheck, Target, Users, Workflow, Scale, ArrowLeft,
} from 'lucide-react';
import { TOKEN_KEY } from '@/lib/api';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const MEMBERS = [
  { name: 'Buhari Dalhatu', matric: 'UG22CSC1043' },
  { name: 'Charles Udechukwu', matric: 'UG22CSC1044' },
  { name: 'Anas Abdullahi', matric: 'UG22CSC1016' },
  { name: 'Sadiya Abdulkarim Suraj', matric: 'UG22CSC2096' },
  { name: 'Imrana Haruna Abdullah', matric: 'UG22CSC1018' },
];

const OBJECTIVES = [
  'Record CA scores, exam scores and attendance in one place that students can read at any time.',
  'Make every change to a grade or attendance mark traceable to a person, a time and a previous value.',
  'Give students a clear, auditable route for appeals and complaints, with status at every step.',
  'Confirm exam attendance at the hall door and produce a verifiable roster.',
  'Keep the platform secure by default: role-based access, validated input and protected files.',
];

const FEATURES = [
  ['Grades and GPA', 'Weighted totals (quiz 10%, assignment 10%, test 20%, exam 60%), letter grades, and a printable transcript.'],
  ['QR attendance', 'Lecturers open a time-limited QR session. Students scan it once, and duplicates are rejected.'],
  ['Assignments', 'Upload work with a receipt code, a late flag, and a full submission history.'],
  ['Exam check-in', 'Invigilators verify students for each exam and export a CSV roster.'],
  ['Appeals', 'File with evidence, receive a lecturer response, escalate to the department, and track the outcome.'],
  ['Complaints', 'Categorised complaints with staff updates, status changes and a visible history.'],
  ['Audit trail', 'Logins, grade and attendance changes (with before and after values), appeals, complaints and enrolments.'],
  ['Analytics', 'Grade distributions, component averages and attendance rates for lecturers; overview charts for administrators.'],
];

const STACK = [
  ['Frontend', 'React 18, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query, Axios, Framer Motion, Recharts'],
  ['Backend', 'Node.js, Express 5, TypeScript, Zod, JSON Web Tokens, bcrypt, Multer, Nodemailer, Swagger UI'],
  ['Database', 'PostgreSQL 16 with foreign keys, CHECK and UNIQUE constraints, partial indexes and triggers'],
  ['Quality', 'Vitest, Supertest, 53 automated tests against a real database'],
  ['Delivery', 'Docker, Docker Compose, Netlify (frontend), Render (API), Neon (PostgreSQL)'],
];

const ROLES = [
  { icon: GraduationCap, title: 'Student', text: 'Views grades, attendance and transcript. Submits assignments, scans QR codes, files appeals and complaints.' },
  { icon: BookOpen, title: 'Lecturer', text: 'Enters scores, records attendance, starts QR sessions, publishes assignments, reviews appeals and responds to complaints.' },
  { icon: Scale, title: 'Invigilator', text: 'Verifies students for examinations and exports the exam attendance roster. Sees identity fields only.' },
  { icon: ShieldCheck, title: 'Administrator', text: 'Manages accounts, courses and enrolments. Views platform statistics, resolves escalations and reads the audit trail.' },
];

const SECURITY = [
  'Passwords hashed with bcrypt (cost 12). Login timing does not reveal which accounts exist.',
  'Every request re-checks the account: disabled users and logged-out sessions lose access immediately.',
  'Role and ownership checks on every route. Lecturers see only students they teach.',
  'Parameterised SQL throughout. Input validated with Zod before it reaches the database.',
  'Uploads limited by type, size and file signature, stored under random names and served only to authorised users.',
  'Security headers, a Content Security Policy at the web tier, and rate limiting on sign-in.',
];

const ADVANCED = [
  'Automated email notifications for grades, appeal decisions, complaint updates and password resets',
  'Secure file uploads with content checks',
  'Swagger / OpenAPI documentation at /api/docs',
  'Docker and Docker Compose for one-command local deployment',
  'Automated unit, integration and regression tests',
  'Scheduled hourly reminder emails for assignments due within 24 hours',
];

function Section({ icon: Icon, title, children }: { icon: typeof Target; title: string; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <Card className="h-full">
        <CardTitle className="flex items-center gap-2"><Icon className="h-5 w-5 text-indigo-500" /> {title}</CardTitle>
        {children}
      </Card>
    </motion.section>
  );
}

export default function About() {
  const signedIn = !!localStorage.getItem(TOKEN_KEY);
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1224] dark:text-slate-100">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_15%_0%,rgba(99,102,241,.18),transparent_40%),radial-gradient(circle_at_85%_15%,rgba(16,185,129,.12),transparent_40%)]" />
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/70 backdrop-blur dark:border-white/10 dark:bg-[#0b1224]/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-500 font-bold text-white">S</div>
            <span className="font-semibold">SAATS</span>
          </div>
          <Link
            to={signedIn ? '/' : '/login'}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white dark:bg-white dark:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> {signedIn ? 'Back to SAATS' : 'Sign in'}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1224] via-indigo-950 to-slate-900 p-8 text-white shadow-2xl md:p-12"
        >
          <Badge tone="success" className="bg-emerald-400/20 text-emerald-200">Northwest University Kano · Group 13</Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">Student Academic Accountability and Transparency System</h1>
          <p className="mt-2 text-lg font-medium text-indigo-200">SAATS</p>
          <p className="mt-6 max-w-3xl text-indigo-100/90">
            A centralised platform where every score, attendance mark, submission, appeal and complaint is recorded,
            time-stamped and auditable. Students can see their own record. Staff can see what they need. Nobody can
            change a record without leaving a trace.
          </p>
          <p className="mt-4 text-sm text-indigo-200/80">User Centric Computing: Group Programming Project (2026/2027)</p>
        </motion.section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section icon={Target} title="Project overview">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              SAATS is a three-tier web application: a React single-page app, a REST API built on Express, and a PostgreSQL
              database. It serves four roles (student, lecturer, invigilator and administrator), each with its own screens
              and permissions. The system is containerised for local development and deployable to hosted services.
            </p>
          </Section>
          <Section icon={Layers} title="Problem statement">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Students often learn that a CA mark is missing, that attendance is wrong, or that a submission was lost only at the end
              of the semester. Records live on paper or in unshared spreadsheets. Appeals are informal, and nobody can show who
              changed a score, or when. SAATS replaces that with one shared, auditable record.
            </p>
          </Section>
        </div>

        <Section icon={Target} title="Objectives">
          <ul className="grid gap-3 md:grid-cols-2">
            {OBJECTIVES.map((o) => (
              <li key={o} className="flex gap-3 text-sm text-slate-600 dark:text-slate-300">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" /> {o}
              </li>
            ))}
          </ul>
        </Section>

        <Section icon={Workflow} title="Core features">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(([t, d]) => (
              <div key={t} className="rounded-xl bg-white/60 p-4 dark:bg-white/5">
                <p className="font-medium">{t}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{d}</p>
              </div>
            ))}
          </div>
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section icon={Database} title="Technologies used">
            <dl className="space-y-3 text-sm">
              {STACK.map(([k, v]) => (
                <div key={k}>
                  <dt className="font-medium">{k}</dt>
                  <dd className="text-slate-500 dark:text-slate-400">{v}</dd>
                </div>
              ))}
            </dl>
          </Section>
          <Section icon={Users} title="System roles">
            <div className="grid gap-3 sm:grid-cols-2">
              {ROLES.map((r) => (
                <div key={r.title} className="rounded-xl bg-white/60 p-4 dark:bg-white/5">
                  <r.icon className="mb-2 h-5 w-5 text-emerald-500" />
                  <p className="font-medium">{r.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{r.text}</p>
                </div>
              ))}
            </div>
          </Section>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section icon={Lock} title="Security features">
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {SECURITY.map((s) => <li key={s} className="flex gap-2"><span className="text-emerald-500">✓</span> {s}</li>)}
            </ul>
          </Section>
          <Section icon={Server} title="Advanced features">
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {ADVANCED.map((s) => <li key={s} className="flex gap-2"><span className="text-indigo-500">◆</span> {s}</li>)}
            </ul>
          </Section>
        </div>

        <Section icon={Users} title="Group 13 members">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MEMBERS.map((m, i) => (
              <div key={m.matric} className="flex items-center gap-4 rounded-xl bg-white/60 p-4 dark:bg-white/5">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 font-semibold text-white">
                  {i + 1}
                </div>
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="font-mono text-xs text-slate-500">{m.matric}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section icon={GraduationCap} title="Acknowledgements">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            We thank our course lecturer for the brief and for guidance throughout the project, the Department of Computer
            Science at Northwest University Kano, and our families for their support. Thanks also to the open-source
            communities behind the libraries this project depends on.
          </p>
        </Section>

        <footer className="pb-6 text-center text-xs text-slate-500">
          SAATS · Group 13 · Northwest University Kano · 2026/2027
        </footer>
      </main>
    </div>
  );
}
