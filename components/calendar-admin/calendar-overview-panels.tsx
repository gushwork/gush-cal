import { LocalDateTime } from "@/components/ui/local-date-time";
import type { CalendarMember, Meeting } from "@/lib/types";
import {
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  Clock,
  Settings,
  UserPlus,
  Video,
} from "lucide-react";
import Link from "next/link";

/** How many upcoming Meetings the Overview lists before linking to the full list. */
export const OVERVIEW_UPCOMING_LIMIT = 6;

export type CalendarOverviewPanelsProps = {
  calendarId: string;
  /** Next active Meetings, soonest first (already filtered and capped by the page). */
  upcoming: Meeting[];
  members: CalendarMember[];
};

/**
 * Overview body under the stat strip: the next Meetings beside quick actions.
 * Server-rendered from data the page already loads; times format on the client
 * through `LocalDateTime`, so nothing timezone-dependent renders on the server.
 */
export function CalendarOverviewPanels({
  calendarId,
  upcoming,
  members,
}: CalendarOverviewPanelsProps) {
  const base = `/calendars/${calendarId}`;
  const memberName = new Map(
    members.map((member) => [member.id, member.displayName ?? member.email]),
  );

  return (
    <div className="grid grid-cols-1 gap-[var(--section-gap)] xl:grid-cols-3">
      <section
        aria-labelledby="overview-upcoming"
        className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3 xl:col-span-2"
      >
        <header className="flex items-center justify-between gap-4 px-6 py-4">
          <div>
            <h2
              id="overview-upcoming"
              className="font-grotesk text-lg font-medium text-neutral-900"
            >
              Upcoming meetings
            </h2>
            <p className="text-[13px] text-neutral-500">Next on this Calendar, in your timezone</p>
          </div>
          <Link
            href={`${base}/meetings`}
            className="interactive inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium text-primary hover:text-primary-600"
          >
            View all
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </header>

        {upcoming.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 border-t border-neutral-100 px-6 py-12 text-center">
            <CalendarClock className="h-6 w-6 text-neutral-500" aria-hidden />
            <p className="text-sm font-medium text-neutral-900">Nothing booked yet</p>
            <p className="text-sm text-neutral-500">
              Share the public link or book a time for a guest.
            </p>
          </div>
        ) : (
          <ul className="border-t border-neutral-100">
            {upcoming.map((meeting) => (
              <li
                key={meeting.id}
                className="flex items-center gap-4 border-b border-neutral-100 px-6 py-3 transition-colors last:border-0 hover:bg-neutral-25"
              >
                <div className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-primary-25 py-1 text-primary">
                  <span className="text-[11px] font-semibold uppercase tracking-wide">
                    <LocalDateTime value={meeting.startsAt} options={{ month: "short" }} />
                  </span>
                  <span className="numeric font-grotesk text-lg leading-tight font-semibold">
                    <LocalDateTime value={meeting.startsAt} options={{ day: "numeric" }} />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-900">
                    {meeting.subject}
                  </p>
                  <p className="truncate text-sm text-neutral-500">
                    <LocalDateTime
                      value={meeting.startsAt}
                      options={{ weekday: "short", hour: "numeric", minute: "2-digit" }}
                    />
                    {" · "}
                    {meeting.durationMinutes} min
                    {meeting.guestEmail ? ` · ${meeting.guestEmail}` : ""}
                  </p>
                </div>
                <span className="hidden max-w-48 shrink-0 truncate rounded-full bg-neutral-50 px-2.5 py-0.5 text-xs font-medium text-neutral-800 md:inline">
                  {memberName.get(meeting.assignedMemberId) ?? "Member"}
                </span>
                {meeting.meetLink && (
                  <a
                    href={meeting.meetLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="interactive inline-flex shrink-0 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-900 hover:bg-neutral-25"
                    aria-label={`Join ${meeting.subject}`}
                  >
                    <Video className="h-3.5 w-3.5 text-primary" aria-hidden />
                    Join
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="overview-actions"
        className="h-fit min-w-0 overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3"
      >
        <header className="px-6 py-4">
          <h2
            id="overview-actions"
            className="font-grotesk text-lg font-medium text-neutral-900"
          >
            Quick actions
          </h2>
          <p className="text-[13px] text-neutral-500">Common tasks for this Calendar</p>
        </header>
        <ul className="border-t border-neutral-100">
          <QuickAction
            href={`${base}/book`}
            icon={CalendarPlus}
            label="Book a meeting"
            hint="Schedule on behalf of a guest"
          />
          <QuickAction
            href={`${base}/availability`}
            icon={Clock}
            label="Check availability"
            hint="See who is free across Members"
          />
          <QuickAction
            href={`${base}/members/new`}
            icon={UserPlus}
            label="Add a Member"
            hint="Pool another interviewer's calendar"
          />
          <QuickAction
            href={`${base}/settings`}
            icon={Settings}
            label="Edit settings"
            hint="Lengths, hours, window and caps"
          />
        </ul>
      </section>
    </div>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  hint,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint: string;
}) {
  return (
    <li className="border-b border-neutral-100 last:border-0">
      <Link
        href={href}
        className="interactive group flex items-center gap-3 px-6 py-3 hover:bg-neutral-25"
      >
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-25 text-primary"
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-neutral-900">{label}</span>
          <span className="block truncate text-xs text-neutral-500">{hint}</span>
        </span>
        <ArrowRight
          className="h-4 w-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden
        />
      </Link>
    </li>
  );
}
