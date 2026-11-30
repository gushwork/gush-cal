import type { CalendarSettings } from "@/lib/types/platform";
import type { WorkingHours } from "@/lib/types";
import { sql } from "drizzle-orm";
import {
  customType,
  integer,
  sqliteTable,
  text,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// The database is D1 (SQLite) on Gushwork Space. The tables, columns and indexes are the ones the
// Postgres schema had, with SQLite types: ids are UUID text, JSON is text, booleans are 0/1.

/**
 * A moment in time, stored as UTC ISO 8601 text ("2026-11-30T10:00:00.000Z"). SQLite compares text
 * character by character, so every stored value and every compared value must use this one format
 * for time order to hold: values are normalised on the way in, and the SQL default writes the same
 * format.
 */
const isoTimestamp = customType<{ data: string; driverData: string }>({
  dataType() {
    return "text";
  },
  toDriver(value) {
    return new Date(value).toISOString();
  },
});

const timestamp = (name: string) => isoTimestamp(name);
const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;
const uuid = (name: string) => text(name);
const newId = () => crypto.randomUUID();
const boolean = (name: string) => integer(name, { mode: "boolean" });
const jsonb = (name: string) => text(name, { mode: "json" });

export const bookedByValues = ["scheduler", "guest"] as const;

export const schedulers = sqliteTable("schedulers", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  googleSub: text("google_sub").notNull().unique(),
  createdAt: timestamp("created_at").notNull().default(nowIso),
});

export const calendars = sqliteTable("calendars", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  schedulerId: uuid("scheduler_id")
    .notNull()
    .references(() => schedulers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  bookingWindowDays: integer("booking_window_days").notNull(),
  minNoticeHours: integer("min_notice_hours").notNull(),
  defaultMaxPerDay: integer("default_max_per_day").notNull(),
  defaultMaxPerWeek: integer("default_max_per_week").notNull(),
  defaultWorkingHours: jsonb("default_working_hours")
    .notNull()
    .$type<WorkingHours>(),
  timezone: text("timezone").notNull().default("UTC"),
  durations: jsonb("durations").notNull().$type<number[]>(),
  createdAt: timestamp("created_at").notNull().default(nowIso),
});

export const calendarSettings = sqliteTable("calendar_settings", {
  calendarId: uuid("calendar_id")
    .primaryKey()
    .references(() => calendars.id, { onDelete: "cascade" }),
  settings: jsonb("settings").notNull().$type<CalendarSettings>(),
});

export const calendarMembers = sqliteTable(
  "calendar_members",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    calendarId: uuid("calendar_id")
      .notNull()
      .references(() => calendars.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    displayName: text("display_name"),
    maxPerDayOverride: integer("max_per_day_override"),
    maxPerWeekOverride: integer("max_per_week_override"),
    workingHoursOverride: jsonb("working_hours_override").$type<WorkingHours | null>(),
    timezone: text("timezone"),
    sortOrder: integer("sort_order").notNull().default(0),
    assignmentWeight: integer("assignment_weight").notNull().default(100),
  },
  (table) => [index("calendar_members_calendar_id_idx").on(table.calendarId)],
);

export const teams = sqliteTable(
  "teams",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    calendarId: uuid("calendar_id")
      .notNull()
      .references(() => calendars.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("teams_calendar_slug_idx").on(table.calendarId, table.slug),
    index("teams_calendar_id_idx").on(table.calendarId),
  ],
);

export const teamMembers = sqliteTable(
  "team_members",
  {
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => calendarMembers.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("team_members_pair_idx").on(table.teamId, table.memberId),
  ],
);

export const bookingLinks = sqliteTable(
  "booking_links",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    calendarId: uuid("calendar_id")
      .notNull()
      .references(() => calendars.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().$type<"team" | "member" | "calendar">(),
    slug: text("slug").notNull(),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "set null" }),
    memberId: uuid("member_id").references(() => calendarMembers.id, {
      onDelete: "set null",
    }),
    redirectOverride: text("redirect_override"),
    enabled: boolean("enabled").notNull().default(true),
  },
  (table) => [
    uniqueIndex("booking_links_calendar_slug_idx").on(
      table.calendarId,
      table.slug,
    ),
  ],
);

export const meetings = sqliteTable(
  "meetings",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    calendarId: uuid("calendar_id")
      .notNull()
      .references(() => calendars.id, { onDelete: "cascade" }),
    assignedMemberId: uuid("assigned_member_id")
      .notNull()
      .references(() => calendarMembers.id),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "set null" }),
    bookingLinkId: uuid("booking_link_id").references(() => bookingLinks.id, {
      onDelete: "set null",
    }),
    startsAt: timestamp("starts_at").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    invitees: jsonb("invitees").notNull().$type<string[]>(),
    googleEventId: text("google_event_id").notNull(),
    meetLink: text("meet_link"),
    bookedBy: text("booked_by", { enum: bookedByValues }).notNull(),
    guestEmail: text("guest_email"),
    cancelledAt: timestamp("cancelled_at"),
    /** Optional note the guest left when cancelling via their manage link. */
    cancellationReason: text("cancellation_reason"),
    createdAt: timestamp("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("meetings_calendar_starts_at_idx").on(table.calendarId, table.startsAt),
    index("meetings_member_starts_at_idx").on(
      table.assignedMemberId,
      table.startsAt,
    ),
    index("meetings_guest_email_active_idx").on(table.guestEmail, table.startsAt),
    // Backstop against double-booking the same member at the same instant.
    // Partial: cancelled meetings free the slot. Overlap (non-exact) is still
    // guarded in confirm-booking via eligibility; this catches exact races.
    uniqueIndex("meetings_member_active_slot_idx")
      .on(table.assignedMemberId, table.startsAt)
      .where(sql`${table.cancelledAt} is null`),
  ],
);

export const salesforceConnections = sqliteTable("salesforce_connections", {
  calendarId: uuid("calendar_id")
    .primaryKey()
    .references(() => calendars.id, { onDelete: "cascade" }),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  instanceUrl: text("instance_url").notNull(),
  connectedAt: timestamp("connected_at").notNull().default(nowIso),
});

export const salesforceFieldMaps = sqliteTable("salesforce_field_maps", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  eventType: text("event_type")
    .notNull()
    .$type<"book" | "cancel" | "reschedule" | "reassign">(),
  objectApiName: text("object_api_name").notNull(),
  lookupByEmail: boolean("lookup_by_email").notNull().default(true),
  createIfMissing: boolean("create_if_missing").notNull().default(false),
  fieldMappings: jsonb("field_mappings").notNull().$type<
    Array<{
      source: string;
      staticValue?: string;
      targetFieldApiName: string;
    }>
  >(),
});

export const meetingManageTokens = sqliteTable("meeting_manage_tokens", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  meetingId: uuid("meeting_id")
    .notNull()
    .references(() => meetings.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
});

export const webhookEndpoints = sqliteTable("webhook_endpoints", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  secret: text("secret").notNull(),
  enabledEvents: jsonb("enabled_events").notNull().$type<string[]>(),
  enabled: boolean("enabled").notNull().default(true),
});

export const apiKeys = sqliteTable("api_keys", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  keyHash: text("key_hash").notNull().unique(),
  name: text("name").notNull(),
  createdBy: uuid("created_by").references(() => schedulers.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").notNull().default(nowIso),
  lastUsedAt: timestamp("last_used_at"),
  revokedAt: timestamp("revoked_at"),
});

export const eventOutbox = sqliteTable("event_outbox", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull().$type<Record<string, unknown>>(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at"),
  createdAt: timestamp("created_at").notNull().default(nowIso),
});

export const scheduledTriggers = sqliteTable("scheduled_triggers", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  meetingId: uuid("meeting_id")
    .notNull()
    .references(() => meetings.id, { onDelete: "cascade" }),
  triggerType: text("trigger_type").notNull(),
  fireAt: timestamp("fire_at").notNull(),
  status: text("status").notNull().default("pending"),
  payload: jsonb("payload").$type<Record<string, unknown>>(),
});

export const emailSequences = sqliteTable("email_sequences", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  triggerEvent: text("trigger_event").notNull(),
});

export const emailSequenceSteps = sqliteTable("email_sequence_steps", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  sequenceId: uuid("sequence_id")
    .notNull()
    .references(() => emailSequences.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  delayMinutes: integer("delay_minutes").notNull(),
  timingAnchor: text("timing_anchor")
    .notNull()
    .default("after_booking")
    .$type<"after_booking" | "before_meeting" | "after_meeting">(),
  action: text("action").notNull().$type<"send_email" | "webhook" | "both">(),
  subjectTemplate: text("subject_template"),
  bodyTemplate: text("body_template"),
});

export type SchedulerRow = typeof schedulers.$inferSelect;
export type CalendarRow = typeof calendars.$inferSelect;
export type CalendarMemberRow = typeof calendarMembers.$inferSelect;
export type MeetingRow = typeof meetings.$inferSelect;
export type TeamRow = typeof teams.$inferSelect;
export type BookingLinkRow = typeof bookingLinks.$inferSelect;
export type CalendarSettingsRow = typeof calendarSettings.$inferSelect;
