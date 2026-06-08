-- ============================================================
-- MacEngage Database Schema - Complete Table Creation Script
-- ============================================================
-- This script creates all necessary tables for the MacEngage
-- event management system. Use this as a fallback if migrations fail.
-- ============================================================

-- Create USERS table
CREATE TABLE IF NOT EXISTS "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL UNIQUE,
	"first_name" varchar(255) NOT NULL,
	"last_name" varchar(255) NOT NULL,
	"phone_number" varchar(50),
	"dob" date,
	"dietary_restrictions" text,
	"emergency_contact" text,
	"media_consent" boolean DEFAULT false,
	"program" varchar(255),
	"year" varchar(50),
	"student_number" varchar(50),
	"preferred_name" varchar(255),
	"pronouns" varchar(50),
	"admin" boolean DEFAULT false,
	"requested_admin_access" boolean DEFAULT false,
	"dj" boolean DEFAULT false,
	"requested_dj_access" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

-- Create EVENTS table
CREATE TABLE IF NOT EXISTS "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"date" timestamp NOT NULL,
	"details" text,
	"location" varchar(255),
	"max_attendees" integer,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

-- Create ATTENDEES table (User-Event connection)
CREATE TABLE IF NOT EXISTS "attendees" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"user_id" integer NOT NULL REFERENCES "users"("id"),
	"event_id" integer NOT NULL REFERENCES "events"("id"),
	"email" varchar(255) NOT NULL,
	"phone_number" varchar(50),
	"dietary_restrictions" text,
	"program" varchar(255),
	"year" varchar(50),
	"waiver_signed" boolean DEFAULT false,
	"checked_in" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

-- Create QR_CODES table
CREATE TABLE IF NOT EXISTS "qr_codes" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(255) NOT NULL UNIQUE,
	"attendee_id" integer NOT NULL REFERENCES "attendees"("id"),
	"created_at" timestamp DEFAULT now(),
	"checked_in_at" timestamp
);

-- Create NOTIFICATIONS table
CREATE TABLE IF NOT EXISTS "notifications" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"event_id" integer REFERENCES "events"("id"),
	"user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"message" text NOT NULL,
	"email" text NOT NULL,
	"has_read" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now()
);

-- Create NOTIFICATION_READS composite key table
CREATE TABLE IF NOT EXISTS "notification_reads" (
	"notification_id" bigint NOT NULL REFERENCES "notifications"("id") ON DELETE cascade,
	"recipient_email" text NOT NULL,
	"read_at" timestamp with time zone DEFAULT now(),
	PRIMARY KEY ("notification_id", "recipient_email")
);

-- Create USER_PUSH_TOKENS table
CREATE TABLE IF NOT EXISTS "user_push_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"email" text NOT NULL,
	"expo_push_token" text NOT NULL,
	"platform" text,
	"device_name" text,
	"app_ownership" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

-- Create WAIVERS table
CREATE TABLE IF NOT EXISTS "waivers" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL REFERENCES "users"("id"),
	"event_id" integer NOT NULL REFERENCES "events"("id"),
	"student_number" varchar(50) NOT NULL,
	"address" text NOT NULL,
	"telephone" varchar(20) NOT NULL,
	"participant_signature" varchar(255) NOT NULL,
	"witness_signature" varchar(255) NOT NULL,
	"waiver_signed_at" timestamp
);

-- Create EVENT_REVIEWS (event_feedback) table
CREATE TABLE IF NOT EXISTS "event_reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"attendee_id" integer NOT NULL REFERENCES "attendees"("id"),
	"event_id" integer NOT NULL REFERENCES "events"("id"),
	"rating" integer NOT NULL,
	"review_text" text DEFAULT '0',
	"willing_to_followup" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now()
);

-- Create SONG_REQUESTS table
CREATE TABLE IF NOT EXISTS "song_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL REFERENCES "events"("id"),
	"user_id" integer NOT NULL REFERENCES "users"("id"),
	"track_name" varchar(255) NOT NULL,
	"artist_name" varchar(255) NOT NULL,
	"album_name" varchar(255),
	"status" varchar(50) DEFAULT 'pending',
	"requested_by" varchar(255),
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

-- ============================================================
-- Verify all tables were created successfully
-- ============================================================
SELECT tablename FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;
