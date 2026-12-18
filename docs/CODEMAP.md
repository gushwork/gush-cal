# Code Map

Agent-facing guide to find code quickly. Read `CONTEXT.md` first for domain language. For symbol-level lookups and cross-module relationships, query the graphify knowledge graph (see "Code Navigation With graphify" in `AGENTS.md`).

## Fast Lookup

| Need | Start here |
|------|------------|
| Database schema | `lib/db/schema.ts` |
| DB connection | `lib/db/client.ts` |
| DB row to domain mapping | `lib/db/mappers.ts` |
| Calendar + Members + Scheduler bundle | `lib/db/assemble-calendar-bundle.ts`, `components/calendar-admin/load-calendar-bundle.ts` |
| Migrations | `drizzle/*.sql`, `drizzle/meta/*.json` |
| Public booking by slug | `app/book/[slug]/page.tsx`, `components/booking/week-booking/`, `app/api/book/[slug]/route.ts` |
| Admin Calendar pages | `app/(admin)/calendars/**/page.tsx`, `app/(admin)/calendars/[id]/layout.tsx` |
| Calendar CRUD API | `app/api/calendars/route.ts`, `app/api/calendars/[id]/route.ts` |
| Member CRUD API | `app/api/calendars/[id]/members/**/route.ts` |
| Slot generation and assignment | `lib/slots/` |
| Guest reschedule/cancel (manage links) | `app/manage/[token]/{page,reschedule/page,cancel/page}.tsx`, `components/booking/manage-meeting{,-page}.tsx`, `lib/meeting-tokens/`, `lib/booking/invite-links.ts`, `app/api/manage/[token]/**` |
| Booking confirm/cancel/list | `lib/booking/`, `app/api/calendars/[id]/book/route.ts`, `app/api/book/[slug]/confirm/route.ts`, `app/api/meetings/[id]/route.ts` |
| Availability grid | `components/availability-grid/`, `app/api/calendars/[id]/availability/route.ts` |
| Google Calendar DWD | `lib/google/`, `lib/ports/google-calendar.ts`, `docs/adr/001-google-dwd.md` |
| Analytics (Calendar + App Admin) | `lib/analytics/`, `components/analytics/`, `app/(admin)/calendars/[id]/analytics/page.tsx`, `app/(admin)/admin/` |
| App Admin allowlist | `lib/auth/admin.ts` (`ADMIN_EMAILS`) |
| Auth and domains | `lib/auth/`, `auth.ts`, `app/api/auth/[...nextauth]/route.ts`, `middleware.ts` |
| UI primitives | `components/ui/`, `components/layout/`, `components/brand/` |
| Brand config | `lib/brand/`, `components/brand/brand-styles.tsx` |
| Tests and scripts | `package.json`, colocated `*.test.ts(x)` |

## Database Model

`lib/db/schema.ts` defines the persisted tables:

- `schedulers`: signed-in recruiters/operators keyed by Google OAuth subject.
- `calendars`: app scheduling configuration owned by a Scheduler. Includes slug, durations, caps, working hours, booking window, minimum notice, and timezone.
- `calendarMembers`: Members on a Calendar. Includes email, display name, optional cap overrides, optional working-hours override, optional timezone, and sort order.
- `meetings`: booked occurrences. Includes assigned Member, startsAt, duration, invitees, Google event id, Meet link, bookedBy, and guestEmail. A partial unique index `meetings_member_active_slot_idx` on `(assigned_member_id, starts_at) WHERE cancelled_at IS NULL` backstops double-booking (confirm-booking maps the unique violation to `SLOT_UNAVAILABLE`).
- `webhookEndpoints`: per-Calendar webhook targets. Includes url, secret, enabledEvents, and `enabled` (enable/disable toggle). Webhook URLs are SSRF-validated (no private/loopback/link-local hosts) on write and before delivery.

Latest migration: `drizzle/0009_meeting_cancellation_reason.sql` (adds nullable `meetings.cancellation_reason`, the guest's note when cancelling via a manage link).

When changing schema:

- Update `lib/db/schema.ts`.
- Generate/add a migration under `drizzle/`.
- Update row/domain mapping in `lib/db/mappers.ts`.
- Update domain/API types in `lib/types/`.
- Update this code map if the data flow or file locations change.

## App Routes

Admin pages live under `app/(admin)/`:

- `app/(admin)/calendars/page.tsx`: Calendar list (summary strip + responsive card grid with a "New Calendar" tile).
- `app/(admin)/calendars/new/page.tsx`: create Calendar (form beside a "What happens next" column on wide screens).
- `app/(admin)/calendars/[id]/layout.tsx`: Calendar workspace: `CalendarSidebar` as a rail pinned to the left edge (a scrolling strip below `lg`) and a content pane with breadcrumbs, `PageHeader` (Open page / Copy link) and the section.
- `app/(admin)/calendars/[id]/page.tsx`: Calendar overview: stat strip (links to Analytics) plus `CalendarOverviewPanels` (next Meetings, quick actions) from the Meetings the page already loads.
- `app/(admin)/calendars/[id]/analytics/page.tsx`: Calendar owner analytics (`?range=7|30|90`).
- `app/(admin)/calendars/[id]/members/page.tsx`: Member table (timezone, hours, caps vs Calendar defaults).
- `app/(admin)/calendars/[id]/settings/page.tsx`: Calendar settings form with the public link slug pinned beside it on wide screens.
- `app/(admin)/calendars/[id]/teams/page.tsx`: Teams configuration.
- `app/(admin)/calendars/[id]/links/page.tsx`: Booking links.
- `app/(admin)/calendars/[id]/policies/page.tsx`: Routing and policy settings.
- `app/(admin)/calendars/[id]/integrations/page.tsx`: Salesforce and webhooks.
- `app/(admin)/calendars/[id]/api-keys/page.tsx`: Calendar API keys with usage metadata.
- `app/(admin)/calendars/[id]/sequences/page.tsx`: Email sequences.
- `app/(admin)/calendars/[id]/availability/page.tsx`: availability grid.
- `app/(admin)/calendars/[id]/book/page.tsx`: Scheduler booking (week view, `variant="scheduler"`).
- `app/(admin)/calendars/[id]/meetings/page.tsx`: Meeting list.
- `app/(admin)/calendars/[id]/members/**/page.tsx`: Member create/edit.

App Admin pages:

- `app/(admin)/admin/layout.tsx`: `isAppAdmin()` gate (404 for everyone else).
- `app/(admin)/admin/page.tsx`: platform usage dashboard (`?range=7|30|90`).

Public booking pages:

- `app/book/[slug]/page.tsx`: public booking week view (`WeekBookingView variant="guest"`).
- `app/book/not-found.tsx`: public not-found CTA.

Guest manage pages (targets of the links in invites and emails; all render `ManageMeetingPage`):

- `app/manage/[token]/page.tsx`: overview with Reschedule / Cancel (`?rescheduled=1` shows the success banner).
- `app/manage/[token]/reschedule/page.tsx`: opens straight into the time picker.
- `app/manage/[token]/cancel/page.tsx`: cancel confirmation with optional reason.

API routes:

- `app/api/calendars/route.ts`: list/create Calendars.
- `app/api/calendars/[id]/route.ts`: get/update/delete Calendar.
- `app/api/calendars/[id]/settings/route.ts`: calendar_settings jsonb GET/PATCH.
- `app/api/calendars/[id]/teams/**/route.ts`: Teams CRUD; `teams/[teamId]/members` GET lists member IDs, PUT replaces membership (`replaceTeamMembers`).
- `app/api/calendars/[id]/links/**/route.ts`: Booking links CRUD.
- `app/api/calendars/[id]/salesforce/**/route.ts`: Salesforce connection and field maps.
- `app/api/calendars/[id]/webhooks/**/route.ts`: Webhook endpoints.
- `app/api/calendars/[id]/keys/**/route.ts`: Calendar API keys (POST list/create; PATCH revoke; DELETE remove).
- `app/api/calendars/[id]/sequences/**/route.ts`: Email sequences and steps.
- `app/api/calendars/[id]/members/**/route.ts`: Member CRUD.
- `app/api/calendars/[id]/slots/route.ts`: Scheduler/admin slots.
- `app/api/calendars/[id]/availability/route.ts`: FreeBusy member columns.
- `app/api/calendars/[id]/book/route.ts`: Scheduler booking confirm.
- `app/api/calendars/[id]/meetings/route.ts`: Meeting list.
- `app/api/book/[slug]/route.ts`: public Calendar metadata.
- `app/api/book/[slug]/slots/route.ts`: public slots.
- `app/api/book/[slug]/confirm/route.ts`: public booking confirm.
- `app/api/meetings/[id]/route.ts`: cancel Meeting.
- `app/api/manage/[token]/route.ts`, `slots/`, `reschedule/`, `cancel/` (POST, optional `{ reason }`): guest manage-link API.
- `app/api/health/route.ts`: deploy health check.

## Core Flows

### Calendar Admin

- Forms/components: `components/calendar-admin/` (including `calendar-sidebar.tsx`, `calendar-overview-panels.tsx`, `member-list.tsx`, `slug-editor.tsx`, `admin-panel-skeleton.tsx`, `teams/`, `links/`, `policies/`, `integrations/`, `sequences/`).
- Validation: `components/calendar-admin/validation.ts`, `lib/working-hours/validate.ts`, `lib/calendar/validate-min-notice-hours.ts`.
- Loading a Calendar bundle: `components/calendar-admin/load-calendar-bundle.ts` -> `lib/db/assemble-calendar-bundle.ts`.
- Slugs: `lib/db/slug.ts`, `components/calendar-admin/slug-editor.tsx`, `components/calendar-admin/public-link-editor.tsx`. Team slug updates sync to `booking_links` in `lib/teams/teams.ts`; team link slug updates sync to `teams` in `lib/booking-links/links.ts`.
- Email sequences: `lib/email/sequences.ts` (`timing_anchor` on steps: `after_booking`, `before_meeting`, `after_meeting`). Worker: `scripts/run-outbox-worker.ts` calls `processDueEmailSteps`.

### Analytics

- Pure computations (unit-tested): `lib/analytics/calendar-analytics.ts` (`computeCalendarAnalytics`), `lib/analytics/platform-analytics.ts` (`computePlatformAnalytics`). Time/day bucketing and ranges: `lib/analytics/time.ts`; number formatting: `lib/analytics/format.ts`.
- DB loaders (one parallel round trip each): `lib/analytics/load-calendar-analytics.ts` (no ownership check: the page runs it alongside `loadCalendarBundle` and calls `notFound()`), `lib/analytics/load-platform-analytics.ts` (App Admin only).
- UI: server components in `components/analytics/` (`Panel`, `StatStrip`, `Delta`, `RangeTabs`, DOM-based `ColumnChart`, `Heatmap`, `BarList`, `SplitBar`); no chart library, no client fetches. Skeletons: `AnalyticsSectionSkeleton`, `AnalyticsPageSkeleton` in `components/layout/route-skeletons.tsx`.
- Entry points: Calendar sidebar "Analytics"; header "Admin" link and account-menu "Platform usage" for App Admins (`AppShell isAdmin`).

### Slot Engine

Main files in `lib/slots/`:

- `generate-slots.ts`: computes visible slots.
- `assign-member.ts`: re-checks exact slot and picks a Member.
- `eligibility.ts`: working hours, FreeBusy, caps, and accessibility checks.
- `cap-limits.ts`: effective daily/weekly caps.
- `working-hours.ts`: effective working hours/timezone and local-time checks.
- `time.ts`: booking window and minimum notice bounds.
- `fetch-bookable-slots-batch.ts`: availability-grid slot batching.

Policies:

- `guest`: public booking; enforces booking window and minimum notice.
- `admin`: Scheduler/admin booking; skips minimum notice but filters past slots.
- `none`: tests/low-level paths only.

### Booking

- UI for both booking pages: `components/booking/week-booking/week-booking-view.tsx` (`WeekBookingView`), a week view: `week-grid.tsx` shows open time (union of slots) on a hatched grid with one button per slot; choosing a time opens a details popover. Phones (< 768px) show one day at a time.
  - `variant="guest"` (`/book/[slug]`): `booking-sidebar.tsx` with Calendar name, meeting-length switch, timezone select and `mini-month.tsx`; popover `confirm-details-form.tsx` (name, email, optional guests and note; event subject "{guest name} and {Calendar name}"). Team links/picker and member links resolve in `use-booking-target.ts`; success shows manage links.
  - `variant="scheduler"` (`/calendars/[id]/book`): length and timezone in `booking-toolbar.tsx`, mini month in a popover on the date label; popover `scheduler-details-form.tsx` (invitees, subject, message via `InviteeForm`, plus "N members free"); success offers Book another / View meetings.
  - Slots load per month grid (whole weeks around a month, clipped to the booking window) through `use-month-grid-slots.ts`, cached per duration, timezone, Team and Member. Pure date math: `week-math.ts`; display formats: `format.ts`; card sizes shared with `WeekBookingSkeleton`: `layout.ts`.
  - Deep links `?date=&time=&duration=` preselect a time (the availability grid links to the Scheduler page this way).
- Confirm request + response classification: `components/booking/submit-booking.ts`.
- Guest reschedule (manage page) still uses the month picker + slot list: `steps/booking-date-panel.tsx`, `booking-calendar.tsx`, `slot-picker.tsx`.
- Deep links from availability grid: `components/booking/parse-booking-deep-link.ts`, `components/availability-grid/bookable-overlay.tsx`.
- Slot query parsing/caching: `lib/booking/parse-slots-query.ts`, `lib/booking/slots-cache.ts`, `lib/booking/get-slots.ts`.
- Confirm: `lib/booking/confirm-booking.ts`.
- Cancel: `lib/booking/cancel-meeting.ts`.
- List/shape meetings: `lib/booking/list-meetings.ts`, `lib/booking/to-public-meeting.ts`.

Booking confirm flow:

1. Route loads Calendar bundle.
2. `confirmBooking()` validates minimum notice for guests.
3. Slot engine `assignMember()` checks eligibility.
4. `prepareInvite()` (`lib/booking/invite-links.ts`) generates the manage token and appends Reschedule/Cancel links to the event description.
5. Google event is created with Scheduler as organizer (Google emails the invite).
6. Meeting row is inserted, then the same token is persisted (`manageToken.createForMeeting(id, { token })`); the result and public confirm API return `manageLinks`.

Manage links:

- URLs: `lib/meeting-tokens/links.ts` (`buildManageLinks`, `manageLinksFromManageUrl`). Tokens: `lib/meeting-tokens/tokens.ts` (sha256-hashed in `meeting_manage_tokens`; issuing never revokes others).
- Email/invite rendering: `lib/email/render-template.ts` (`applyManageLinks`, `MANAGE_LINKS_FOOTER`, placeholders `{{manageUrl}}`/`{{rescheduleUrl}}`/`{{cancelUrl}}`).
- Reschedule (`lib/booking/reschedule-meeting.ts`) and reassign (`lib/booking/reassign-meeting.ts`) send a new invite with fresh links and rotate tokens; guest cancel (`lib/booking/cancel-meeting-by-token.ts`) stores `cancellationReason` and keeps links valid.
- Scheduler view: guest-cancelled Meetings show a "Cancelled by guest" badge and reason in `components/booking/meetings-table.tsx` / `meeting-card.tsx`.

### Availability View

- UI: `components/availability-grid/availability-grid.tsx`.
- Date navigation: toolbar popover (`availability-date-picker.tsx`); optional URL `?date=YYYY-MM-DD&view=day|week` after first navigation (`availability-url.ts`).
- Member busy columns: `app/api/calendars/[id]/availability/route.ts` + `build-member-busy-blocks.ts`; these show Google FreeBusy/access only.
- Bookable column: `components/availability-grid/fetch-bookable-slots.ts` -> slot engine with `bookingPolicy: "admin"`; this respects caps, working hours, FreeBusy, and existing Meetings.
- Grid helpers: `components/availability-grid/time-utils.ts`, `grid-hour-lines.tsx`, `member-column.tsx`, `bookable-overlay.tsx`.

## Google Calendar And DWD

- Port interface: `lib/ports/google-calendar.ts`.
- Real implementation: `lib/google/`.
- Stubs for tests/dev fallback: `lib/stubs/google-calendar-stub.ts`.
- Dependency wiring: `lib/deps.ts`.
- ADR/setup: `docs/adr/001-google-dwd.md`.

Important invariant: Scheduler OAuth is identity only. Calendar API reads/writes use the DWD service account. Event create/delete impersonates the Scheduler; FreeBusy uses `GOOGLE_DWD_SUBJECT_EMAIL` when set.

## Auth

- Auth exports: `auth.ts`, `lib/auth/index.ts`.
- Domain/base URL helpers: `lib/auth/domain.ts`, `lib/auth/base-url.ts`.
- Route protection: `middleware.ts`.
- Server auth guard helpers: `components/calendar-admin/require-scheduler.ts`.

## UI, Brand, Layout

- UI primitives: `components/ui/`.
- Page/layout helpers: `components/layout/`.
- Admin/public shell and brand: `components/brand/`, `lib/brand/`, `app/layout.tsx`, `app/(admin)/layout.tsx`, `app/book/layout.tsx`.
- Brand defaults: `lib/brand/default-preset.ts` (runtime default via `getBrandConfig()`); optional `lib/brand/gushwork-preset.ts` for Gushwork white-label values.
- Global tokens/styles: `app/globals.css`. Layout tokens: `--header-h` (shell header), `--rail-w` (Calendar rail), `--content-admin` / `--content-booking` (120rem caps, so pages fill large screens), `--page-px` (grows at 64rem and 96rem). `.settings-row` puts a settings section's heading beside its fields from 80rem (Scheduling, Policies panels). Tailwind skips `docs/`, `.agents/`, `.claude/`, `.cursor/` and `graphify-out/` when scanning for classes.
- Design language: `.agents/skills/gushwork-ui-design/` (tokens, component recipes); `frontend-design` for composition.
- Toasts: `components/ui/toast.ts`, `components/ui/toaster.tsx`.

### Loading and data

- Route loading/error boundaries: `app/(admin)/calendars/{loading,error}.tsx` (full page), `app/(admin)/calendars/[id]/{loading,error}.tsx` (content pane; header + sidebar stay mounted), `app/book/[slug]/{loading,error}.tsx`, `app/manage/[token]/{loading,error}.tsx`.
- Shared skeletons: `components/layout/route-skeletons.tsx` (also `BookingPageSkeleton` for manage pages, and `WeekBookingSkeleton`, which server-renders the public page's heading); error UI: `components/layout/route-error.tsx`; panel skeleton: `components/calendar-admin/admin-panel-skeleton.tsx`.
- Admin panels receive server-loaded `initial*` props from their page (`teams`, `links`, `scheduling`, `policies`, `integrations`, `api-keys`, `sequences`, `meetings`); client `load*()` functions only reload after mutations. Settings shape shared with the API: `loadClientCalendarSettings()` in `lib/scheduling/load-scheduling-settings.ts`. Public booking metadata: `lib/booking/public-booking-metadata.ts` (used by `app/book/[slug]/page.tsx` and `app/api/book/[slug]/route.ts`).
- Hydration safety: `lib/ui/use-is-client.ts`, `lib/ui/use-media-query.ts`, `components/ui/client-only.tsx` (booking views, availability grid, manage page), `components/ui/local-date-time.tsx`. Server-only env (`APP_URL`) reaches client components as an `appUrl` prop.
- Guidance and verification scripts: `.agents/skills/page-loading-performance/`.

## Tests And Commands

Commands from `package.json`:

- `npm test`: full Vitest suite with `USE_STUBS=1`.
- `npm run build`: Next.js production build.
- `npm run lint`: ESLint.
- `npm run db:generate`, `npm run db:migrate`, `npm run db:push`: Drizzle workflows.
- `npm run test:visual`: Playwright visual audit script.

Testing pattern:

- Unit/source tests are colocated as `*.test.ts` or `*.test.tsx`.
- Most integration-style tests rely on stubs through `USE_STUBS=1`.
- When changing a module, run the closest test first, then broader suites as needed.

## Documentation Maintenance

Update this file when you add, move, rename, or significantly change:

- Database tables/columns, migrations, or mapping.
- App/API routes.
- Core booking, slot, availability, auth, Google, or deployment flows.
- Shared UI/brand structure that agents need to find.
