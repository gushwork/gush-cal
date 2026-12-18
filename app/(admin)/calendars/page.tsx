import { pageTitle } from "@/lib/brand/metadata";
import { PageContainer } from "@/components/layout/page-container";
import { Button, EmptyState, PageHeader } from "@/components/ui";
import { getSchedulerId } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { toCalendar } from "@/lib/db/mappers";
import { calendarMembers, calendars, meetings } from "@/lib/db/schema";
import { and, count, desc, eq, gte, isNull } from "drizzle-orm";
import {
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CalendarDays,
  Clock,
  Plus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = pageTitle("Calendars");

export default async function CalendarsListPage() {
  const schedulerId = await getSchedulerId();
  if (!schedulerId) {
    redirect("/login");
  }

  // Both queries filter by Scheduler, so they run in parallel (one round trip).
  const nowIso = new Date().toISOString();
  const [rows, upcomingRows] = await Promise.all([
    getDb()
      .select({
        calendar: calendars,
        memberCount: count(calendarMembers.id),
      })
      .from(calendars)
      .leftJoin(calendarMembers, eq(calendars.id, calendarMembers.calendarId))
      .where(eq(calendars.schedulerId, schedulerId))
      .groupBy(calendars.id)
      .orderBy(desc(calendars.createdAt)),
    getDb()
      .select({
        calendarId: meetings.calendarId,
        upcoming: count(),
      })
      .from(meetings)
      .innerJoin(calendars, eq(meetings.calendarId, calendars.id))
      .where(
        and(
          eq(calendars.schedulerId, schedulerId),
          gte(meetings.startsAt, nowIso),
          isNull(meetings.cancelledAt),
        ),
      )
      .groupBy(meetings.calendarId),
  ]);

  const items = rows.map((row) => toCalendar(row.calendar));
  const memberCountByCalendar = new Map(
    rows.map((row) => [row.calendar.id, row.memberCount]),
  );
  const upcomingByCalendar = new Map(
    upcomingRows.map((row) => [row.calendarId, row.upcoming]),
  );

  const totalMembers = rows.reduce((sum, row) => sum + row.memberCount, 0);
  const totalUpcoming = upcomingRows.reduce((sum, row) => sum + row.upcoming, 0);

  return (
    <PageContainer>
      <PageHeader
        title="Calendars"
        subtitle="Manage shared calendars and member availability."
        actions={
          <Button asChild size="md">
            <Link href="/calendars/new">
              <Plus className="h-4 w-4" aria-hidden />
              New Calendar
            </Link>
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No calendars yet"
          description="Create a calendar to start pooling member availability and sharing a booking link."
          action={
            <Button asChild>
              <Link href="/calendars/new">Create Calendar</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-[var(--section-gap)]">
          <dl className="grid grid-cols-3 divide-x divide-neutral-100 overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3">
            <SummaryStat icon={CalendarDays} label="Calendars" value={items.length} />
            <SummaryStat
              icon={Users}
              label="Members across calendars"
              shortLabel="Members"
              value={totalMembers}
            />
            <SummaryStat
              icon={CalendarClock}
              label="Upcoming meetings"
              shortLabel="Upcoming"
              value={totalUpcoming}
            />
          </dl>

          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {items.map((cal) => (
              <li key={cal.id} className="min-w-0">
                <CalendarCard
                  id={cal.id}
                  name={cal.name}
                  slug={cal.slug}
                  durations={cal.durations}
                  memberCount={memberCountByCalendar.get(cal.id) ?? 0}
                  upcomingCount={upcomingByCalendar.get(cal.id) ?? 0}
                />
              </li>
            ))}
            <li className="min-w-0">
              <Link
                href="/calendars/new"
                className="interactive flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-200 bg-white/60 text-sm font-medium text-neutral-600 hover:border-primary-300 hover:bg-primary-25 hover:text-primary"
              >
                <span
                  aria-hidden
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-current"
                >
                  <Plus className="h-4 w-4" />
                </span>
                New Calendar
              </Link>
            </li>
          </ul>
        </div>
      )}
    </PageContainer>
  );
}

function SummaryStat({
  icon: Icon,
  label,
  shortLabel,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  /** Shown instead of `label` on phones. */
  shortLabel?: string;
  value: number;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 px-3 py-3 sm:px-6 sm:py-4">
      <dt className="flex items-center gap-1.5 text-xs text-neutral-600 sm:text-sm">
        <Icon className="h-4 w-4 shrink-0 text-primary-500" aria-hidden />
        {shortLabel ? (
          <>
            <span className="truncate sm:hidden">{shortLabel}</span>
            <span className="hidden sm:inline">{label}</span>
          </>
        ) : (
          <span className="truncate">{label}</span>
        )}
      </dt>
      <dd className="numeric font-grotesk text-xl font-semibold text-neutral-900 sm:text-2xl">
        {value}
      </dd>
    </div>
  );
}

function CalendarCard({
  id,
  name,
  slug,
  durations,
  memberCount,
  upcomingCount,
}: {
  id: string;
  name: string;
  slug: string;
  durations: number[];
  memberCount: number;
  upcomingCount: number;
}) {
  return (
    <Link
      href={`/calendars/${id}`}
      className="interactive group flex h-full flex-col overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3 transition-shadow hover:border-primary-200 hover:shadow-s4"
    >
      <div className="flex items-start gap-3 p-4">
        <span
          aria-hidden
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary-soft text-primary"
        >
          <Calendar className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-ink">{name}</span>
          <span className="mt-0.5 block truncate text-sm text-neutral-500">
            /book/{slug}
          </span>
        </span>
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-neutral-500 transition-colors group-hover:text-primary"
          aria-hidden
        />
      </div>
      {/* Lengths are a variable-length list: chips wrap cleanly here, while the
          footer stays one line so footers line up across a grid row. */}
      <div className="flex items-start gap-2 px-4 pb-4">
        <Clock className="mt-1 h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden />
        <ul aria-label="Meeting lengths" className="flex flex-wrap gap-1.5">
          {durations.map((minutes) => (
            <li
              key={minutes}
              className="numeric rounded-full border border-neutral-100 bg-neutral-25 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-neutral-800"
            >
              {minutes} min
            </li>
          ))}
        </ul>
      </div>
      <dl className="mt-auto grid grid-cols-2 divide-x divide-neutral-100 border-t border-neutral-100 bg-neutral-25/60">
        <CardStat label={memberCount === 1 ? "Member" : "Members"} value={String(memberCount)} />
        <CardStat label="Upcoming" value={String(upcomingCount)} />
      </dl>
    </Link>
  );
}

function CardStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-3 py-3 sm:px-4">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className="numeric mt-0.5 truncate font-grotesk text-base font-semibold text-neutral-900 sm:text-lg">
        {value}
      </dd>
    </div>
  );
}
