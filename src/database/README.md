# Database Setup Guide

MacEngage uses **PostgreSQL**. Table definitions live in `scripts/CREATE_ALL_TABLES.sql`; `src/schema.ts` mirrors them for the Drizzle client.

## Layout

```
src/database/
├── scripts/
│   ├── setup.js              # Node setup runner
│   └── CREATE_ALL_TABLES.sql # Creates all tables
└── src/
    ├── schema.ts             # Drizzle schema (types/client)
    └── index.ts              # Database client factory
```

## Tables

| Table | Purpose |
|-------|---------|
| **users** | User profiles, admin/DJ flags |
| **events** | Event details (name, date, location, capacity) |
| **attendees** | User registrations for events |
| **qr_codes** | QR codes for event check-in |
| **notifications** | User notifications |
| **notification_reads** | Per-recipient read tracking |
| **waivers** | Event waiver signatures |
| **event_reviews** | User feedback and ratings |
| **song_requests** | Song requests for DJs |
| **user_push_tokens** | Expo push notification tokens |

## Quick Start

```bash
# From the workspace root
pnpm db:setup
```

Or with psql directly:

```bash
psql -U postgres -d large_event_db -f src/database/scripts/CREATE_ALL_TABLES.sql
```

The API also bootstraps missing columns/tables on startup for local development.

## Environment

Set `DATABASE_URL` in your shell or a root `.env` file:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/large_event_db
```

## References

- Schema: [src/schema.ts](src/schema.ts)
- SQL script: [scripts/CREATE_ALL_TABLES.sql](scripts/CREATE_ALL_TABLES.sql)
- [Project README](../../README.md)
