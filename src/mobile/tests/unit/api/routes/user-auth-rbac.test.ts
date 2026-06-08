import cookie from "@fastify/cookie";
import Fastify from "fastify";
import jwt from "jsonwebtoken";

type UserRow = {
  id: number;
  email: string;
  admin: boolean;
  requested_admin_access: boolean;
  first_name: string;
  last_name: string;
  preferred_name: string | null;
  phone_number: string | null;
  dob: string | null;
  dietary_restrictions: string | null;
  emergency_contact: string | null;
  media_consent: boolean | null;
  program: string | null;
  year: string | null;
  student_number: string | null;
  pronouns: string | null;
  created_at: string;
  updated_at: string;
};

function normalizeEmail(email: string) {
  return String(email || "").trim().toLowerCase();
}

function makeUserRow(overrides: Partial<UserRow>): UserRow {
  const now = new Date("2026-04-01T00:00:00.000Z").toISOString();
  return {
    id: 1,
    email: "student@mcmaster.ca",
    admin: false,
    requested_admin_access: false,
    first_name: "Student",
    last_name: "User",
    preferred_name: null,
    phone_number: null,
    dob: null,
    dietary_restrictions: null,
    emergency_contact: null,
    media_consent: null,
    program: null,
    year: null,
    student_number: null,
    pronouns: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function makeDb(seedUsers: UserRow[]) {
  const usersByEmail = new Map<string, UserRow>();
  const usersById = new Map<number, UserRow>();
  let nextId = 100;

  function setUser(user: UserRow) {
    usersByEmail.set(normalizeEmail(user.email), user);
    usersById.set(user.id, user);
    nextId = Math.max(nextId, user.id + 1);
  }

  seedUsers.forEach(setUser);

  const query = jest.fn(async (sql: string, params: any[] = []) => {
    const compactSql = sql.replace(/\s+/g, " ").trim();

    if (compactSql.includes("CREATE TABLE IF NOT EXISTS user_push_tokens")) {
      return { rows: [] };
    }

    if (compactSql.includes("CREATE INDEX IF NOT EXISTS user_push_tokens_email_idx")) {
      return { rows: [] };
    }

    if (
      compactSql.includes(
        "SELECT id, email, admin, requested_admin_access, first_name, last_name, phone_number, program, year, student_number FROM users WHERE lower(email) = lower($1) LIMIT 1",
      )
    ) {
      const email = normalizeEmail(params[0]);
      const row = usersByEmail.get(email);
      return { rows: row ? [row] : [] };
    }

    if (compactSql.includes("INSERT INTO users (first_name, last_name, email, created_at, updated_at)")) {
      const email = normalizeEmail(params[2]);
      const row = makeUserRow({
        id: nextId++,
        first_name: params[0],
        last_name: params[1],
        email,
      });
      setUser(row);
      return {
        rows: [
          {
            id: row.id,
            email: row.email,
            admin: row.admin,
            requested_admin_access: row.requested_admin_access,
          },
        ],
      };
    }

    if (compactSql.includes("INSERT INTO users (email)")) {
      const email = normalizeEmail(params[0]);
      const row = makeUserRow({
        id: nextId++,
        email,
      });
      setUser(row);
      return {
        rows: [
          {
            id: row.id,
            email: row.email,
            admin: row.admin,
            requested_admin_access: row.requested_admin_access,
          },
        ],
      };
    }

    if (
      compactSql.includes(
        "SELECT n.id, n.event_id, n.message, n.created_at, n.has_read, e.name AS event_name FROM notifications n",
      )
    ) {
      return { rows: [] };
    }

    if (
      compactSql.includes(
        "SELECT n.id, n.event_id, n.message, n.recipients, n.created_at, n.has_read, e.name AS event_name FROM notifications n",
      )
    ) {
      return { rows: [] };
    }

    if (compactSql.includes("UPDATE notifications")) {
      return { rows: [] };
    }

    if (compactSql.includes("INSERT INTO user_push_tokens")) {
      return { rows: [] };
    }

    return { rows: [] };
  });

  return { query };
}

async function buildUserApp(seedUsers: UserRow[] = []) {
  process.env.NODE_ENV = "test";
  process.env.OTP_EXPOSE_DEV_CODE = "true";
  delete process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;

  jest.resetModules();
  // Use require so this works with the current Jest runtime (no VM ESM flag needed).
  const { registerUserRoutes } = require("../../../../../api/src/routes/user");

  const app = Fastify();
  await app.register(cookie);
  const db = makeDb(seedUsers);
  await registerUserRoutes(app as any, db as any);
  return app;
}

describe("api user routes auth + rbac", () => {
  it("rejects OTP request for non-mcmaster email", async () => {
    const app = await buildUserApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/auth/request-otp",
      payload: { email: "user@gmail.com", role: "user" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain("@mcmaster.ca");

    await app.close();
  });

  it("denies admin OTP request for non-admin user", async () => {
    const app = await buildUserApp([
      makeUserRow({
        id: 10,
        email: "student@mcmaster.ca",
        admin: false,
        requested_admin_access: true,
      }),
    ]);

    const response = await app.inject({
      method: "POST",
      url: "/api/auth/request-otp",
      payload: { email: "student@mcmaster.ca", role: "admin" },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().noAdminAccess).toBe(true);
    expect(response.json().requestedAdminAccess).toBe(true);

    await app.close();
  });

  it("allows admin OTP + verification for admin user", async () => {
    const app = await buildUserApp([
      makeUserRow({
        id: 20,
        email: "admin@mcmaster.ca",
        admin: true,
      }),
    ]);

    const requestOtp = await app.inject({
      method: "POST",
      url: "/api/auth/request-otp",
      payload: { email: "admin@mcmaster.ca", role: "admin" },
    });

    expect(requestOtp.statusCode).toBe(200);
    const devOtp = requestOtp.json().devOtp;
    expect(devOtp).toMatch(/^[A-Z0-9]{6}$/);

    const verifyOtp = await app.inject({
      method: "POST",
      url: "/api/auth/verify-otp",
      payload: { email: "admin@mcmaster.ca", otp: devOtp, role: "admin" },
    });

    expect(verifyOtp.statusCode).toBe(200);
    const body = verifyOtp.json();
    expect(body.success).toBe(true);
    expect(body.user.email).toBe("admin@mcmaster.ca");
    expect(body.user.admin).toBe(true);
    expect(typeof body.token).toBe("string");

    await app.close();
  });

  it("locks OTP after repeated invalid attempts", async () => {
    const app = await buildUserApp([
      makeUserRow({
        id: 30,
        email: "student2@mcmaster.ca",
      }),
    ]);

    const requestOtp = await app.inject({
      method: "POST",
      url: "/api/auth/request-otp",
      payload: { email: "student2@mcmaster.ca", role: "user" },
    });
    expect(requestOtp.statusCode).toBe(200);

    for (let i = 0; i < 5; i += 1) {
      const invalid = await app.inject({
        method: "POST",
        url: "/api/auth/verify-otp",
        payload: { email: "student2@mcmaster.ca", otp: "000000", role: "user" },
      });
      expect(invalid.statusCode).toBe(401);
    }

    const locked = await app.inject({
      method: "POST",
      url: "/api/auth/verify-otp",
      payload: { email: "student2@mcmaster.ca", otp: "000000", role: "user" },
    });
    expect(locked.statusCode).toBe(400);
    expect(locked.json().error).toContain("No OTP request found");

    await app.close();
  });

  it("rejects expired OTP", async () => {
    const app = await buildUserApp([
      makeUserRow({
        id: 40,
        email: "student3@mcmaster.ca",
      }),
    ]);

    const baseNow = 1_700_000_000_000;
    const nowSpy = jest.spyOn(Date, "now");
    nowSpy.mockReturnValue(baseNow);

    const requestOtp = await app.inject({
      method: "POST",
      url: "/api/auth/request-otp",
      payload: { email: "student3@mcmaster.ca", role: "user" },
    });

    expect(requestOtp.statusCode).toBe(200);
    const devOtp = requestOtp.json().devOtp;

    nowSpy.mockReturnValue(baseNow + 5 * 60 * 1000 + 1);
    const expired = await app.inject({
      method: "POST",
      url: "/api/auth/verify-otp",
      payload: { email: "student3@mcmaster.ca", otp: devOtp, role: "user" },
    });

    expect(expired.statusCode).toBe(400);
    expect(expired.json().error).toContain("expired");

    nowSpy.mockRestore();
    await app.close();
  });

  it("requires auth for /api/auth/me and returns user when token is valid", async () => {
    const app = await buildUserApp();

    const unauthorized = await app.inject({
      method: "GET",
      url: "/api/auth/me",
    });
    expect(unauthorized.statusCode).toBe(401);

    const token = jwt.sign(
      { user: { id: 7, email: "valid.user@mcmaster.ca" } },
      "teamd-local-secret",
      { expiresIn: "1h" },
    );

    const authorized = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(authorized.statusCode).toBe(200);
    expect(authorized.json().user).toEqual({
      id: 7,
      email: "valid.user@mcmaster.ca",
    });

    await app.close();
  });

  it("requires auth for inbox routes", async () => {
    const app = await buildUserApp();

    const response = await app.inject({
      method: "GET",
      url: "/api/inbox",
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error).toBe("Unauthorized");

    await app.close();
  });
});
