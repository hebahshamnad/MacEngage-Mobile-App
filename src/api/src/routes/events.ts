import jwt from 'jsonwebtoken';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'teamd-local-secret';
}

function getRequestToken(request) {
  const cookieToken = request.cookies?.['auth-token'];
  if (cookieToken) return cookieToken;

  const authHeader = request.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }

  const xAuthToken = request.headers?.['x-auth-token'];
  if (typeof xAuthToken === 'string') {
    return xAuthToken;
  }

  return null;
}

function getAuthUserFromRequest(request) {
  const token = getRequestToken(request);
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, getJwtSecret());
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

function tokenize(value) {
  if (!value) return [];
  return String(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
}

function overlapCount(sourceTokens, targetText) {
  if (!sourceTokens.length || !targetText) return 0;
  const targetTokens = new Set(tokenize(targetText));
  let count = 0;
  for (const token of sourceTokens) {
    if (targetTokens.has(token)) count += 1;
  }
  return count;
}

function scoreEvent(event, context) {
  const {
    profileRow,
    historicalEventTokenList,
    historicalEventProfiles,
    hasHistoricalLgbtqNonBinaryInterest,
  } = context;

  const profileProgram = profileRow?.program ? String(profileRow.program).toLowerCase() : '';
  const profileYear = profileRow?.year ? String(profileRow.year).toLowerCase() : '';
  const profileDietaryTokens = tokenize(profileRow?.dietary_restrictions);
  const profilePronounsTokens = tokenize(profileRow?.pronouns);
  const programIsCsRelated = /(computer\s*science|software\s*eng|software\s*engineering|computer\s*eng|computer\s*engineering)/.test(profileProgram);
  const profileYearNumeric = Number.parseInt(String(profileRow?.year ?? ''), 10);
  const isUpperYear = !Number.isNaN(profileYearNumeric) && profileYearNumeric >= 4;
  const isFirstYear = !Number.isNaN(profileYearNumeric) && profileYearNumeric === 1;
  const rawPronouns = String(profileRow?.pronouns ?? '').toLowerCase();
  const normalizedPronouns = rawPronouns.replace(/\s+/g, '');
  const isTheyThem = /\bthey\s*\/\s*them\b/.test(rawPronouns) || normalizedPronouns.includes('theythem');
  const isSheHer = /\bshe\s*\/\s*her\b/.test(rawPronouns) || normalizedPronouns.includes('sheher');
  const isHeHim = /\bhe\s*\/\s*him\b/.test(rawPronouns) || normalizedPronouns.includes('hehim');

  const eventNameText = `${event.name ?? ''}`.toLowerCase();
  const eventDetailsText = `${event.details ?? ''}`.toLowerCase();
  const eventNameAndDetailsText = `${event.name ?? ''} ${event.details ?? ''}`.toLowerCase();
  const searchableText = `${event.name ?? ''} ${event.location ?? ''} ${event.details ?? ''}`.toLowerCase();
  const isHackathonEvent = /\bhackathon\b/.test(eventNameAndDetailsText);
  const isCapstoneEvent = /\bcapstone\b/.test(eventNameAndDetailsText);
  const isAlumniEvent = /\balumni\b/.test(eventNameAndDetailsText);
  const isWelcomeOrNewStudentEvent = /(\bnew\s+students?\b|\bfirst\s*year\b|\bfrosh\b|\borientation\b|\bwelcome\s+(week|session|program|event)\b)/.test(eventNameAndDetailsText);
  const isWomenGirlsEvent = /\b(women|woman|girls?|ladies|female)\b/.test(searchableText);
  const isMenBoysEvent = /\b(men|man|boys?|gentlemen|male)\b/.test(searchableText);
  const isLgbtqNonBinaryEvent = /\b(lgbtq\+?|lgbt|queer|non[-\s]?binary|nonbinary|pride|2slgbtq\+?)\b/.test(eventNameAndDetailsText);

  let profilePriorityScore = 0;
  let historyPriorityScore = 0;
  const reasons = [];
  const profileReasons = [];
  const tags = [];
  const previousEventNames = [];

  const shouldBlockForNonFirstYear = isWelcomeOrNewStudentEvent && !Number.isNaN(profileYearNumeric) && !isFirstYear;

  const historicalCrossMatches = historicalEventProfiles
    .map((historicalEvent) => {
      const prevNameTokens = tokenize(historicalEvent.nameText);
      const prevDetailsTokens = tokenize(historicalEvent.detailsText);

      const nameToName = overlapCount(prevNameTokens, eventNameText);
      const nameToDetails = overlapCount(prevNameTokens, eventDetailsText);
      const detailsToName = overlapCount(prevDetailsTokens, eventNameText);
      const detailsToDetails = overlapCount(prevDetailsTokens, eventDetailsText);

      const matchScore = nameToName * 6 + nameToDetails * 4 + detailsToName * 5 + detailsToDetails * 3;

      return {
        name: historicalEvent.name,
        matchScore,
        hasNameMatch: nameToName + detailsToName > 0,
        hasDetailsMatch: nameToDetails + detailsToDetails > 0,
      };
    })
    .filter((match) => match.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore);

  if (historicalCrossMatches.length > 0) {
    const historicalCrossScore = historicalCrossMatches.slice(0, 3).reduce((sum, match) => sum + match.matchScore, 0);
    historyPriorityScore += Math.min(historicalCrossScore, 60);
    previousEventNames.push(...historicalCrossMatches.slice(0, 2).map((match) => match.name));
    reasons.push('Similar to your previous event name/details');
    tags.push('Previous Event Name/Details Match');

    if (historicalCrossMatches.some((match) => match.hasNameMatch)) {
      reasons.push('Current event name matches a previously registered event');
    }
    if (historicalCrossMatches.some((match) => match.hasDetailsMatch)) {
      reasons.push('Current event details match a previously registered event');
    }
  }

  const historicalOverlap = overlapCount(historicalEventTokenList, eventNameAndDetailsText);
  historyPriorityScore += Math.min(historicalOverlap, 5) * 2;

  if (isHackathonEvent && programIsCsRelated && profileRow?.program) {
    profilePriorityScore += 9;
    reasons.push('Hackathon events are commonly aligned with CS/Software/Computer Engineering tracks');
    profileReasons.push(`${profileRow.program}`);
    tags.push('Hackathon Program Fit');
  }

  if (isCapstoneEvent && isUpperYear && profileRow?.year) {
    profilePriorityScore += 9;
    reasons.push('Capstone events are generally targeted to upper-year students (4+)');
    profileReasons.push(`Upper year (${profileRow.year})`);
    tags.push('Capstone Upper Year Fit');
  }

  if (isAlumniEvent && isUpperYear && profileRow?.year) {
    profilePriorityScore += 8;
    reasons.push('Alumni-focused events are generally more relevant to upper-year students');
    profileReasons.push(`Upper year (${profileRow.year})`);
    tags.push('Alumni Upper Year Fit');
  }

  if (isWelcomeOrNewStudentEvent && isFirstYear && profileRow?.year) {
    profilePriorityScore += 8;
    reasons.push('Welcome/new-student events are intended for first-year students');
    profileReasons.push('First year');
    tags.push('First Year Welcome Fit');
  }

  if (isTheyThem) {
    if (isLgbtqNonBinaryEvent) {
      profilePriorityScore += 10;
      reasons.push('LGBTQ/Non-Binary events align with your pronouns preference');
      profileReasons.push('Pronouns fit: They/Them with LGBTQ/Non-Binary event');
      tags.push('They/Them LGBTQ Fit');
    }
    if (isWomenGirlsEvent) {
      profilePriorityScore += 7;
      reasons.push('Women-focused event aligns with your They/Them profile');
      profileReasons.push('Pronouns fit: They/Them includes Women event category');
      tags.push('They/Them Women Fit');
    }
    if (isMenBoysEvent) {
      profilePriorityScore += 5;
      reasons.push('Men/Boys event is also included for They/Them recommendations');
      profileReasons.push('Pronouns fit: They/Them includes Men event category');
      tags.push('They/Them Men Fit');
    }
  }

  if (isLgbtqNonBinaryEvent && hasHistoricalLgbtqNonBinaryInterest) {
    historyPriorityScore += 8;
    reasons.push('You previously registered for LGBTQ/Non-Binary related events');
    profileReasons.push('Past registration interest: LGBTQ/Non-Binary events');
    tags.push('Previous LGBTQ Event Registered');
  }

  if (isSheHer) {
    if (isWomenGirlsEvent) {
      profilePriorityScore += 9;
      reasons.push('Women/Girls event aligns with your pronouns preference');
      profileReasons.push('Pronouns fit: She/Her with Women/Girls event');
      tags.push('She/Her Women Fit');
    }
    if (isMenBoysEvent) {
      profilePriorityScore -= 4;
    }
  }

  if (isHeHim) {
    if (isMenBoysEvent) {
      profilePriorityScore += 9;
      reasons.push('Men/Boys event aligns with your pronouns preference');
      profileReasons.push('Pronouns fit: He/Him with Men/Boys event');
      tags.push('He/Him Men Fit');
    }
    if (isWomenGirlsEvent) {
      profilePriorityScore -= 4;
    }
  }

  if (!Number.isNaN(profileYearNumeric)) {
    if ((isCapstoneEvent || isAlumniEvent) && !isUpperYear) {
      profilePriorityScore -= 8;
    }
    if (isWelcomeOrNewStudentEvent && !isFirstYear) {
      profilePriorityScore -= 8;
    }
  }

  if (profileProgram && eventNameAndDetailsText.includes(profileProgram)) {
    profilePriorityScore += 10;
    reasons.push(`Matches your program (${profileRow?.program})`);
    profileReasons.push(`Program: ${profileRow?.program}`);
    tags.push('Program Match');
  }

  if (profileProgram && eventNameText.includes(profileProgram)) {
    profilePriorityScore += 6;
    reasons.push(`Event title aligns with your program (${profileRow?.program})`);
    profileReasons.push(`Program appears in event title (${profileRow?.program})`);
    tags.push('Program in Title');
  }

  if (profileYear) {
    const yearSignals = [
      profileYear,
      `year ${profileYear}`,
      `${profileYear}th year`,
      `${profileYear}rd year`,
      `${profileYear}nd year`,
      `${profileYear}st year`,
    ];

    if (yearSignals.some((signal) => eventNameAndDetailsText.includes(signal))) {
      profilePriorityScore += 4;
      reasons.push(`Relevant for your year (${profileRow?.year})`);
      profileReasons.push(`Year: ${profileRow?.year}`);
      const numericYear = Number(String(profileRow?.year ?? ''));
      if (!Number.isNaN(numericYear)) {
        tags.push(numericYear >= 3 ? 'Upper Year' : 'Early Year');
      } else {
        tags.push('Year Match');
      }
    }
  }

  const dietaryOverlap = overlapCount(profileDietaryTokens, eventNameAndDetailsText);
  profilePriorityScore += Math.min(dietaryOverlap, 3) * 2;
  if (dietaryOverlap > 0 && profileRow?.dietary_restrictions) {
    reasons.push(`Matches dietary preference (${profileRow.dietary_restrictions})`);
    profileReasons.push(`Dietary preference: ${profileRow.dietary_restrictions}`);
    tags.push('Dietary Preference Match');
  }

  const pronounOverlap = overlapCount(profilePronounsTokens, eventNameAndDetailsText);
  profilePriorityScore += Math.min(pronounOverlap, 2) * 3;
  if (pronounOverlap > 0 && profileRow?.pronouns) {
    reasons.push(`Event language aligns with your pronouns preference (${profileRow.pronouns})`);
    profileReasons.push(`Pronouns match: ${profileRow.pronouns}`);
    tags.push('Pronouns Match');
  }

  if (shouldBlockForNonFirstYear) {
    profilePriorityScore = -1000;
    historyPriorityScore = 0;
    reasons.push('First-year events are only recommended to year 1 students');
    tags.push('First Year Only');
  }

  return {
    score: profilePriorityScore + historyPriorityScore,
    profilePriorityScore,
    historyPriorityScore,
    reasons: [...new Set(reasons)].slice(0, 3),
    profileReasons: [...new Set(profileReasons)].slice(0, 3),
    tags: [...new Set(tags)].slice(0, 4),
    previousEventNames: [...new Set(previousEventNames)].slice(0, 2),
  };
}

function buildSortedEvents(events, registeredEventIds, relevanceByEventId) {
  const recommendedEventIds = new Set(
    [...events]
      .map((event) => ({
        id: event.id,
        score: relevanceByEventId.get(event.id)?.score ?? 0,
        profilePriorityScore: relevanceByEventId.get(event.id)?.profilePriorityScore ?? 0,
        historyPriorityScore: relevanceByEventId.get(event.id)?.historyPriorityScore ?? 0,
        dateMs: new Date(event.date).getTime(),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (b.profilePriorityScore !== a.profilePriorityScore) {
          return b.profilePriorityScore - a.profilePriorityScore;
        }
        if (b.historyPriorityScore !== a.historyPriorityScore) {
          return b.historyPriorityScore - a.historyPriorityScore;
        }
        if (b.score !== a.score) return b.score - a.score;
        return a.dateMs - b.dateMs;
      })
      .map((item) => item.id),
  );

  const registeredUpcoming = events.filter((event) => registeredEventIds.includes(event.id));
  const unregisteredUpcoming = events.filter((event) => !registeredEventIds.includes(event.id));

  return [
    ...unregisteredUpcoming.sort((a, b) => {
      const profileDiff = (relevanceByEventId.get(b.id)?.profilePriorityScore ?? 0) - (relevanceByEventId.get(a.id)?.profilePriorityScore ?? 0);
      if (profileDiff !== 0) return profileDiff;

      const historyDiff = (relevanceByEventId.get(b.id)?.historyPriorityScore ?? 0) - (relevanceByEventId.get(a.id)?.historyPriorityScore ?? 0);
      if (historyDiff !== 0) return historyDiff;

      const scoreDiff = (relevanceByEventId.get(b.id)?.score ?? 0) - (relevanceByEventId.get(a.id)?.score ?? 0);
      if (scoreDiff !== 0) return scoreDiff;

      return new Date(a.date).getTime() - new Date(b.date).getTime();
    }),
    ...registeredUpcoming.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
  ].map((event) => ({
    ...event,
    recommended: !registeredEventIds.includes(event.id) && recommendedEventIds.has(event.id),
    recommendationReasons: relevanceByEventId.get(event.id)?.reasons ?? [],
    profileMatchReasons: relevanceByEventId.get(event.id)?.profileReasons ?? [],
    recommendationTags: relevanceByEventId.get(event.id)?.tags ?? [],
    previousEventNames: relevanceByEventId.get(event.id)?.previousEventNames ?? [],
  }));
}

async function loadRecommendedEvents(request, db) {
  const userIdFromQuery = Number((request.query || {}).userId);
  const authUser = getAuthUserFromRequest(request);
  const resolvedUserId = !Number.isNaN(userIdFromQuery) && userIdFromQuery > 0 ? userIdFromQuery : authUser?.id ?? null;

  const eventsResult = await db.query(
    `SELECT id, name, date, location, details, max_attendees AS "maxAttendees", created_at, updated_at
     FROM events
     ORDER BY date`,
  );

  const allEvents = eventsResult.rows || [];
  const now = new Date();
  const upcomingEvents = allEvents.filter((event) => new Date(event.date) >= now);

  let registeredEventIds = [];
  let profileRow = null;
  let historicalEventTokenList = [];
  let historicalEventProfiles = [];
  let hasHistoricalLgbtqNonBinaryInterest = false;

  if (resolvedUserId) {
    const profileResult = await db.query(
      `SELECT program, year, dietary_restrictions, pronouns
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [resolvedUserId],
    );
    profileRow = profileResult.rows[0] || null;

    const registrationsResult = await db.query(
      `SELECT event_id
       FROM attendees
       WHERE user_id = $1`,
      [resolvedUserId],
    );

    registeredEventIds = registrationsResult.rows
      .map((row) => Number(row.event_id))
      .filter((value) => !Number.isNaN(value));

    if (registeredEventIds.length > 0) {
      const historicalEvents = allEvents.filter(
        (event) => registeredEventIds.includes(event.id) && new Date(event.date).getTime() < now.getTime(),
      );

      const fallbackHistorical = historicalEvents.length > 0
        ? historicalEvents
        : allEvents.filter((event) => registeredEventIds.includes(event.id));

      historicalEventTokenList = fallbackHistorical.flatMap((event) =>
        tokenize(`${event.name ?? ''} ${event.location ?? ''} ${event.details ?? ''}`),
      );

      historicalEventProfiles = fallbackHistorical.map((event) => ({
        name: String(event.name ?? 'Untitled event'),
        nameText: String(event.name ?? '').toLowerCase(),
        detailsText: String(event.details ?? '').toLowerCase(),
      }));

      hasHistoricalLgbtqNonBinaryInterest = fallbackHistorical.some((event) => {
        const historicalText = `${event.name ?? ''} ${event.location ?? ''} ${event.details ?? ''}`.toLowerCase();
        return /\b(lgbtq\+?|lgbt|queer|non[-\s]?binary|nonbinary|pride|2slgbtq\+?)\b/.test(historicalText);
      });
    }
  }

  const relevanceByEventId = new Map();
  for (const event of upcomingEvents) {
    relevanceByEventId.set(event.id, scoreEvent(event, {
      profileRow,
      historicalEventTokenList,
      historicalEventProfiles,
      hasHistoricalLgbtqNonBinaryInterest,
    }));
  }

  return buildSortedEvents(upcomingEvents, registeredEventIds, relevanceByEventId);
}

export async function registerEventRoutes(fastify, db) {
  if (!process.env.DATABASE_URL) {
    fastify.log.warn('DATABASE_URL not set. Skipping event routes.');

    fastify.get('/api/events', async (_request, reply) => reply.send([]));
    fastify.get('/api/events/new', async (_request, reply) => reply.send([]));

    return;
  }

  fastify.get("/api/events", async (_request, reply) => {
    try {
      const result = await db.query(
        `SELECT e.id, e.name, e.date, e.location, e.details,
                e.max_attendees AS "maxAttendees",
                COUNT(a.id)::int AS "attendeeCount",
                e.created_at, e.updated_at
         FROM events e
         LEFT JOIN attendees a ON a.event_id = e.id
         GROUP BY e.id
         ORDER BY e.date`,
      );
      return result.rows;
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to fetch events");
      return reply.code(500).send({ error: "Failed to load events" });
    }
  });

  fastify.get("/api/events/new", async (request, reply) => {
    try {
      return reply.send(await loadRecommendedEvents(request, db));
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to fetch events");
      return reply.code(500).send({ error: "Failed to load events" });
    }
  });

  fastify.get("/api/events/:id/attendees", async (request, reply) => {
    const eventId = Number(request.params.id);
    if (Number.isNaN(eventId)) {
      return reply.code(400).send({ error: "Invalid event id" });
    }

    try {
      const result = await db.query(
        `SELECT a.id, a.name, a.email, a.phone_number AS "phoneNumber",
                a.dietary_restrictions AS "dietaryRestrictions",
                a.program, a.waiver_signed AS "waiverSigned",
                a.checked_in AS "checkedIn", q.checked_in_at AS "checkedInAt"
         FROM attendees a
         LEFT JOIN qr_codes q ON q.attendee_id = a.id
         WHERE a.event_id = $1`,
        [eventId],
      );
      return result.rows;
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to fetch attendees");
      return reply.code(500).send({ error: "Failed to load attendees" });
    }
  });

  fastify.post("/api/events/check-in", async (request, reply) => {
    const body = request.body as { qrCode: string };
    const { qrCode } = body;

    if (!qrCode) {
      return reply.code(400).send({ error: "QR code is required." });
    }

    try {
      const result = await db.query(
        `WITH qr AS (
           SELECT id, attendee_id, checked_in_at
           FROM qr_codes
           WHERE code = $1
           LIMIT 1
         ),
         attendee AS (
           SELECT a.id, a.event_id, a.email, a.name, e.name AS event_name
           FROM attendees a
           JOIN events e ON e.id = a.event_id
           WHERE a.id = (SELECT attendee_id FROM qr)
           LIMIT 1
         ),
         update_attendee AS (
           UPDATE attendees
           SET checked_in = true, updated_at = NOW()
           WHERE id = (SELECT id FROM attendee)
             AND (SELECT checked_in_at FROM qr) IS NULL
           RETURNING id
         ),
         update_qr AS (
           UPDATE qr_codes
           SET checked_in_at = NOW()
           WHERE id = (SELECT id FROM qr)
             AND (SELECT checked_in_at FROM qr) IS NULL
           RETURNING checked_in_at
         )
         SELECT
           (SELECT id FROM qr)            AS qr_id,
           (SELECT checked_in_at FROM qr) AS already_checked_in_at,
           (SELECT id FROM attendee)      AS attendee_id,
           (SELECT email FROM attendee)   AS email,
           (SELECT name FROM attendee)    AS name,
           (SELECT event_name FROM attendee) AS event_name,
           (SELECT id FROM update_attendee)  AS updated_attendee_id,
           (SELECT checked_in_at FROM update_qr) AS checked_in_at`,
        [qrCode],
      );

      const row = result.rows[0];

      if (!row.qr_id) {
        return reply.code(404).send({ error: "QR code not found." });
      }

      if (row.already_checked_in_at) {
        return reply
          .code(400)
          .send({ error: "This QR code has already been used." });
      }

      if (!row.attendee_id) {
        return reply.code(404).send({ error: "Attendee not found." });
      }

      return reply.code(200).send({
        attendeeId: row.attendee_id,
        email: row.email,
        name: row.name,
        eventName: row.event_name,
        checkedIn: true,
        checkedInAt: row.checked_in_at,
      });
    } catch (error) {
      fastify.log.error({ err: error }, "Failed to check in attendee");
      return reply.code(500).send({ error: "Failed to check in attendee." });
    }
  });
}
