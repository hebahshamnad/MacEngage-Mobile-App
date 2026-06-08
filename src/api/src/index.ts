import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from 'jsonwebtoken';
import { query } from './db';
import { registerProfileRoutes } from './routes/profile';
import { registerEventRoutes } from './routes/events';
import { registerAnalyticsRoutes } from './routes/analytics';
import { registerUserRoutes } from './routes/user';

import { execSync } from 'child_process';

const fastify = Fastify({ logger: true });
const PORT = Number(process.env.PORT || process.env.API_PORT || 3125);

/** Kill any leftover process on PORT so we never get EADDRINUSE */
function freePort(port: number) {
  try {
    if (process.platform === 'win32') {
      const out = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, { encoding: 'utf8' });
      const pids = new Set(
        out.split('\n').map((l) => l.trim().split(/\s+/).pop()).filter(Boolean),
      );
      for (const pid of pids) {
        try { execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' }); } catch { /* already gone */ }
      }
    } else {
      execSync(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`, { stdio: 'ignore' });
    }
  } catch { /* nothing listening — that's fine */ }
}

fastify.get('/api/health', async (_request, reply) => {
  reply.send({ status: 'ok', service: 'macengage-api' });
});

fastify.post('/api/auth/local-login', async (request, reply) => {
  try {
    const { email } = request.body || {};

    if (!email) {
      return reply.code(400).send({ error: 'Email is required' });
    }

    const user = { id: 1, email };
    const token = jwt.sign({ user }, process.env.JWT_SECRET || 'teamd-local-secret', {
      expiresIn: '24h',
    });

    return reply.send({ success: true, user, token });
  } catch (error) {
    fastify.log.error({ err: error }, 'Local login error');
    return reply.code(500).send({ error: 'Internal server error' });
  }
});

async function ensureDatabaseSchema() {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        first_name VARCHAR(255) NOT NULL DEFAULT 'New',
        last_name VARCHAR(255) NOT NULL DEFAULT 'User',
        preferred_name VARCHAR(255),
        phone_number VARCHAR(50),
        dob TIMESTAMP,
        dietary_restrictions TEXT,
        emergency_contact TEXT,
        media_consent BOOLEAN DEFAULT false,
        program VARCHAR(255),
        year VARCHAR(50),
        student_number VARCHAR(50),
        pronouns VARCHAR(50),
        admin BOOLEAN DEFAULT false,
        requested_admin_access BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT now(),
        updated_at TIMESTAMP DEFAULT now()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        date TIMESTAMP NOT NULL,
        location VARCHAR(255),
        details TEXT,
        max_attendees INTEGER,
        created_at TIMESTAMP DEFAULT now(),
        updated_at TIMESTAMP DEFAULT now()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS attendees (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        user_id INTEGER NOT NULL REFERENCES users(id),
        event_id INTEGER NOT NULL REFERENCES events(id),
        email VARCHAR(255) NOT NULL,
        phone_number VARCHAR(50),
        dietary_restrictions TEXT,
        program VARCHAR(255),
        year VARCHAR(50),
        waiver_signed BOOLEAN DEFAULT false,
        checked_in BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT now(),
        updated_at TIMESTAMP DEFAULT now()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        event_id INTEGER REFERENCES events(id),
        user_id INTEGER REFERENCES users(id),
        message TEXT NOT NULL,
        recipients JSON,
        has_read BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT now()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS qr_codes (
        id SERIAL PRIMARY KEY,
        code VARCHAR(255) NOT NULL UNIQUE,
        attendee_id INTEGER NOT NULL REFERENCES attendees(id),
        created_at TIMESTAMP DEFAULT now(),
        checked_in_at TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS song_requests (
        id SERIAL PRIMARY KEY,
        event_id INTEGER NOT NULL REFERENCES events(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        track_name VARCHAR(255) NOT NULL,
        artist_name VARCHAR(255) NOT NULL,
        album_name VARCHAR(255),
        status VARCHAR(50) DEFAULT 'pending',
        requested_by VARCHAR(255),
        created_at TIMESTAMP DEFAULT now(),
        updated_at TIMESTAMP DEFAULT now()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS event_feedback (
        id SERIAL PRIMARY KEY,
        attendee_id INTEGER REFERENCES attendees(id),
        event_id INTEGER REFERENCES events(id),
        rating INTEGER NOT NULL,
        review_text TEXT,
        willing_to_followup BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT now()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS waivers (
        id SERIAL PRIMARY KEY,
        user_id INTEGER,
        event_id INTEGER,
        student_number VARCHAR(50),
        address TEXT,
        phone VARCHAR(20),
        signature VARCHAR(255),
        witness VARCHAR(255),
        waiver_signed_at TIMESTAMP
      )
    `);

    // Ensure columns that may have been added after initial schema
    const addColumnIfMissing = async (table: string, column: string, type: string) => {
      try {
        await query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column} ${type}`);
      } catch { /* column already exists or other non-fatal issue */ }
    };

    await addColumnIfMissing('events', 'details', 'TEXT');
    await addColumnIfMissing('events', 'max_attendees', 'INTEGER');
    await addColumnIfMissing('users', 'admin', 'BOOLEAN DEFAULT false');
    await addColumnIfMissing('users', 'requested_admin_access', 'BOOLEAN DEFAULT false');
    await addColumnIfMissing('notifications', 'user_id', 'INTEGER REFERENCES users(id)');
    await addColumnIfMissing('notifications', 'has_read', 'BOOLEAN DEFAULT false');

    console.log('Database schema verified.');
  } catch (error) {
    console.error('Database schema bootstrap failed:', error);
  }
}

async function start() {
  await fastify.register(cors, {
    origin: true,
    credentials: true,
  });

  await fastify.register(cookie);

  await ensureDatabaseSchema();

  const routeModules = [
    { name: 'user', register: registerUserRoutes },
    { name: 'profile', register: registerProfileRoutes },
    { name: 'events', register: registerEventRoutes },
    { name: 'analytics', register: registerAnalyticsRoutes },
  ];

  for (const mod of routeModules) {
    try {
      await mod.register(fastify, { query });
    } catch (error) {
      fastify.log.error({ err: error }, `Failed to register ${mod.name} routes`);
    }
  }

  try {
    freePort(PORT);
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    console.log(`MacEngage API running on http://localhost:${PORT}`);
  } catch (error) {
    fastify.log.error(error);
    process.exit(1);
  }
}

start();
