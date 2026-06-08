import Fastify from "fastify";
import { registerEventRoutes } from "../../../../../api/src/routes/events";

function buildApp(query: jest.Mock) {
  // Set DATABASE_URL to enable full route registration (required for all routes to be registered)
  process.env.DATABASE_URL = "postgresql://test:test@localhost/test";
  
  const app = Fastify();
  return registerEventRoutes(app as any, { query }).then(() => app);
}

describe("api events routes", () => {
  it("exports registerEventRoutes", () => {
    expect(registerEventRoutes).toBeDefined();
    expect(typeof registerEventRoutes).toBe("function");
  });

  it("returns upcoming events", async () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    const futureDateISO = futureDate.toISOString();
    
    const query = jest.fn()
      .mockResolvedValueOnce({
        rows: [{ id: 1, name: "Welcome Night", date: futureDateISO, location: "Hall A", details: "Welcome event", maxAttendees: 100, createdAt: new Date(), updatedAt: new Date() }],
      });
    const app = await buildApp(query);

    const response = await app.inject({
      method: "GET",
      url: "/api/events/new",
    });

    expect(response.statusCode).toBe(200);
    const events = response.json();
    expect(Array.isArray(events)).toBe(true);
    expect(events.length).toBeGreaterThan(0);
    expect(events[0]).toHaveProperty("id", 1);
    expect(events[0]).toHaveProperty("name", "Welcome Night");

    await app.close();
  });

  it("returns 400 for invalid attendee event id", async () => {
    const app = await buildApp(jest.fn());

    const response = await app.inject({
      method: "GET",
      url: "/api/events/not-a-number/attendees",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain("Invalid event id");

    await app.close();
  });

  it("returns 400 when check-in qrCode is missing", async () => {
    const app = await buildApp(jest.fn());

    const response = await app.inject({
      method: "POST",
      url: "/api/events/check-in",
      payload: {},
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toContain("QR code is required");

    await app.close();
  });

  it("returns 404 when check-in qr code is not found", async () => {
    const query = jest.fn().mockResolvedValueOnce({
      rows: [
        {
          qr_id: null,
          already_checked_in_at: null,
          attendee_id: null,
          email: null,
          name: null,
          event_name: null,
          updated_attendee_id: null,
          checked_in_at: null,
        },
      ],
    });
    const app = await buildApp(query);

    const response = await app.inject({
      method: "POST",
      url: "/api/events/check-in",
      payload: { qrCode: "missing" },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error).toContain("QR code not found");

    await app.close();
  });

  it("returns 200 with attendee details on successful check-in", async () => {
    const query = jest.fn().mockResolvedValueOnce({
      rows: [
        {
          qr_id: 1,
          already_checked_in_at: null,
          attendee_id: 9,
          email: "test.user@mcmaster.ca",
          name: "Test User",
          event_name: "Welcome Night",
          updated_attendee_id: 9,
          checked_in_at: "2026-04-01T18:05:00.000Z",
        },
      ],
    });
    const app = await buildApp(query);

    const response = await app.inject({
      method: "POST",
      url: "/api/events/check-in",
      payload: { qrCode: "valid-qr" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      attendeeId: 9,
      name: "Test User",
      email: "test.user@mcmaster.ca",
      eventName: "Welcome Night",
      checkedIn: true,
    });

    await app.close();
  });
});

