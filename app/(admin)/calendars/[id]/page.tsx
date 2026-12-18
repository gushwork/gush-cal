import {
  CalendarOverviewPanels,
  OVERVIEW_UPCOMING_LIMIT,
} from "@/components/calendar-admin/calendar-overview-panels";
import { CalendarStats } from "@/components/calendar-admin/calendar-stats";
import { loadCalendarBundle } from "@/components/calendar-admin/load-calendar-bundle";
import { getSchedulerId } from "@/lib/auth";
import { calendarPageTitle, pageTitle } from "@/lib/brand/metadata";
import type { Metadata } from "next";
import { listMeetingsForCalendar } from "@/lib/booking/list-meetings";
import { notFound, redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const schedulerId = await getSchedulerId();
  if (!schedulerId) {
    return pageTitle("Calendar");
  }

  const { id } = await params;
  const bundle = await loadCalendarBundle(id, schedulerId);
  if (!bundle) {
    return pageTitle("Calendar");
  }

  return pageTitle(bundle.name);
}

export default async function CalendarOverviewPage({
  params,
  searchParams,
}: PageProps) {
  const schedulerId = await getSchedulerId();
  if (!schedulerId) {
    redirect("/login");
  }

  const { id } = await params;
  const { tab: tabParam } = await searchParams;

  if (tabParam === "members") {
    redirect(`/calendars/${id}/members`);
  }
  if (tabParam === "settings") {
    redirect(`/calendars/${id}/settings`);
  }

  const [bundle, allMeetings] = await Promise.all([
    loadCalendarBundle(id, schedulerId),
    listMeetingsForCalendar(id, schedulerId),
  ]);
  if (!bundle) {
    notFound();
  }

  const now = Date.now();
  const upcomingMeetings = (allMeetings ?? [])
    .filter((m) => m.cancelledAt === null && new Date(m.startsAt).getTime() >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const upcomingMeetingCount = upcomingMeetings.length;
  const thirtyDaysAgo = now - 30 * 86_400_000;
  const bookedLast30Days =
    allMeetings?.filter((m) => new Date(m.createdAt).getTime() >= thirtyDaysAgo)
      .length ?? 0;

  return (
    <div className="space-y-[var(--section-gap)]">
      <CalendarStats
        calendarId={id}
        memberCount={bundle.members.length}
        upcomingMeetingCount={upcomingMeetingCount}
        bookedLast30Days={bookedLast30Days}
      />
      <CalendarOverviewPanels
        calendarId={id}
        upcoming={upcomingMeetings.slice(0, OVERVIEW_UPCOMING_LIMIT)}
        members={bundle.members}
      />
    </div>
  );
}
