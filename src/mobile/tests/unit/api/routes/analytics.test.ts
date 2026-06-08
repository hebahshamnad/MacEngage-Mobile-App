import Fastify from "fastify";
import { registerAnalyticsRoutes } from "../../../../../api/src/routes/analytics";

function buildApp(query: jest.Mock) {
  const app = Fastify();
  return registerAnalyticsRoutes(app as any, { query }).then(() => app);
}

describe("api analytics routes", () => {
  it("exports registerAnalyticsRoutes", () => {
    expect(registerAnalyticsRoutes).toBeDefined();
    expect(typeof registerAnalyticsRoutes).toBe("function");
  });

  it("returns analytics overview payload", async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: "Welcome Night",
            date: "2026-04-01T18:00:00.000Z",
            location: "Hall A",
            attendee_count: 10,
            waiver_count: 8,
            check_in_count: 5,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            total_events: 1,
            total_attendees: 10,
            total_waivers_signed: 8,
            total_checked_in: 5,
            upcoming_events: 0,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ month: "2026-04", check_ins: 5 }],
      });

    const app = await buildApp(query);

    const response = await app.inject({
      method: "GET",
      url: "/api/analytics/overview",
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.summary.totalEvents).toBe(1);
    expect(body.summary.totalAttendees).toBe(10);
    expect(body.summary.waiverRate).toBe(80);
    expect(body.summary.checkInRate).toBe(50);
    expect(body.events).toHaveLength(1);
    expect(body.events[0]).toMatchObject({
      id: 1,
      name: "Welcome Night",
      attendeeCount: 10,
      waiverCount: 8,
      checkInCount: 5,
    });
    expect(body.monthlyCheckIns).toEqual([{ month: "2026-04", checkIns: 5 }]);

    await app.close();
  });

  it("returns 500 when db query fails", async () => {
    const query = jest.fn().mockRejectedValueOnce(new Error("db down"));
    const app = await buildApp(query);

    const response = await app.inject({
      method: "GET",
      url: "/api/analytics/overview",
    });

    expect(response.statusCode).toBe(500);
    expect(response.json().error).toContain("Failed to load analytics");

    await app.close();
  });
});

