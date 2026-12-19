# ExamPort — College Exam Management System

A production-ready, full-stack examination portal for semester assessments and assignments, built with **Next.js (App Router + TypeScript)**, **Tailwind CSS**, **Prisma + Neon PostgreSQL**, custom **JWT** authentication, and **Zod** validation. Designed for Vercel serverless deployment and 200+ concurrent students.

---

## Features

**Students**
- Split-screen login + self-service activation (roll number + email, duplicate-safe)
- Dashboard filtered to the student's department & section; Active vs Completed exams
- Exam access-password gate verified server-side
- Timed exam UI with live countdown, auto-submit, colour-coded question palette, mark-for-review, `localStorage` autosave, and tab-switch tracking
- MCQ, Fill-in-the-Blank and Short Answer questions
- Instant server-graded results with score breakdown and progress bar

**Faculty**
- Exam builder with random access-password generator and copy-to-clipboard
- Full CRUD for exams and questions; Active/Closed toggle
- Student management: single add, CSV bulk import with `upsert`, generated credentials CSV, password reset
- Marks & analytics: filters, KPI cards, answer-sheet viewer, manual grading with automatic recalculation, CSV export

**Security & scale**
- `jose` JWT in `httpOnly`, `SameSite=Lax`, `Secure` (prod) cookies; `bcryptjs` password hashing
- Proxy-enforced role checks on pages and APIs (Next.js 16 `proxy.ts`)
- Exam questions API **never** returns `correctAnswer`
- All grading runs server-side inside `prisma.$transaction`
- `@@unique([examId, studentId])` makes duplicate submissions impossible; `P2002` responses are idempotent
- Atomic login: `lastLoginAt`, `loginCount` increment and `LoginAudit` insert in one transaction
- Pooled Neon connection for runtime, direct connection for migrations

---

## 1. Prerequisites

- Node.js 20+
- npm
- A [Neon](https://neon.tech/) PostgreSQL account (free tier is fine)
- A [Vercel](https://vercel.com/) account (for deployment)

---

## 2. Local setup

```bash
# 1. Install dependencies (postinstall runs `prisma generate`)
npm install

# 2. Create your environment file
cp .env.example .env
```

### Create a Neon database

1. Sign in to Neon and create a project (e.g. `examportal`).
2. Create a database (default `neondb` is fine).
3. In the Neon dashboard, copy **two** connection strings from the **Connection Details** panel:
   - The **pooled** string (hostname contains `-pooler`) → `DATABASE_URL`
   - The **direct** string (no `-pooler`) → `DIRECT_URL`
4. Both usually already include `?sslmode=require`.

```env
DATABASE_URL="postgresql://USER:PASSWORD@ep-xxxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@ep-xxxx.REGION.aws.neon.tech/neondb?sslmode=require"
JWT_SECRET="<generate with: openssl rand -base64 32>"
```

> `DATABASE_URL` is used by the Prisma Client at runtime (pooled, safe for serverless bursts). `DIRECT_URL` is used only by migrations and seeding, which need a non-pooled connection.
>
> **If you copy the connection block from the Neon dashboard**, note that Neon labels its non-pooled string as `DATABASE_URL` and its pooled string as `DATABASE_URL_POOLED`. Map them into this app's names like this:
> `DATABASE_URL` ← Neon's `DATABASE_URL_POOLED` (hostname contains `-pooler`), and `DIRECT_URL` ← Neon's `DATABASE_URL` (no `-pooler`). The other Neon values (auth, storage, AI gateway, realtime) are not used by this application.

### Push the schema and seed

```bash
# Create the tables in Neon (uses DIRECT_URL)
npm run db:push

# Seed faculty, test students and a sample exam (uses DIRECT_URL)
npm run db:seed
```

### Run the app

```bash
npm run dev
```

Open <http://localhost:3000>.

---

## 3. Test credentials (placeholder — replace later)

| Role | Username / Roll Number | Password |
| --- | --- | --- |
| Faculty | `faculty_cse` (also `faculty_ece`, `faculty_eee`, `faculty_mech`, `faculty_it`) | `Faculty@123` |
| Student | `CSE001` (also `CSE002`, `CSE003`, `ECE001`, `ECE002`) | `Student@123` |
| Sample exam access password | — | `SAMPLE123` |

The sample exam is assigned to **CSE / Section A / Semester 3-2** and contains MCQ, Fill-in-the-Blank and Short Answer questions. Log in as `CSE001` to try it.

> Faculty accounts cannot be created through public signup. To change the placeholder credentials, edit `prisma/seed.ts`, set new passwords there, and re-run `npm run db:seed`. `upsert` keeps the records deduplicated. When you provide the real student/faculty data later, import students from the Faculty → Students page (CSV) and update the seeded faculty accounts.

---

## 4. Data integrity utilities

```bash
# Preview duplicates by rollNumber / email (no changes)
npm run db:dedupe

# Actually merge duplicates (keeps the most recent record, repoints references)
npm run db:dedupe -- --apply
```

The schema itself prevents duplicates through `@unique` constraints on `rollNumber`, `username` and `email`, plus `@@unique([examId, studentId])` on submissions.

---

## 5. Deploy to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. In Vercel, **Import Project** and select the repository.
3. Add the environment variables (Project → Settings → Environment Variables) for **Production**, **Preview** and **Development**:
   - `DATABASE_URL` (pooled Neon string)
   - `DIRECT_URL` (direct Neon string)
   - `JWT_SECRET` (same long random value)
4. Build settings can be left at defaults. `npm run build` runs `prisma generate` first.
5. Deploy. Vercel will build and serve the Next.js app on its serverless/edge network.

> The pooled Neon connection (`-pooler`) is important: each serverless invocation may open its own connection, and the pooler keeps you within Neon's connection limits under 200+ concurrent requests.

---

## 6. Project structure

```
prisma/schema.prisma        All models, enums, constraints and indexes
prisma/seed.ts              Upsert-based seed (faculty, students, sample exam)
scripts/deduplicate.ts      Duplicate detection & merge utility
proxy.ts                    JWT + role route protection (Next.js 16 Proxy; formerly middleware.ts)
lib/                        Prisma singleton, JWT, sessions, auth, validation, grading, CSV, API helpers
app/api/                    Auth, student exam/result, and faculty management endpoints
app/(student)/              Student dashboard, exam interface, results
app/(faculty)/              Faculty dashboard, exam builder, students, marks
components/                 UI primitives, auth, student and faculty components
```

---

## 7. Available scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Production build (generates Prisma Client) |
| `npm run start` | Serve the production build |
| `npm run db:push` | Sync schema to Neon (direct URL) |
| `npm run db:seed` | Seed placeholder accounts and sample exam |
| `npm run db:dedupe` | Dry-run duplicate check |
| `npm run db:dedupe -- --apply` | Merge duplicates |

---

## Notes

- `correctAnswer` is never sent to students — it is stripped in the questions and student-result endpoints.
- Short answers with comma-separated keywords are auto-graded; a single reference answer is marked `PENDING_REVIEW` for faculty override.
- Faculty can edit marks from Marks & Analytics; totals and counts are recalculated automatically in a transaction.
