function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

export async function registerAnalyticsRoutes(fastify, db) {
  fastify.get('/api/analytics/overview', async (_request, reply) => {
    try {
      const [eventsRes, totalsRes, monthlyRes] = await Promise.all([
        db.query(
          `SELECT e.id,
                  e.name,
                  e.date,
                  e.location,
                  COUNT(a.id)::int AS attendee_count,
                  COUNT(*) FILTER (WHERE COALESCE(a.waiver_signed, false))::int AS waiver_count,
                  COUNT(*) FILTER (WHERE COALESCE(a.checked_in, false))::int AS check_in_count
           FROM events e
           LEFT JOIN attendees a ON a.event_id = e.id
           GROUP BY e.id
           ORDER BY e.date`,
        ),
        db.query(
          `SELECT
             (SELECT COUNT(*)::int FROM events) AS total_events,
             (SELECT COUNT(*)::int FROM attendees) AS total_attendees,
             (SELECT COUNT(*)::int FROM attendees WHERE COALESCE(waiver_signed, false)) AS total_waivers_signed,
             (SELECT COUNT(*)::int FROM attendees WHERE COALESCE(checked_in, false)) AS total_checked_in,
             (SELECT COUNT(*)::int FROM events WHERE date >= NOW()) AS upcoming_events`,
        ),
        db.query(
          `SELECT to_char(e.date, 'YYYY-MM') AS month,
                  COUNT(*) FILTER (WHERE COALESCE(a.checked_in, false))::int AS check_ins
           FROM events e
           LEFT JOIN attendees a ON a.event_id = e.id
           GROUP BY month
           ORDER BY month`,
        ),
      ]);

      const events = eventsRes.rows.map((row) => {
        const attendeeCount = row.attendee_count || 0;
        const waiverCount = row.waiver_count || 0;
        const checkInCount = row.check_in_count || 0;

        return {
          id: row.id,
          name: row.name,
          date: toIso(row.date),
          location: row.location,
          attendeeCount,
          waiverCount,
          checkInCount,
          waiverRate: attendeeCount > 0 ? Math.round((waiverCount / attendeeCount) * 100) : 0,
          checkInRate: attendeeCount > 0 ? Math.round((checkInCount / attendeeCount) * 100) : 0,
        };
      });

      const summaryRow = totalsRes.rows[0] || {};
      const totalAttendees = summaryRow.total_attendees || 0;
      const totalWaiversSigned = summaryRow.total_waivers_signed || 0;
      const totalCheckedIn = summaryRow.total_checked_in || 0;

      return {
        generatedAt: new Date().toISOString(),
        summary: {
          totalEvents: summaryRow.total_events || 0,
          totalAttendees,
          totalWaiversSigned,
          totalCheckedIn,
          waiverRate: totalAttendees > 0 ? Math.round((totalWaiversSigned / totalAttendees) * 100) : 0,
          checkInRate: totalAttendees > 0 ? Math.round((totalCheckedIn / totalAttendees) * 100) : 0,
          upcomingEvents: summaryRow.upcoming_events || 0,
        },
        events,
        monthlyCheckIns: monthlyRes.rows.map((row) => ({
          month: row.month,
          checkIns: row.check_ins || 0,
        })),
      };
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to load analytics');
      return reply.code(500).send({ error: 'Failed to load analytics data' });
    }
  });
}
