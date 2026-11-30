CREATE TABLE `api_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`key_hash` text NOT NULL,
	`name` text NOT NULL,
	`created_by` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`last_used_at` text,
	`revoked_at` text,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `schedulers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_keys_key_hash_unique` ON `api_keys` (`key_hash`);--> statement-breakpoint
CREATE TABLE `booking_links` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`kind` text NOT NULL,
	`slug` text NOT NULL,
	`team_id` text,
	`member_id` text,
	`redirect_override` text,
	`enabled` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`member_id`) REFERENCES `calendar_members`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `booking_links_calendar_slug_idx` ON `booking_links` (`calendar_id`,`slug`);--> statement-breakpoint
CREATE TABLE `calendar_members` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`email` text NOT NULL,
	`display_name` text,
	`max_per_day_override` integer,
	`max_per_week_override` integer,
	`working_hours_override` text,
	`timezone` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`assignment_weight` integer DEFAULT 100 NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `calendar_members_calendar_id_idx` ON `calendar_members` (`calendar_id`);--> statement-breakpoint
CREATE TABLE `calendar_settings` (
	`calendar_id` text PRIMARY KEY NOT NULL,
	`settings` text NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `calendars` (
	`id` text PRIMARY KEY NOT NULL,
	`scheduler_id` text NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`booking_window_days` integer NOT NULL,
	`min_notice_hours` integer NOT NULL,
	`default_max_per_day` integer NOT NULL,
	`default_max_per_week` integer NOT NULL,
	`default_working_hours` text NOT NULL,
	`timezone` text DEFAULT 'UTC' NOT NULL,
	`durations` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`scheduler_id`) REFERENCES `schedulers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calendars_slug_unique` ON `calendars` (`slug`);--> statement-breakpoint
CREATE TABLE `email_sequence_steps` (
	`id` text PRIMARY KEY NOT NULL,
	`sequence_id` text NOT NULL,
	`step_order` integer NOT NULL,
	`delay_minutes` integer NOT NULL,
	`timing_anchor` text DEFAULT 'after_booking' NOT NULL,
	`action` text NOT NULL,
	`subject_template` text,
	`body_template` text,
	FOREIGN KEY (`sequence_id`) REFERENCES `email_sequences`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `email_sequences` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`name` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`trigger_event` text NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `event_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`event_type` text NOT NULL,
	`payload` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`next_attempt_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `meeting_manage_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`meeting_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	FOREIGN KEY (`meeting_id`) REFERENCES `meetings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meeting_manage_tokens_token_hash_unique` ON `meeting_manage_tokens` (`token_hash`);--> statement-breakpoint
CREATE TABLE `meetings` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`assigned_member_id` text NOT NULL,
	`team_id` text,
	`booking_link_id` text,
	`starts_at` text NOT NULL,
	`duration_minutes` integer NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`invitees` text NOT NULL,
	`google_event_id` text NOT NULL,
	`meet_link` text,
	`booked_by` text NOT NULL,
	`guest_email` text,
	`cancelled_at` text,
	`cancellation_reason` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assigned_member_id`) REFERENCES `calendar_members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`booking_link_id`) REFERENCES `booking_links`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `meetings_calendar_starts_at_idx` ON `meetings` (`calendar_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `meetings_member_starts_at_idx` ON `meetings` (`assigned_member_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `meetings_guest_email_active_idx` ON `meetings` (`guest_email`,`starts_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `meetings_member_active_slot_idx` ON `meetings` (`assigned_member_id`,`starts_at`) WHERE "meetings"."cancelled_at" is null;--> statement-breakpoint
CREATE TABLE `salesforce_connections` (
	`calendar_id` text PRIMARY KEY NOT NULL,
	`access_token` text NOT NULL,
	`refresh_token` text NOT NULL,
	`instance_url` text NOT NULL,
	`connected_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `salesforce_field_maps` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`event_type` text NOT NULL,
	`object_api_name` text NOT NULL,
	`lookup_by_email` integer DEFAULT true NOT NULL,
	`create_if_missing` integer DEFAULT false NOT NULL,
	`field_mappings` text NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `scheduled_triggers` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`meeting_id` text NOT NULL,
	`trigger_type` text NOT NULL,
	`fire_at` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`payload` text,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`meeting_id`) REFERENCES `meetings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `schedulers` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`google_sub` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `schedulers_email_unique` ON `schedulers` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `schedulers_google_sub_unique` ON `schedulers` (`google_sub`);--> statement-breakpoint
CREATE TABLE `team_members` (
	`team_id` text NOT NULL,
	`member_id` text NOT NULL,
	FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`member_id`) REFERENCES `calendar_members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `team_members_pair_idx` ON `team_members` (`team_id`,`member_id`);--> statement-breakpoint
CREATE TABLE `teams` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teams_calendar_slug_idx` ON `teams` (`calendar_id`,`slug`);--> statement-breakpoint
CREATE INDEX `teams_calendar_id_idx` ON `teams` (`calendar_id`);--> statement-breakpoint
CREATE TABLE `webhook_endpoints` (
	`id` text PRIMARY KEY NOT NULL,
	`calendar_id` text NOT NULL,
	`url` text NOT NULL,
	`secret` text NOT NULL,
	`enabled_events` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`calendar_id`) REFERENCES `calendars`(`id`) ON UPDATE no action ON DELETE cascade
);
