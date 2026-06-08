const FIRST_LOGIN_FIRST_NAME = 'New';
const FIRST_LOGIN_LAST_NAME = 'User';

function normalizeAndValidateEmail(emailRaw) {
  const email = String(emailRaw || '').trim().toLowerCase();
  const emailRegex = /^[^\s@]+@mcmaster\.ca$/i;
  if (!emailRegex.test(email)) return null;
  return email;
}

function splitNameFromEmail(email) {
  const local = String(email || '')
    .trim()
    .toLowerCase()
    .split('@')[0] || 'user';
  const parts = local.split(/[._-]+/).filter(Boolean);
  const first = parts[0] || FIRST_LOGIN_FIRST_NAME;
  const last = parts.slice(1).join(' ') || FIRST_LOGIN_LAST_NAME;
  const toTitle = (value) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
  return { firstName: toTitle(first), lastName: toTitle(last) };
}

function toUserResponse(row) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    preferredName: row.preferred_name,
    email: row.email,
    phoneNumber: row.phone_number,
    dob: row.dob,
    dietaryRestrictions: row.dietary_restrictions,
    emergencyContact: row.emergency_contact,
    mediaConsent: row.media_consent,
    program: row.program,
    year: row.year,
    studentNumber: row.student_number,
    pronouns: row.pronouns,
    admin: row.admin,
    requestedAdminAccess: row.requested_admin_access,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function registerProfileRoutes(fastify, db) {
  fastify.post('/api/auth/admin-access/request', async (request, reply) => {
    const { email } = request.body || {};
    const normalizedEmail = normalizeAndValidateEmail(email);

    if (!normalizedEmail) {
      return reply.code(400).send({ error: 'Enter a valid @mcmaster.ca email address.' });
    }

    try {
      let userResult = await db.query(
        `SELECT id
         FROM users
         WHERE lower(email) = lower($1)
         LIMIT 1`,
        [normalizedEmail],
      );

      let userId = userResult.rows[0]?.id;

      if (!userId) {
        const { firstName, lastName } = splitNameFromEmail(normalizedEmail);
        const inserted = await db.query(
          `INSERT INTO users (first_name, last_name, email, requested_admin_access, created_at, updated_at)
           VALUES ($1, $2, $3, true, now(), now())
           RETURNING id`,
          [firstName, lastName, normalizedEmail],
        );
        userId = inserted.rows[0]?.id;
      } else {
        await db.query(
          `UPDATE users
           SET requested_admin_access = true, updated_at = now()
           WHERE id = $1`,
          [userId],
        );
      }

      const updated = await db.query(
        `SELECT id, first_name, last_name, preferred_name, email, phone_number, dob,
                dietary_restrictions, emergency_contact, media_consent, program, year,
                student_number, pronouns, admin, requested_admin_access, created_at, updated_at
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [userId],
      );

      return { success: true, user: updated.rows[0] ? toUserResponse(updated.rows[0]) : null };
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to request admin access');
      return reply.code(500).send({ error: 'Failed to request admin access' });
    }
  });

  fastify.get('/api/auth/profile', async (request, reply) => {
    const { email } = request.query;

    if (!email) {
      return reply.code(400).send({ error: 'Email is required' });
    }

    try {
      const result = await db.query(
        `SELECT id, first_name, last_name, preferred_name, email, phone_number, dob,
                dietary_restrictions, emergency_contact, media_consent, program, year,
                student_number, pronouns, admin, requested_admin_access, created_at, updated_at
         FROM users
         WHERE lower(email) = lower($1)
         LIMIT 1`,
        [email],
      );

      if (!result.rows[0]) {
        return reply.code(404).send({ error: 'User not found' });
      }

      return toUserResponse(result.rows[0]);
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to fetch profile');
      return reply.code(500).send({ error: 'Failed to load profile' });
    }
  });

  fastify.get('/api/auth/users/:id', async (request, reply) => {
    const userId = Number(request.params.id);

    if (Number.isNaN(userId)) {
      return reply.code(400).send({ error: 'Invalid user id' });
    }

    try {
      const result = await db.query(
        `SELECT id, first_name, last_name, preferred_name, email, phone_number, dob,
                dietary_restrictions, emergency_contact, media_consent, program, year,
                student_number, pronouns, admin, requested_admin_access, created_at, updated_at
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [userId],
      );

      if (!result.rows[0]) {
        return reply.code(404).send({ error: 'User not found' });
      }

      return toUserResponse(result.rows[0]);
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to fetch user');
      return reply.code(500).send({ error: 'Failed to load user' });
    }
  });

  fastify.put('/api/auth/users/:id', async (request, reply) => {
    const userId = Number(request.params.id);

    if (Number.isNaN(userId)) {
      return reply.code(400).send({ error: 'Invalid user id' });
    }

    const body = request.body || {};

    const fieldMap = [
      ['firstName', 'first_name'],
      ['lastName', 'last_name'],
      ['preferredName', 'preferred_name'],
      ['email', 'email'],
      ['phoneNumber', 'phone_number'],
      ['dietaryRestrictions', 'dietary_restrictions'],
      ['emergencyContact', 'emergency_contact'],
      ['mediaConsent', 'media_consent'],
      ['program', 'program'],
      ['year', 'year'],
      ['studentNumber', 'student_number'],
      ['pronouns', 'pronouns'],
      ['admin', 'admin'],
      ['requestedAdminAccess', 'requested_admin_access'],
      ['dob', 'dob'],
    ];

    const values = [];
    const sets = ['updated_at = now()'];

    for (const [key, column] of fieldMap) {
      if (Object.prototype.hasOwnProperty.call(body, key)) {
        values.push(body[key]);
        if (column === 'dob') {
          sets.push(`${column} = NULLIF($${values.length}, '')::timestamp`);
        } else {
          sets.push(`${column} = $${values.length}`);
        }
      }
    }

    values.push(userId);

    try {
      const result = await db.query(
        `UPDATE users
         SET ${sets.join(', ')}
         WHERE id = $${values.length}
         RETURNING id, first_name, last_name, preferred_name, email, phone_number, dob,
                   dietary_restrictions, emergency_contact, media_consent, program, year,
                   student_number, pronouns, admin, requested_admin_access, created_at, updated_at`,
        values,
      );

      if (!result.rows[0]) {
        return reply.code(404).send({ error: 'User not found' });
      }

      return toUserResponse(result.rows[0]);
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to update user');
      return reply.code(500).send({ error: 'Failed to update user' });
    }
  });

  fastify.get('/api/auth/admin-access', async (_request, reply) => {
    try {
      const [adminsResult, requestsResult] = await Promise.all([
        db.query(
          `SELECT id, first_name, last_name, preferred_name, email, phone_number, dob,
                  dietary_restrictions, emergency_contact, media_consent, program, year,
                  student_number, pronouns, admin, requested_admin_access, created_at, updated_at
           FROM users
           WHERE admin = true
           ORDER BY id`,
        ),
        db.query(
          `SELECT id, first_name, last_name, preferred_name, email, phone_number, dob,
                  dietary_restrictions, emergency_contact, media_consent, program, year,
                  student_number, pronouns, admin, requested_admin_access, created_at, updated_at
           FROM users
           WHERE requested_admin_access = true
           ORDER BY id`,
        ),
      ]);

      return {
        admins: adminsResult.rows.map(toUserResponse),
        requests: requestsResult.rows.map(toUserResponse),
      };
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to load admin access lists');
      return reply.code(500).send({ error: 'Failed to load admin access lists' });
    }
  });

  async function setAdminAccess(userId, adminValue, requestedValue, reply) {
    try {
      const result = await db.query(
        `UPDATE users
         SET admin = $1, requested_admin_access = $2, updated_at = now()
         WHERE id = $3
         RETURNING id, first_name, last_name, preferred_name, email, phone_number, dob,
                   dietary_restrictions, emergency_contact, media_consent, program, year,
                   student_number, pronouns, admin, requested_admin_access, created_at, updated_at`,
        [adminValue, requestedValue, userId],
      );

      if (!result.rows[0]) {
        return reply.code(404).send({ error: 'User not found' });
      }

      return { success: true, user: toUserResponse(result.rows[0]) };
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to update admin access');
      return reply.code(500).send({ error: 'Failed to update admin access' });
    }
  }

  fastify.post('/api/auth/admin-access/:id/approve', async (request, reply) => {
    const userId = Number(request.params.id);
    if (Number.isNaN(userId)) {
      return reply.code(400).send({ error: 'Invalid user id' });
    }
    return setAdminAccess(userId, true, false, reply);
  });

  fastify.post('/api/auth/admin-access/:id/deny', async (request, reply) => {
    const userId = Number(request.params.id);
    if (Number.isNaN(userId)) {
      return reply.code(400).send({ error: 'Invalid user id' });
    }
    return setAdminAccess(userId, false, false, reply);
  });

  fastify.post('/api/auth/admin-access/:id/revoke', async (request, reply) => {
    const userId = Number(request.params.id);
    if (Number.isNaN(userId)) {
      return reply.code(400).send({ error: 'Invalid user id' });
    }
    return setAdminAccess(userId, false, false, reply);
  });
}
