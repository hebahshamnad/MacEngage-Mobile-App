# MacEngage (Mobile) - MES Event Management Project

## Overview

**MacEngage** is a mobile-first platform designed to support McMaster Engineering Society students in discovering, registering for, and managing events. The core purpose is for admins to check users in and for users to register for events, check in, and sign waivers and provide feedback. A shared backend API also powers the web portal.

## Developers

Hebah Shamnad, Khushii Saini, Rachel Dennis, Himasha Karunathilake, Akshita Bakshi

---

## Tech Stack

- **Mobile / Web app:** React Native 0.81+, TypeScript, Expo (runs on phone via Expo Go or in the browser)
- **Portal landing page:** React, TypeScript, Vite
- **Backend:** Fastify, Node.js, TypeScript (shared by mobile and web)
- **Database:** PostgreSQL
- **Testing:** Jest

---

## Project Structure

```
MacEngage-Mobile-App/
├── Dockerfile.api          # Container build for the API
├── package.json            # pnpm workspace root
├── pnpm-workspace.yaml
└── src/
    ├── api/                # Shared backend API (mobile + web)
    │   └── src/
    │       ├── index.ts
    │       ├── db.ts
    │       └── routes/
    ├── database/           # Schema and DB setup scripts
    │   └── scripts/
    │       └── CREATE_ALL_TABLES.sql
    ├── mobile/             # Expo React Native app (phone + web)
    │   ├── src/
    │   │   ├── screens/
    │   │   ├── components/
    │   │   ├── contexts/
    │   │   ├── lib/
    │   │   └── navigation/
    │   └── tests/
    │       └── unit/       # Screen and API route tests
    └── portal/             # Web landing page (links to admin/user portals)
```

---

## Local Run Guide

All commands below assume you are in the **repo root** (`MacEngage-Mobile-App/`).

### Prerequisites

- **Node.js** v18+
- **pnpm** v10+ (`npm install -g pnpm`)
- **PostgreSQL** v12+ with a database named `large_event_db`
- **Expo Go** on your phone (optional, for mobile testing)
- **Network:** Your phone and PC must be on the same Wi‑Fi for Expo Go to reach the local API

### 1. Install Dependencies

The workspace packages (`api`, `database`, `portal`) use pnpm. The Expo app in `src/mobile` uses npm.

```bash
pnpm install
npm install --prefix src/mobile
```

### 2. Set Environment Variables

**PowerShell:**

```powershell
$env:DATABASE_URL="postgresql://postgres:your-password@localhost:5432/large_event_db"
$env:GOOGLE_APPS_SCRIPT_WEBHOOK_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
$env:EMAIL_WEBHOOK_SECRET="your-secret-key"
$env:OTP_EMAIL_SUBJECT="Your MES verification code"
$env:OTP_EXPOSE_DEV_CODE="true"
```

**macOS / Linux:**

```bash
export DATABASE_URL="postgresql://postgres:your-password@localhost:5432/large_event_db"
export GOOGLE_APPS_SCRIPT_WEBHOOK_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
export EMAIL_WEBHOOK_SECRET="your-secret-key"
export OTP_EMAIL_SUBJECT="Your MES verification code"
export OTP_EXPOSE_DEV_CODE="true"
```

`OTP_EXPOSE_DEV_CODE=true` shows the OTP in the API response during local development so you can log in without email delivery configured.

### 3. Set Up the Database

Create the PostgreSQL database first, then run:

```bash
pnpm db:setup
```

See [Database Guide](src/database/README.md) for schema details. The API also bootstraps missing tables on startup, but running `db:setup` is the recommended first-time setup.

### 4. Start the API

```bash
# Terminal 1
pnpm api
```

The API runs at **http://localhost:3125** by default. Override with `API_PORT` or `PORT`.

### 5. Start the App

**Web (browser):**

```bash
# Terminal 2
pnpm dev:mobile:web
```

Open **http://localhost:8081** in your browser.

**Mobile (Expo Go on a physical device):**

```bash
# Terminal 2
cd src/mobile
npx expo start --lan --clear
```

Scan the QR code with Expo Go. Use `--lan` so your phone can reach the API on your PC.

**Mobile (simulator / default Expo dev server):**

```bash
pnpm dev:mobile
```

### 6. Start the Portal Landing Page

```bash
# Terminal 3
pnpm dev:portal
```

The portal runs at **http://localhost:3030**.

---

## Quick Reference

| What | Command | URL |
|------|---------|-----|
| API | `pnpm api` | http://localhost:3125 |
| App (web) | `pnpm dev:mobile:web` | http://localhost:8081 |
| App (mobile) | `cd src/mobile && npx expo start --lan` | Expo Go QR code |
| Portal | `pnpm dev:portal` | http://localhost:3030 |
| DB setup | `pnpm db:setup` | — |

---

## Testing

```bash
# All mobile tests (screens + API routes)
npm --prefix src/mobile test

# API route tests only
npm --prefix src/mobile run test:api
```

---

## Documentation

- [Testing Guide](src/mobile/tests/unit/README.md) – Mobile app test suite
- [Database Guide](src/database/README.md) – Database schema and setup
