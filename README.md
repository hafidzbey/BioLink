<div align="center">

# BioLink

**Multi-user link-in-bio & QR platform with click analytics**

[![React](https://img.shields.io/badge/React-18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-PostgreSQL-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![CI](https://github.com/hafidzbey/BioLink/actions/workflows/ci.yml/badge.svg)](https://github.com/hafidzbey/BioLink/actions)

</div>

---

## Overview

**BioLink** is a free, multi-user link-in-bio platform. Anyone can register, claim a username, and get a shareable page (`/u/username`) that collects all their links behind one URL — complete with a built-in QR code and per-link click analytics.

It's a real, production-ready SaaS starter: JWT authentication, multi-tenant data (each user only sees their own links), server-side click/view tracking, and five color themes for public profiles.

- **Multi-user & multi-tenant** — register/login, isolated data per account.
- **Link manager** — add, reorder, hide, and delete links from a live dashboard.
- **Click analytics** — per-link click counts + profile view counter.
- **Automatic QR codes** — server-generated PNG QR for every public page.
- **Themeable profiles** — 5 color themes, avatar, and bio.

---

## Interface & Workflow Showcase

<p align="center">
  <img src="docs/screenshot-landing.png" alt="BioLink Landing" width="100%" />
</p>

| Dashboard | Public Profile |
| :---: | :---: |
| <img src="docs/screenshot-dashboard.png" alt="BioLink Dashboard" width="100%" /> | <img src="docs/screenshot-public.png" alt="BioLink Public Profile" width="100%" /> |

---

## Features

| Area | Detail |
| :--- | :--- |
| **Authentication** | Email/password registration, `bcrypt` hashing (cost 12), JWT session tokens (30d), protected `/api/*` routes via `requireAuth` middleware |
| **Link management** | Create / update / delete / reorder / toggle visibility; URL normalization (auto `https://`) and validation (http/https/mailto/tel) |
| **Public profile** | `/u/:username` renders active links, avatar, bio, and theme — no auth required |
| **Analytics** | Per-link `clicks` counter + `link_clicks` table (referrer + timestamp); profile `views` counter |
| **QR codes** | `GET /api/qr/:username` streams a 512px PNG encoding the public URL |
| **Validation** | All input validated with Zod schemas on the server |
| **Security** | Passwords never returned; unique indexes on username/email; cascade deletes; parameterized queries via Drizzle |

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 5, React Router 6 | SPA with protected routes & public profile routing |
| **Styling** | Tailwind CSS 3, Plus Jakarta Sans + Inter | Utility-first UI, themeable public pages via CSS variables |
| **Backend** | Express 4, Node 22 (`tsx` dev / bundled `esm` prod) | REST API, static serving, SPA fallback |
| **ORM & DB** | Drizzle ORM, Drizzle Kit, `pg`, PostgreSQL | Type-safe schema, migrations, connection pooling |
| **Auth** | `bcryptjs`, `jsonwebtoken`, Zod | Hashing, session signing, input validation |
| **QR** | `qrcode` | Server-side PNG generation |

---

## Project Structure

```text
biolink/
├── client/
│   ├── index.html                      # HTML shell & font imports
│   └── src/
│       ├── lib/api.ts                  # Typed fetch client + token storage
│       ├── pages/
│       │   ├── Landing.tsx             # Marketing hero + features
│       │   ├── Login.tsx               # Email/password sign-in
│       │   ├── Register.tsx            # Username claim + sign-up
│       │   ├── Dashboard.tsx           # Authed link/profile/QR manager
│       │   └── PublicProfile.tsx       # /u/:username public page
│       ├── App.tsx                     # Routes + PrivateRoute guard
│       ├── main.tsx                    # React entry
│       └── index.css                   # Tailwind + theme variables
├── server/
│   ├── index.ts                        # Express app, routes, static, SPA fallback
│   ├── auth.ts                         # bcrypt + JWT + requireAuth middleware
│   ├── routes/
│   │   ├── auth.ts                     # register / login / me / profile
│   │   ├── links.ts                    # CRUD + reorder (auth-protected)
│   │   └── public.ts                   # profile, track click/view, QR PNG
│   └── db/
│       ├── schema.ts                   # users / links / link_clicks tables
│       └── index.ts                    # pg Pool + Drizzle client
├── drizzle/                            # Generated SQL migrations
├── .env.example                        # Environment template (no secrets)
├── drizzle.config.ts                   # Drizzle Kit config
├── package.json                        # Scripts & dependencies
├── tailwind.config.js                  # Tailwind theme + brand palette
├── tsconfig.json                       # Strict TypeScript config
└── vite.config.ts                      # Vite + React + API proxy
```

---

## Application Architecture

```text
┌──────────────────────────────────────────────────────────────┐
│                Browser Client (React 18 + Vite)              │
│                                                              │
│  Landing / Login / Register   Dashboard (auth)   /u/:name    │
│         │                          │                  │      │
└─────────┼──────────────────────────┼──────────────────┼──────┘
          │  fetch /api/* (Bearer JWT)                  │
┌─────────▼──────────────────────────▼──────────────────▼──────┐
│                  Express API Server (:3000)                  │
│                                                              │
│  /api/auth/*        /api/links/*         /api/*              │
│  • register         • CRUD (requireAuth) • /u/:name public    │
│  • login            • reorder             • /track/click      │
│  • me / profile     • validation (Zod)    • /track/view       │
│  • bcrypt + JWT                           • /qr/:name (PNG)   │
└──────────────────────────────┬───────────────────────────────┘
                               │ Drizzle ORM / parameterized SQL
┌──────────────────────────────▼───────────────────────────────┐
│                       PostgreSQL                              │
│   users (unique username/email) • links (cascade)             │
│   link_clicks (referrer + time)                               │
└──────────────────────────────────────────────────────────────┘
```

### Data & Security Flow
1. **Auth** — `POST /api/auth/register` hashes the password with `bcrypt` and returns a signed JWT; the SPA stores it in `localStorage` and attaches it as a `Bearer` token.
2. **Authorization** — Every `/api/links/*` route runs `requireAuth`, scoping all reads/writes to `session.userId` (multi-tenant isolation).
3. **Public tracking** — Visits to `/u/:username` fire `POST /api/track/view/:username`; tapping a link fires `POST /api/track/click/:linkId`, which increments the counter and appends a `link_clicks` row.

---

## How to Build & Run

### 1. Prerequisites
- **Node.js** `>= 20`
- **PostgreSQL** — local, or a free hosted instance (Neon / Supabase / Railway)

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment
Copy `.env.example` to `.env` and fill in your database connection:
```env
PORT=3000
DATABASE_URL="postgresql://user:password@host:5432/biolink"
DB_SSL="true"
JWT_SECRET="a-long-random-secret"
PUBLIC_URL="http://localhost:5173"
```

### 4. Apply the database schema
```bash
# Push the Drizzle schema to your database
npm run db:push
```

### 5. Development mode
Runs the API (port 3000) and Vite dev server (port 5173, proxying `/api`) together:
```bash
npm run dev
```

### 6. Type check & production build
```bash
npm run lint    # TypeScript type check
npm run build   # Builds client (Vite) + bundles server (esbuild)
npm start       # Serves API + built SPA on :3000
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health & uptime |
| `POST` | `/api/auth/register` | Public | Create account, return JWT + user |
| `POST` | `/api/auth/login` | Public | Sign in, return JWT + user |
| `GET` | `/api/auth/me` | Bearer | Current user profile |
| `PUT` | `/api/auth/profile` | Bearer | Update name, bio, avatar, theme |
| `GET` | `/api/auth/username-available` | Public | Check username availability |
| `GET` | `/api/links` | Bearer | List own links |
| `POST` | `/api/links` | Bearer | Create a link |
| `PUT` | `/api/links/:id` | Bearer | Update a link |
| `PUT` | `/api/links/reorder` | Bearer | Reorder links |
| `DELETE` | `/api/links/:id` | Bearer | Delete a link |
| `GET` | `/api/u/:username` | Public | Public profile + active links |
| `POST` | `/api/track/view/:username` | Public | Increment profile views |
| `POST` | `/api/track/click/:linkId` | Public | Record a link click |
| `GET` | `/api/qr/:username` | Public | QR code PNG of the public page |

---

## Deploy

### Vercel / Render (recommended)
The project builds to a single Node server (`dist/server/index.js`) that serves both the API and the built SPA, so it deploys cleanly to any Node host:

1. Provision a free PostgreSQL database (Neon / Supabase).
2. Set environment variables: `DATABASE_URL`, `DB_SSL=true`, `JWT_SECRET`, `PUBLIC_URL`.
3. Build command: `npm run build` · Start command: `npm start`.

### Local Docker-ready
Because the production server is a plain Node process, it also runs unmodified inside any Node 22 container.

---

## License

Released under the [MIT License](LICENSE).
