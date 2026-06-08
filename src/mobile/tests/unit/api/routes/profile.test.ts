import Fastify from "fastify";
import { registerProfileRoutes } from "../../../../../api/src/routes/profile";

function buildApp(query: jest.Mock) {
  const app = Fastify();
  return registerProfileRoutes(app as any, { query }).then(() => app);
}

describe("api profile routes", () => {
  it("exports registerProfileRoutes", () => {
    expect(registerProfileRoutes).toBeDefined();
    expect(typeof registerProfileRoutes).toBe("function");
  });

  it("rejects admin-access request for non-mcmaster email", async () => {
    const query = jest.fn();
    const app = await buildApp(query);

    const response = await app.inject({
      method: "POST",
      url: "/api/auth/admin-access/request",
      payload: { email: "user@gmail.com" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain("@mcmaster.ca");
    expect(query).not.toHaveBeenCalled();

    await app.close();
  });

  it("creates admin-access request for a new user", async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 10 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            first_name: "New",
            last_name: "User",
            preferred_name: null,
            email: "new.user@mcmaster.ca",
            phone_number: null,
            dob: null,
            dietary_restrictions: null,
            emergency_contact: null,
            media_consent: null,
            program: null,
            year: null,
            student_number: null,
            pronouns: null,
            admin: false,
            requested_admin_access: true,
            created_at: "2026-04-01T00:00:00.000Z",
            updated_at: "2026-04-01T00:00:00.000Z",
          },
        ],
      });
    const app = await buildApp(query);

    const response = await app.inject({
      method: "POST",
      url: "/api/auth/admin-access/request",
      payload: { email: "new.user@mcmaster.ca" },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.user.email).toBe("new.user@mcmaster.ca");
    expect(body.user.requestedAdminAccess).toBe(true);

    await app.close();
  });

  it("returns 400 when profile query email is missing", async () => {
    const app = await buildApp(jest.fn());

    const response = await app.inject({
      method: "GET",
      url: "/api/auth/profile",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain("Email is required");

    await app.close();
  });

  it("returns 400 for invalid user id params", async () => {
    const app = await buildApp(jest.fn());

    const getUserResponse = await app.inject({
      method: "GET",
      url: "/api/auth/users/not-a-number",
    });
    expect(getUserResponse.statusCode).toBe(400);

    const putUserResponse = await app.inject({
      method: "PUT",
      url: "/api/auth/users/not-a-number",
      payload: { firstName: "Test" },
    });
    expect(putUserResponse.statusCode).toBe(400);

    const approveResponse = await app.inject({
      method: "POST",
      url: "/api/auth/admin-access/not-a-number/approve",
    });
    expect(approveResponse.statusCode).toBe(400);

    await app.close();
  });
});

