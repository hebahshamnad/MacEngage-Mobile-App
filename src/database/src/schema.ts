import {
  pgTable,
  serial,
  text,
  varchar,
  boolean,
  timestamp,
  integer,
  json,
  primaryKey,
  bigserial,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  firstName: varchar('first_name', { length: 255 }).notNull(),
  lastName: varchar('last_name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  phoneNumber: varchar('phone_number', { length: 50 }),
  dob: timestamp('dob', { mode: 'date' }),
  dietaryRestrictions: text('dietary_restrictions'),
  emergencyContact: text('emergency_contact'),
  mediaConsent: boolean('media_consent').default(false),
  program: varchar('program', { length: 255 }),
  year: varchar('year', { length: 50 }),
  studentNumber: varchar('student_number', { length: 50 }),
  preferredName: varchar('preferred_name', { length: 255 }),
  pronouns: varchar('pronouns', { length: 50 }),
  admin: boolean('admin').default(false),
  requestedAdminAccess: boolean('requested_admin_access').default(false),
  dj: boolean('dj').default(false),
  requestedDjAccess: boolean('requested_dj_access').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  date: timestamp('date').notNull(),
  details: text('details'),
  location: varchar('location', { length: 255 }),
  maxAttendees: integer('max_attendees'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const attendees = pgTable('attendees', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  eventId: integer('event_id')
    .notNull()
    .references(() => events.id),
  email: varchar('email', { length: 255 }).notNull(),
  phoneNumber: varchar('phone_number', { length: 50 }),
  dietaryRestrictions: text('dietary_restrictions'),
  program: varchar('program', { length: 255 }),
  year: varchar('year', { length: 50 }),
  waiverSigned: boolean('waiver_signed').default(false),
  checkedIn: boolean('checked_in').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const qrCodes = pgTable('qr_codes', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 255 }).notNull().unique(),
  attendeeId: integer('attendee_id')
    .notNull()
    .references(() => attendees.id),
  createdAt: timestamp('created_at').defaultNow(),
  checkedInAt: timestamp('checked_in_at'),
});

export const notifications = pgTable('notifications', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  eventId: integer('event_id').references(() => events.id),
  userId: integer('user_id').references(() => users.id),
  message: text('message').notNull(),
  recipients: json('recipients'),
  hasRead: boolean('has_read').default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const notificationReads = pgTable(
  'notification_reads',
  {
    notificationId: integer('notification_id')
      .notNull()
      .references(() => notifications.id, { onDelete: 'cascade' }),
    recipientEmail: text('recipient_email').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.notificationId, table.recipientEmail],
    }),
  }),
);

export const waivers = pgTable('waivers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  eventId: integer('event_id')
    .notNull()
    .references(() => events.id),
  studentNumber: varchar('student_number', { length: 50 }).notNull(),
  address: text('address').notNull(),
  phone: varchar('telephone', { length: 20 }).notNull(),
  signature: varchar('participant_signature', { length: 255 }).notNull(),
  witness: varchar('witness_signature', { length: 255 }).notNull(),
  waiverSignedAt: timestamp('waiver_signed_at'),
});

export const eventFeedback = pgTable('event_reviews', {
  id: serial('id').primaryKey(),
  attendeeId: integer('attendee_id')
    .notNull()
    .references(() => attendees.id),
  eventId: integer('event_id')
    .notNull()
    .references(() => events.id),
  rating: integer('rating').notNull(),
  reviewText: text('review_text').notNull().default('0'),
  willingToFollowup: boolean('willing_to_followup').default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const songRequests = pgTable('song_requests', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id')
    .notNull()
    .references(() => events.id),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  trackName: varchar('track_name', { length: 255 }).notNull(),
  artistName: varchar('artist_name', { length: 255 }).notNull(),
  albumName: varchar('album_name', { length: 255 }),
  status: varchar('status', { length: 50 }).default('pending'),
  requestedBy: varchar('requested_by', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const userPushTokens = pgTable('user_push_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  expoPushToken: text('expo_push_token').notNull(),
  platform: text('platform'),
  deviceName: text('device_name'),
  appOwnership: text('app_ownership'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
