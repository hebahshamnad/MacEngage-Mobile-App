import crypto from "node:crypto";
import jwt from "jsonwebtoken";

const OTP_LENGTH = 6;
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_ALPHANUMERIC_REGEX = /^[A-Z0-9]{6}$/;
const OTP_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const OTP_EXPOSE_DEV_CODE = process.env.OTP_EXPOSE_DEV_CODE === "true";
const GOOGLE_APPS_SCRIPT_WEBHOOK_URL =
  process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
const EMAIL_WEBHOOK_SECRET = process.env.EMAIL_WEBHOOK_SECRET;
const OTP_EMAIL_SUBJECT =
  process.env.OTP_EMAIL_SUBJECT || "Your MES verification code";
const FIRST_LOGIN_FIRST_NAME = "New";
const FIRST_LOGIN_LAST_NAME = "User";
const MCM_DOMAIN = "mcmaster.ca";
const EXPO_PUSH_TOKEN_REGEX = /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;

type OtpEntry = {
  email: string;
  otp: string;
  expiresAt: number;
  attempts: number;
};

const otpStore = new Map<string, OtpEntry>();

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizeAndValidateEmail(emailRaw: string): string | null {
  const email = String(emailRaw || "")
    .trim()
    .toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return null;
  if (!email.endsWith(`@${MCM_DOMAIN}`)) return null;
  return email;
}

function splitNameFromEmail(email: string) {
  const local = normalizeEmail(email).split("@")[0] || "user";
  const parts = local.split(/[._-]+/).filter(Boolean);
  const first = parts[0] || "User";
  const last = parts.slice(1).join(" ") || "User";

  const toTitle = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

  return {
    firstName: toTitle(first),
    lastName: toTitle(last),
  };
}

function getJwtSecret() {
  return process.env.JWT_SECRET || "teamd-local-secret";
}

function generateOtp(): string {
  let otp = "";
  for (let i = 0; i < OTP_LENGTH; i += 1) {
    otp += OTP_CHARSET[crypto.randomInt(0, OTP_CHARSET.length)];
  }
  return otp;
}

function buildOtpEmailHtml(otp: string): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1f2937;">
      <h2 style="color: #7a003c; margin-bottom: 8px;">MES Events Login Verification</h2>
      <p style="margin: 0 0 16px;">Use this one-time password to sign in:</p>
      <div style="font-size: 28px; letter-spacing: 8px; font-weight: 700; color: #111827; padding: 14px 18px; border: 1px solid #e5e7eb; border-radius: 10px; display: inline-block;">
        ${otp}
      </div>
      <p style="margin: 18px 0 0;">This code expires in 5 minutes.</p>
      <p style="margin: 8px 0 0; color: #6b7280; font-size: 14px;">If you did not request this code, you can ignore this email.</p>
    </div>
  `;
}

async function sendOtpEmail(email: string, otp: string): Promise<void> {
  if (!GOOGLE_APPS_SCRIPT_WEBHOOK_URL) {
    if (process.env.NODE_ENV !== "production" && OTP_EXPOSE_DEV_CODE) {
      return;
    }
    throw new Error("Google Apps Script email webhook is not configured.");
  }

  const response = await fetch(GOOGLE_APPS_SCRIPT_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      to: email,
      subject: OTP_EMAIL_SUBJECT,
      text: `Your MES verification code is ${otp}. It expires in 5 minutes.`,
      html: buildOtpEmailHtml(otp),
      otp,
      secret: EMAIL_WEBHOOK_SECRET || "",
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Email send failed: ${response.status} ${detail}`);
  }

  const result = (await response.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
  } | null;

  if (!result?.ok) {
    throw new Error(
      `Email webhook rejected request: ${result?.error || "unknown error"}`,
    );
  }
}

function isProfileComplete(row: any): boolean {
  if (!row) return false;
  const firstName = String(row.first_name || "").trim();
  const lastName = String(row.last_name || "").trim();
  const program = String(row.program || "").trim();
  const year = String(row.year || "").trim();
  const studentNumber = String(row.student_number || "").trim();
  const phoneNumber = String(row.phone_number || "").trim();

  const namesArePlaceholders =
    firstName.toLowerCase() === FIRST_LOGIN_FIRST_NAME.toLowerCase() &&
    lastName.toLowerCase() === FIRST_LOGIN_LAST_NAME.toLowerCase();

  return (
    !namesArePlaceholders &&
    firstName.length > 0 &&
    lastName.length > 0 &&
    program.length > 0 &&
    year.length > 0 &&
    studentNumber.length > 0 &&
    phoneNumber.length > 0
  );
}

function getRequestToken(request) {
  const cookieToken = request.cookies?.["auth-token"];
  if (cookieToken) return cookieToken;

  const authHeader = request.headers?.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  const xAuthToken = request.headers?.["x-auth-token"];
  if (typeof xAuthToken === "string") {
    return xAuthToken;
  }

  return null;
}

function getAuthUserFromRequest(request) {
  const token = getRequestToken(request);
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      user?: { id?: number; email?: string };
    };
    if (!decoded?.user?.email) {
      return null;
    }
    return {
      id: decoded.user.id,
      email: decoded.user.email,
    };
  } catch {
    return null;
  }
}

function toProfileResponse(row) {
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
    updatedAt: row.updated_at,
  };
}

function recipientsIncludeUser(
  rawRecipients: any,
  userId: number,
  userEmail: string,
) {
  if (rawRecipients == null) return true;

  let recipients = rawRecipients;
  if (typeof recipients === "string") {
    try {
      recipients = JSON.parse(recipients);
    } catch {
      recipients = [];
    }
  }

  const normalizedEmail = normalizeEmail(userEmail);

  if (Array.isArray(recipients)) {
    return recipients.some((value) => {
      if (typeof value === "number") return value === userId;
      if (typeof value === "string")
        return normalizeEmail(value) === normalizedEmail;
      return false;
    });
  }

  if (recipients && typeof recipients === "object") {
    const emails = Array.isArray(recipients.emails) ? recipients.emails : [];
    const userIds = Array.isArray(recipients.userIds) ? recipients.userIds : [];
    return (
      emails.some(
        (value) =>
          typeof value === "string" &&
          normalizeEmail(value) === normalizedEmail,
      ) || userIds.some((value) => Number(value) === userId)
    );
  }

  return false;
}

async function getInboxRows(db, userId: number, userEmail: string) {
  // Preferred schema: notifications.user_id + notifications.has_read.
  try {
    const direct = await db.query(
      `SELECT n.id, n.event_id, n.message, n.created_at, n.has_read, e.name AS event_name
       FROM notifications n
       LEFT JOIN events e ON e.id = n.event_id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC
       LIMIT 100`,
      [userId],
    );

    return direct.rows.map((row) => ({
      id: row.id,
      eventId: row.event_id,
      eventName: row.event_name || null,
      message: row.message,
      createdAt: row.created_at,
      read: Boolean(row.has_read),
    }));
  } catch {
    // Fallback schema: notifications.recipients + notifications.has_read.
    const fallback = await db.query(
      `SELECT n.id, n.event_id, n.message, n.recipients, n.created_at, n.has_read,
              e.name AS event_name
       FROM notifications n
       LEFT JOIN events e ON e.id = n.event_id
       ORDER BY n.created_at DESC
       LIMIT 200`,
    );

    return fallback.rows
      .filter((row) => recipientsIncludeUser(row.recipients, userId, userEmail))
      .map((row) => ({
        id: row.id,
        eventId: row.event_id,
        eventName: row.event_name || null,
        message: row.message,
        createdAt: row.created_at,
        read: Boolean(row.has_read),
      }));
  }
}

async function canAccessNotification(
  db,
  notificationId: number,
  userId: number,
  userEmail: string,
) {
  try {
    const byUserId = await db.query(
      `SELECT id
       FROM notifications
       WHERE id = $1 AND user_id = $2
       LIMIT 1`,
      [notificationId, userId],
    );
    if (byUserId.rows[0]) {
      return true;
    }
  } catch {
    // Continue to recipients-based fallback.
  }

  const byRecipients = await db.query(
    `SELECT id, recipients
     FROM notifications
     WHERE id = $1
     LIMIT 1`,
    [notificationId],
  );

  const row = byRecipients.rows[0];
  if (!row) return false;
  return recipientsIncludeUser(row.recipients, userId, userEmail);
}

async function getAlbumArtFromItunes(trackName: string, artistName: string) {
  try {
    const url = new URL("https://itunes.apple.com/search");
    url.searchParams.append("term", `${trackName} ${artistName}`);
    url.searchParams.append("media", "music");
    url.searchParams.append("entity", "song");
    url.searchParams.append("limit", "1");

    const response = await fetch(url.toString());
    if (!response.ok) return null;
    const data = await response.json();
    const track = data?.results?.[0];
    return track?.artworkUrl100?.replace("100x100", "600x600") || null;
  } catch {
    return null;
  }
}

async function findOrCreateUserByEmail(db, email: string) {
  const normalized = normalizeEmail(email);
  const existing = await db.query(
    `SELECT id, email, admin, requested_admin_access, first_name, last_name, phone_number, program, year, student_number
     FROM users
     WHERE lower(email) = lower($1)
     LIMIT 1`,
    [normalized],
  );

  if (existing.rows[0]) {
    const row = existing.rows[0];
    return {
      user: {
        id: row.id,
        email: row.email,
        admin: Boolean(row.admin),
        requestedAdminAccess: Boolean(row.requested_admin_access),
        needsProfileCompletion: !isProfileComplete(row),
      },
      isFirstLogin: false,
    };
  }

  const { firstName, lastName } = splitNameFromEmail(normalized);

  try {
    const inserted = await db.query(
      `INSERT INTO users (first_name, last_name, email, created_at, updated_at)
       VALUES ($1, $2, $3, now(), now())
       RETURNING id, email, admin, requested_admin_access`,
      [firstName, lastName, normalized],
    );
    const row = inserted.rows[0];
    return {
      user: {
        id: row.id,
        email: row.email,
        admin: Boolean(row.admin),
        requestedAdminAccess: Boolean(row.requested_admin_access),
        needsProfileCompletion: true,
      },
      isFirstLogin: true,
    };
  } catch {
    // Fallback for minimal schemas where only email exists.
    const inserted = await db.query(
      `INSERT INTO users (email)
       VALUES ($1)
       RETURNING id, email, admin, requested_admin_access`,
      [normalized],
    );
    const row = inserted.rows[0];
    return {
      user: {
        id: row.id,
        email: row.email,
        admin: Boolean(row.admin),
        requestedAdminAccess: Boolean(row.requested_admin_access),
        needsProfileCompletion: true,
      },
      isFirstLogin: true,
    };
  }
}

async function ensurePushTokenTable(db) {
  await db.query(
    `CREATE TABLE IF NOT EXISTS user_push_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      expo_push_token TEXT NOT NULL,
      platform TEXT NULL,
      device_name TEXT NULL,
      app_ownership TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (user_id, expo_push_token)
    )`,
  );

  await db.query(
    `CREATE INDEX IF NOT EXISTS user_push_tokens_email_idx
     ON user_push_tokens (lower(email))`,
  );
}

export async function registerUserRoutes(fastify, db) {
  try {
    await ensurePushTokenTable(db);
  } catch (error) {
    fastify.log.warn(
      { err: error },
      "Push token table bootstrap failed. Push registration may be unavailable.",
    );
  }

  fastify.post("/api/auth/login", async (request, reply) => {
    try {
      const { email } = request.body || {};
      if (!email || typeof email !== "string") {
        return reply.code(400).send({ error: "Email is required" });
      }

      const { user } = await findOrCreateUserByEmail(db, email);
      const token = jwt.sign(
        {
          user: { id: user.id, email: user.email },
        },
        getJwtSecret(),
        { expiresIn: "24h" },
      );

      reply.setCookie("auth-token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24,
        path: "/",
      });

      return reply.send({
        success: true,
        user: { id: user.id, email: user.email },
        token,
      });
    } catch (error) {
      fastify.log.error({ err: error }, "User login error");
      return reply.code(500).send({ error: "Internal server error" });
    }
  });

  fastify.post("/api/auth/request-otp", async (request, reply) => {
    try {
      const { email, role } = request.body || {};
      const normalizedEmail = normalizeAndValidateEmail(String(email || ""));
      const requestedRole = role === "admin" ? "admin" : "user";

      if (!normalizedEmail) {
        return reply
          .code(400)
          .send({ error: "Enter a valid @mcmaster.ca email address." });
      }

      const { user } = await findOrCreateUserByEmail(db, normalizedEmail);
      if (requestedRole === "admin" && !user.admin) {
        return reply.code(403).send({
          error: "You do not have admin access.",
          noAdminAccess: true,
          requestedAdminAccess: Boolean(user.requestedAdminAccess),
        });
      }

      const otp = generateOtp();
      const expiresAt = Date.now() + OTP_EXPIRY_MS;
      otpStore.set(normalizedEmail, {
        email: normalizedEmail,
        otp,
        expiresAt,
        attempts: 0,
      });

      await sendOtpEmail(normalizedEmail, otp);

      return reply.send({
        success: true,
        message: "OTP sent successfully.",
        expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
        ...(OTP_EXPOSE_DEV_CODE ? { devOtp: otp } : {}),
      });
    } catch (error) {
      fastify.log.error({ err: error }, "Request OTP error");
      const { email } = request.body || {};
      const normalizedEmail = normalizeAndValidateEmail(String(email || ""));
      if (normalizedEmail) otpStore.delete(normalizedEmail);
      return reply.code(500).send({ error: "Failed to send OTP." });
    }
  });

  fastify.post("/api/auth/verify-otp", async (request, reply) => {
    try {
      const { email, otp, role } = request.body || {};
      const normalizedEmail = normalizeAndValidateEmail(String(email || ""));
      const requestedRole = role === "admin" ? "admin" : "user";

      if (!normalizedEmail) {
        return reply
          .code(400)
          .send({ error: "Enter a valid @mcmaster.ca email address." });
      }

      const otpValue = String(otp || "").trim();
      if (!OTP_ALPHANUMERIC_REGEX.test(otpValue.toUpperCase())) {
        return reply
          .code(400)
          .send({ error: "OTP must be a 6-character alphanumeric code." });
      }

      const entry = otpStore.get(normalizedEmail);
      if (!entry) {
        return reply
          .code(400)
          .send({ error: "No OTP request found for this email." });
      }

      if (Date.now() > entry.expiresAt) {
        otpStore.delete(normalizedEmail);
        return reply
          .code(400)
          .send({ error: "OTP expired. Please request a new code." });
      }

      if (entry.otp !== otpValue.toUpperCase()) {
        entry.attempts += 1;
        if (entry.attempts >= 5) {
          otpStore.delete(normalizedEmail);
        } else {
          otpStore.set(normalizedEmail, entry);
        }
        return reply.code(401).send({ error: "Invalid OTP." });
      }

      otpStore.delete(normalizedEmail);
      const { user, isFirstLogin } = await findOrCreateUserByEmail(
        db,
        normalizedEmail,
      );
      if (requestedRole === "admin" && !user.admin) {
        return reply.code(403).send({
          error: "You do not have admin access.",
          noAdminAccess: true,
          requestedAdminAccess: Boolean(user.requestedAdminAccess),
        });
      }

      const token = jwt.sign(
        {
          user: { id: user.id, email: user.email },
        },
        getJwtSecret(),
        { expiresIn: "24h" },
      );

      reply.setCookie("auth-token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24,
        path: "/",
      });

      return reply.send({
        success: true,
        user: { id: user.id, email: user.email, admin: Boolean(user.admin) },
        isFirstLogin,
        needsProfileCompletion: Boolean(user.needsProfileCompletion),
        token,
      });
    } catch (error) {
      fastify.log.error({ err: error }, "Verify OTP error");
      return reply.code(500).send({ error: "Failed to verify OTP." });
    }
  });

  fastify.post("/api/auth/logout", async (_request, reply) => {
    reply.clearCookie("auth-token", { path: "/" });
    return reply.send({ success: true });
  });

  fastify.get("/api/auth/me", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser) {
      return reply.code(401).send({ error: "Unauthorized" });
    }
    return reply.send({ user: authUser });
  });

  fastify.post("/api/push/register", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.id || !authUser.email) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const { pushToken, platform, deviceName, appOwnership } = (request.body ||
      {}) as {
      pushToken?: string;
      platform?: string;
      deviceName?: string;
      appOwnership?: string;
    };

    const normalizedToken = String(pushToken || "").trim();
    if (!EXPO_PUSH_TOKEN_REGEX.test(normalizedToken)) {
      return reply.code(400).send({ error: "Invalid Expo push token." });
    }

    try {
      await ensurePushTokenTable(db);
      await db.query(
        `INSERT INTO user_push_tokens
          (user_id, email, expo_push_token, platform, device_name, app_ownership, updated_at)
         VALUES
          ($1, $2, $3, $4, $5, $6, now())
         ON CONFLICT (user_id, expo_push_token)
         DO UPDATE SET
           email = EXCLUDED.email,
           platform = EXCLUDED.platform,
           device_name = EXCLUDED.device_name,
           app_ownership = EXCLUDED.app_ownership,
           updated_at = now()`,
        [
          authUser.id,
          normalizeEmail(authUser.email),
          normalizedToken,
          platform ? String(platform) : null,
          deviceName ? String(deviceName) : null,
          appOwnership ? String(appOwnership) : null,
        ],
      );

      return reply.send({ success: true });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to register push token");
      return reply.code(500).send({ error: "Failed to register push token" });
    }
  });

  fastify.get("/api/profile", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    try {
      const result = await db.query(
        `SELECT id, first_name, last_name, preferred_name, email, phone_number, dob,
                dietary_restrictions, emergency_contact, media_consent, program, year,
                student_number, pronouns, updated_at
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [authUser.id],
      );

      if (!result.rows[0]) {
        return reply.code(404).send({ error: "User not found" });
      }

      return reply.send(toProfileResponse(result.rows[0]));
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to fetch user profile");
      return reply.code(500).send({ error: "Failed to load profile" });
    }
  });

  fastify.put("/api/profile", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const body = request.body || {};
    const fieldMap = [
      ["firstName", "first_name"],
      ["lastName", "last_name"],
      ["preferredName", "preferred_name"],
      ["email", "email"],
      ["phoneNumber", "phone_number"],
      ["dietaryRestrictions", "dietary_restrictions"],
      ["emergencyContact", "emergency_contact"],
      ["mediaConsent", "media_consent"],
      ["program", "program"],
      ["year", "year"],
      ["studentNumber", "student_number"],
      ["pronouns", "pronouns"],
      ["dob", "dob"],
    ];

    const values = [];
    const sets = ["updated_at = now()"];

    for (const [key, column] of fieldMap) {
      if (Object.prototype.hasOwnProperty.call(body, key)) {
        values.push(body[key]);
        if (column === "dob") {
          sets.push(`${column} = NULLIF($${values.length}, '')::timestamp`);
        } else {
          sets.push(`${column} = $${values.length}`);
        }
      }
    }

    values.push(authUser.id);

    try {
      const updated = await db.query(
        `UPDATE users
         SET ${sets.join(", ")}
         WHERE id = $${values.length}
         RETURNING id, first_name, last_name, preferred_name, email, phone_number, dob,
                   dietary_restrictions, emergency_contact, media_consent, program, year,
                   student_number, pronouns, updated_at`,
        values,
      );

      if (!updated.rows[0]) {
        return reply.code(404).send({ error: "User not found" });
      }

      return reply.send(toProfileResponse(updated.rows[0]));
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to update user profile");
      return reply.code(500).send({ error: "Failed to update profile" });
    }
  });

  fastify.get("/api/events/:id", async (request, reply) => {
    const eventId = Number(request.params.id);
    if (Number.isNaN(eventId)) {
      return reply.code(400).send({ error: "Invalid event id" });
    }

    try {
      const result = await db.query(
        `SELECT e.id, e.name, e.date, e.location, e.details,
        e.max_attendees AS "maxAttendees",
        COUNT(a.id)::int AS "attendeeCount",
        e.created_at, e.updated_at
 FROM events e
 LEFT JOIN attendees a ON a.event_id = e.id
 WHERE e.id = $1
 GROUP BY e.id
 LIMIT 1`,
        [eventId],
      );

      if (!result.rows[0]) {
        return reply.code(404).send({ error: "Event not found" });
      }
      return reply.send(result.rows[0]);
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to fetch event");
      return reply.code(500).send({ error: "Failed to load event" });
    }
  });

  fastify.get("/api/users/me/registrations", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    try {
      const registrations = await db.query(
        `SELECT a.id AS attendee_id, q.code AS qr,
                e.id AS event_id, e.name AS event_name, e.date AS event_date, e.location AS event_location
         FROM attendees a
         LEFT JOIN events e ON e.id = a.event_id
         LEFT JOIN qr_codes q ON q.attendee_id = a.id
         WHERE a.user_id = $1
         ORDER BY e.date`,
        [authUser.id],
      );

      return reply.send({
        events: registrations.rows.map((row) => ({
          attendeeId: row.attendee_id,
          qr: row.qr,
          eventId: row.event_id,
          eventName: row.event_name,
          eventDate: row.event_date,
          eventLocation: row.event_location,
        })),
      });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to fetch registrations");
      return reply.code(500).send({ error: "Failed to fetch registrations" });
    }
  });

  fastify.get(
    "/api/users/me/registrations/:eventId",
    async (request, reply) => {
      const authUser = getAuthUserFromRequest(request);
      if (!authUser?.id) {
        return reply.code(401).send({ error: "Unauthorized" });
      }

      const eventId = Number(request.params.eventId);
      if (Number.isNaN(eventId)) {
        return reply.code(400).send({ error: "Invalid event id" });
      }

      try {
        const result = await db.query(
          `SELECT a.id AS attendee_id, a.waiver_signed, a.checked_in,
                q.code AS qr_code, q.checked_in_at AS qr_checked_in_at,
                e.id AS event_id, e.name AS event_name, e.date AS event_date, e.location AS event_location, e.details AS event_details,
                u.id AS user_id, u.first_name, u.last_name, u.email, u.dietary_restrictions, u.media_consent
         FROM attendees a
         LEFT JOIN users u ON u.id = a.user_id
         LEFT JOIN events e ON e.id = a.event_id
         LEFT JOIN qr_codes q ON q.attendee_id = a.id
         WHERE a.user_id = $1 AND a.event_id = $2
         LIMIT 1`,
          [authUser.id, eventId],
        );

        if (!result.rows[0]) {
          return reply
            .code(404)
            .send({ error: "Registration not found for this event" });
        }

        const row = result.rows[0];
        return reply.send({
          user: {
            id: row.user_id,
            firstName: row.first_name,
            lastName: row.last_name,
            email: row.email,
            dietaryRestrictions: row.dietary_restrictions,
            mediaConsent: row.media_consent,
          },
          registration: {
            attendeeId: row.attendee_id,
            waiverSigned: row.waiver_signed,
            checkedIn: row.checked_in,
            qrCode: row.qr_code,
            qrCheckedInAt: row.qr_checked_in_at,
          },
          event: {
            id: row.event_id,
            name: row.event_name,
            date: row.event_date,
            location: row.event_location,
            details: row.event_details,
          },
        });
      } catch (error) {
        fastify.log.error(
          { err: error },
          "Failed to fetch registration details",
        );
        return reply.code(500).send({ error: "Failed to fetch registration" });
      }
    },
  );

  fastify.post("/api/events/:id/register", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const eventId = Number(request.params.id);
    if (Number.isNaN(eventId)) {
      return reply.code(400).send({ error: "Invalid event id" });
    }

    try {
      const existing = await db.query(
        `SELECT a.id, q.code
         FROM attendees a
         LEFT JOIN qr_codes q ON q.attendee_id = a.id
         WHERE a.user_id = $1 AND a.event_id = $2
         LIMIT 1`,
        [authUser.id, eventId],
      );

      if (existing.rows[0]) {
        return reply.send({
          success: true,
          attendeeId: existing.rows[0].id,
          qr: existing.rows[0].code,
        });
      }

      const userResult = await db.query(
        `SELECT first_name, last_name, email, phone_number, dietary_restrictions, program, year
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [authUser.id],
      );

      if (!userResult.rows[0]) {
        return reply.code(404).send({ error: "User not found" });
      }

      const user = userResult.rows[0];
      const attendee = await db.query(
        `INSERT INTO attendees
           (name, user_id, event_id, email, phone_number, dietary_restrictions, program, year, created_at, updated_at)
         VALUES
           ($1, $2, $3, $4, $5, $6, $7, $8, now(), now())
         RETURNING id`,
        [
          `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
            user.email,
          authUser.id,
          eventId,
          user.email,
          user.phone_number || null,
          user.dietary_restrictions || null,
          user.program || null,
          user.year || null,
        ],
      );

      const attendeeId = attendee.rows[0].id;
      const qr = `QR-${crypto.randomBytes(16).toString("hex")}`;
      await db.query(
        `INSERT INTO qr_codes (code, attendee_id, created_at)
         VALUES ($1, $2, now())`,
        [qr, attendeeId],
      );

      return reply.send({ success: true, attendeeId, qr });
    } catch (error) {
      fastify.log.error({ err: error }, "Registration failed");
      return reply.code(500).send({ error: "Registration failed" });
    }
  });

  // ── Replace these two waiver route handlers in your routes file ──────────────
  // The GET was returning raw snake_case DB rows; now maps to camelCase.
  // The POST was fine for submission but lacked the conflict-safe upsert check.

  fastify.get(
    "/api/users/me/registrations/:eventId/waiver",
    async (request, reply) => {
      const authUser = getAuthUserFromRequest(request);
      if (!authUser?.id) {
        return reply.code(401).send({ error: "Unauthorized" });
      }

      const eventId = Number(request.params.eventId);
      if (Number.isNaN(eventId)) {
        return reply.code(400).send({ error: "Invalid event id" });
      }

      try {
        const result = await db.query(
          `SELECT user_id, event_id, student_number, address, telephone,
              participant_signature, witness_signature, waiver_signed_at
       FROM waivers
       WHERE user_id = $1 AND event_id = $2
       LIMIT 1`,
          [authUser.id, eventId],
        );

        if (!result.rows[0]) {
          return reply.send({ waiver: null });
        }

        const row = result.rows[0];

        // ✅ Map snake_case → camelCase so clients don't have to guess
        return reply.send({
          waiver: {
            userId: row.user_id,
            eventId: row.event_id,
            studentNumber: row.student_number,
            address: row.address,
            phone: row.telephone,
            signature: row.participant_signature,
            witness: row.witness_signature,
            waiverSignedAt: row.waiver_signed_at,
          },
        });
      } catch (error) {
        fastify.log.error({ err: error }, "Failed to fetch waiver");
        return reply.code(500).send({ error: "Failed to fetch waiver" });
      }
    },
  );

  fastify.post(
    "/api/users/me/registrations/:eventId/waiver",
    async (request, reply) => {
      const authUser = getAuthUserFromRequest(request);
      if (!authUser?.id) {
        return reply.code(401).send({ error: "Unauthorized" });
      }

      const eventId = Number(request.params.eventId);
      if (Number.isNaN(eventId)) {
        return reply.code(400).send({ error: "Invalid event id" });
      }

      const { studentNumber, address, phone, signature, witness } =
        request.body || {};

      const missing = [];
      if (!studentNumber) missing.push("studentNumber");
      if (!address) missing.push("address");
      if (!phone) missing.push("phone");
      if (!signature) missing.push("signature");
      if (!witness) missing.push("witness");

      if (missing.length > 0) {
        return reply.code(400).send({
          error: `Missing required waiver fields: ${missing.join(", ")}`,
        });
      }

      try {
        // 1. Ensure user is registered for this event
        const attendee = await db.query(
          `SELECT id FROM attendees WHERE user_id = $1 AND event_id = $2 LIMIT 1`,
          [authUser.id, eventId],
        );

        if (!attendee.rows[0]) {
          return reply
            .code(404)
            .send({ error: "Registration not found for this event" });
        }

        const attendeeId = attendee.rows[0].id;

        // 2. Check if waiver already exists
        const existing = await db.query(
          `SELECT id FROM waivers WHERE user_id = $1 AND event_id = $2 LIMIT 1`,
          [authUser.id, eventId],
        );

        if (!existing.rows[0]) {
          // 3. Plain insert — no ON CONFLICT needed
          await db.query(
            `INSERT INTO waivers
           (user_id, event_id, student_number, address, telephone, participant_signature, witness_signature, waiver_signed_at)
         VALUES
           ($1, $2, $3, $4, $5, $6, $7, now())`,
            [
              authUser.id,
              eventId,
              studentNumber,
              address,
              phone,
              signature,
              witness,
            ],
          );

          // 4. Mark attendee record as waiver signed
          await db.query(
            `UPDATE attendees SET waiver_signed = true WHERE id = $1`,
            [attendeeId],
          );
        }

        return reply.send({ success: true, waiverSigned: true });
      } catch (error) {
        fastify.log.error({ err: error }, "Failed to submit waiver");
        return reply.code(500).send({ error: "Failed to submit waiver" });
      }
    },
  );
  fastify.post("/api/events/:eventId/feedback", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const eventId = Number((request.params as any).eventId);
    if (Number.isNaN(eventId)) {
      return reply.code(400).send({ error: "Invalid event id" });
    }

    const { rating, comment, willingToFollowup } = (request.body as any) || {};
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return reply
        .code(400)
        .send({ error: "Rating must be an integer from 1 to 5" });
    }

    const safeReviewText =
      typeof comment === "string" && comment.trim().length > 0
        ? comment.trim()
        : "0";
    if (safeReviewText.length > 2000) {
      return reply.code(400).send({ error: "Feedback text is too long" });
    }

    try {
      // 1. Check event exists and is in the past
      const eventResult = await db.query(
        `SELECT id, date FROM events WHERE id = $1 LIMIT 1`,
        [eventId],
      );
      if (!eventResult.rows[0]) {
        return reply.code(404).send({ error: "Event not found" });
      }
      if (new Date(eventResult.rows[0].date).getTime() > Date.now()) {
        return reply
          .code(400)
          .send({ error: "Feedback is only available after the event" });
      }

      // 2. Check attendance
      const attendee = await db.query(
        `SELECT id FROM attendees WHERE user_id = $1 AND event_id = $2 LIMIT 1`,
        [authUser.id, eventId],
      );
      if (!attendee.rows[0]) {
        return reply
          .code(404)
          .send({ error: "Registration not found for this event" });
      }

      // 3. Insert — use the correct table name from your schema
      const inserted = await db.query(
        `INSERT INTO event_reviews (attendee_id, event_id, rating, review_text, willing_to_followup)
   VALUES ($1, $2, $3, $4, $5)
   RETURNING *`,
        [
          attendee.rows[0].id,
          eventId,
          rating,
          safeReviewText,
          Boolean(willingToFollowup ?? false),
        ],
      );

      return reply.send({ success: true, feedback: inserted.rows[0] });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to submit feedback");
      return reply.code(500).send({ error: "Failed to submit feedback" });
    }
  });

  fastify.get("/api/inbox", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.email || !authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    try {
      const notifications = await getInboxRows(db, authUser.id, authUser.email);
      return reply.send(notifications);
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to fetch inbox");
      return reply.send([]);
    }
  });

  fastify.patch("/api/inbox/:id/read", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.email || !authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const notificationId = Number(request.params.id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return reply.code(400).send({ error: "Invalid notification id" });
    }

    try {
      const allowed = await canAccessNotification(
        db,
        notificationId,
        authUser.id,
        authUser.email,
      );
      if (!allowed) {
        return reply.code(404).send({ error: "Notification not found" });
      }

      const updated = await db.query(
        `UPDATE notifications
         SET has_read = true
         WHERE id = $1
         RETURNING id`,
        [notificationId],
      );

      if (!updated.rows[0]) {
        return reply.code(404).send({ error: "Notification not found" });
      }

      return reply.send({ success: true, id: updated.rows[0].id });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to mark notification as read");
      return reply.code(500).send({ error: "Failed to update notification" });
    }
  });

  fastify.patch("/api/inbox/read-all", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.email || !authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    try {
      try {
        const updated = await db.query(
          `UPDATE notifications
           SET has_read = true
           WHERE user_id = $1 AND COALESCE(has_read, false) = false
           RETURNING id`,
          [authUser.id],
        );
        if (updated.rows) {
          return reply.send({
            success: true,
            updatedCount: updated.rows.length,
          });
        }
      } catch {
        // Continue to recipients-based fallback.
      }

      const visible = await getInboxRows(db, authUser.id, authUser.email);
      const unreadIds = visible.filter((n) => !n.read).map((n) => n.id);

      if (unreadIds.length === 0) {
        return reply.send({ success: true, updatedCount: 0 });
      }

      await db.query(
        `UPDATE notifications
         SET has_read = true
         WHERE id = ANY($1::int[])`,
        [unreadIds],
      );

      return reply.send({ success: true, updatedCount: unreadIds.length });
    } catch (error) {
      fastify.log.error(
        { err: error },
        "Failed to mark all notifications as read",
      );
      return reply.code(500).send({ error: "Failed to update notifications" });
    }
  });

  fastify.patch("/api/inbox/:id/unread", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.email || !authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const notificationId = Number(request.params.id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return reply.code(400).send({ error: "Invalid notification id" });
    }

    try {
      const allowed = await canAccessNotification(
        db,
        notificationId,
        authUser.id,
        authUser.email,
      );
      if (!allowed) {
        return reply.code(404).send({ error: "Notification not found" });
      }

      const updated = await db.query(
        `UPDATE notifications
         SET has_read = false
         WHERE id = $1
         RETURNING id`,
        [notificationId],
      );

      if (!updated.rows[0]) {
        return reply.code(404).send({ error: "Notification not found" });
      }

      return reply.send({ success: true, id: updated.rows[0].id });
    } catch (error) {
      fastify.log.error(
        { err: error },
        "Failed to mark notification as unread",
      );
      return reply.code(500).send({ error: "Failed to update notification" });
    }
  });

  fastify.get("/api/itunes/search", async (request, reply) => {
    const query = (request.query?.query || "").toString().trim();
    if (!query) {
      return reply.code(400).send({ error: "Search query is required" });
    }

    try {
      const url = new URL("https://itunes.apple.com/search");
      url.searchParams.append("term", query);
      url.searchParams.append("media", "music");
      url.searchParams.append("entity", "song");
      url.searchParams.append("limit", "15");

      const response = await fetch(url.toString());
      if (!response.ok) {
        return reply
          .code(400)
          .send({ error: `iTunes API error: ${response.statusText}` });
      }

      const data = await response.json();
      const tracks = (data?.results || []).map((track: any) => ({
        id: track.trackId,
        name: track.trackName,
        artist: track.artistName,
        album: track.collectionName || "Unknown",
        image: track.artworkUrl100?.replace("100x100", "600x600") || "",
        previewUrl: track.previewUrl || null,
      }));

      return reply.send({ tracks });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to search iTunes");
      return reply.code(500).send({ error: "Failed to search iTunes" });
    }
  });

  fastify.get("/api/itunes/trending", async (_request, reply) => {
    try {
      const trendingArtists = [
        "Taylor Swift",
        "The Weeknd",
        "Dua Lipa",
        "Drake",
        "Bad Bunny",
      ];
      const randomArtist =
        trendingArtists[Math.floor(Math.random() * trendingArtists.length)];

      const url = new URL("https://itunes.apple.com/search");
      url.searchParams.append("term", randomArtist);
      url.searchParams.append("media", "music");
      url.searchParams.append("entity", "song");
      url.searchParams.append("limit", "20");

      const response = await fetch(url.toString());
      if (!response.ok) {
        return reply
          .code(400)
          .send({ error: `iTunes API error: ${response.statusText}` });
      }

      const data = await response.json();
      const tracks = (data?.results || [])
        .slice(0, 20)
        .map((track: any, index: number) => ({
          id: track.trackId,
          name: track.trackName,
          artist: track.artistName,
          album: track.collectionName || "Unknown",
          image: track.artworkUrl100?.replace("100x100", "600x600") || "",
          previewUrl: track.previewUrl || null,
          popularity: 100 - index * 5,
          rank: index + 1,
        }));

      return reply.send({ tracks });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to load trending tracks");
      return reply.code(500).send({ error: "Failed to fetch trending tracks" });
    }
  });

  fastify.get("/api/events/:eventId/song-requests", async (request, reply) => {
    const eventId = Number(request.params.eventId);
    if (Number.isNaN(eventId)) {
      return reply.code(400).send({ error: "Invalid event ID" });
    }

    try {
      const result = await db.query(
        `SELECT id, track_name, artist_name, album_name, status, requested_by, created_at, user_id
         FROM song_requests
         WHERE event_id = $1
         ORDER BY created_at DESC`,
        [eventId],
      );

      const rows = await Promise.all(
        result.rows.map(async (row) => ({
          id: row.id,
          trackName: row.track_name,
          artistName: row.artist_name,
          albumName: row.album_name,
          status: row.status,
          requestedBy: row.requested_by,
          createdAt: row.created_at,
          userId: row.user_id,
          albumArt: await getAlbumArtFromItunes(
            row.track_name,
            row.artist_name,
          ),
        })),
      );

      return reply.send(rows);
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to load song requests");
      return reply.code(500).send({ error: "Failed to fetch song requests" });
    }
  });

  fastify.post("/api/events/:eventId/song-requests", async (request, reply) => {
    const authUser = getAuthUserFromRequest(request);
    if (!authUser?.id) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const eventId = Number(request.params.eventId);
    if (Number.isNaN(eventId)) {
      return reply.code(400).send({ error: "Invalid event ID" });
    }

    const body = request.body || {};
    const trackName = (body.trackName || "").toString().trim();
    const artistName = (body.artistName || "").toString().trim();
    const albumName = (body.albumName || "").toString().trim();

    if (!trackName || !artistName) {
      return reply
        .code(400)
        .send({ error: "Missing required fields: trackName, artistName" });
    }

    try {
      const user = await db.query(
        `SELECT first_name, last_name
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [authUser.id],
      );

      const fullName = user.rows[0]
        ? `${user.rows[0].first_name || ""} ${user.rows[0].last_name || ""}`.trim()
        : authUser.email;

      const inserted = await db.query(
        `INSERT INTO song_requests
           (event_id, user_id, track_name, artist_name, album_name, status, requested_by, created_at, updated_at)
         VALUES
           ($1, $2, $3, $4, $5, 'pending', $6, now(), now())
         RETURNING id, track_name, artist_name, album_name, status, requested_by, created_at, user_id`,
        [
          eventId,
          authUser.id,
          trackName,
          artistName,
          albumName || null,
          fullName || authUser.email,
        ],
      );

      const row = inserted.rows[0];
      return reply.code(201).send({
        id: row.id,
        trackName: row.track_name,
        artistName: row.artist_name,
        albumName: row.album_name,
        status: row.status,
        requestedBy: row.requested_by,
        createdAt: row.created_at,
        userId: row.user_id,
        albumArt: await getAlbumArtFromItunes(row.track_name, row.artist_name),
      });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to create song request");
      return reply.code(500).send({ error: "Failed to create song request" });
    }
  });

  fastify.delete(
    "/api/events/:eventId/song-requests/:requestId",
    async (request, reply) => {
      const authUser = getAuthUserFromRequest(request);
      if (!authUser?.id) {
        return reply.code(401).send({ error: "Unauthorized" });
      }

      const eventId = Number(request.params.eventId);
      const requestId = Number(request.params.requestId);
      if (Number.isNaN(eventId) || Number.isNaN(requestId)) {
        return reply.code(400).send({ error: "Invalid event or request ID" });
      }

      try {
        const deleted = await db.query(
          `DELETE FROM song_requests
         WHERE id = $1 AND event_id = $2 AND user_id = $3
         RETURNING id`,
          [requestId, eventId, authUser.id],
        );

        if (!deleted.rows[0]) {
          return reply.code(404).send({ error: "Song request not found" });
        }

        return reply.send({ success: true, deleted: deleted.rows[0] });
      } catch (error) {
        fastify.log.error({ err: error }, "Failed to delete song request");
        return reply.code(500).send({ error: "Failed to delete song request" });
      }
    },
  );
}
