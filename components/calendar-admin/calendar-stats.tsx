import { cn } from "@/lib/ui/cn";
import { ArrowUpRight, CalendarClock, ChartColumn, Users } from "lucide-react";
import Link from "next/link";

export type CalendarStatsProps = {
  calendarId: string;
  memberCount: number;
  upcomingMeetingCount: number;
  /** Meetings created in the last 30 days; links to the Analytics page. */
  bookedLast30Days: number;
  className?: string;
};

export function CalendarStats({
  calendarId,
  memberCount,
  upcomingMeetingCount,
  bookedLast30Days,
  className,
}: CalendarStatsProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-3 divide-x divide-neutral-100 overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3",
        className,
      )}
    >
      <Link
        href={`/calendars/${calendarId}?tab=members`}
        className="interactive flex min-w-0 flex-col gap-1.5 px-3 py-4 transition-colors hover:bg-neutral-25 sm:px-6 sm:py-6"
      >
        <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-1.5">
          <Users className="h-5 w-5 text-primary-500" aria-hidden />
          <span className="text-sm font-normal text-neutral-900 sm:text-base">Members</span>
        </div>
        <div className="numeric font-grotesk text-2xl leading-[140%] font-semibold text-neutral-900 sm:text-[32px]">
          {memberCount}
        </div>
      </Link>
      <Link
        href={`/calendars/${calendarId}/meetings`}
        className="interactive flex min-w-0 flex-col gap-1.5 px-3 py-4 transition-colors hover:bg-neutral-25 sm:px-6 sm:py-6"
      >
        <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-1.5">
          <CalendarClock className="h-5 w-5 text-primary-500" aria-hidden />
          <span className="text-sm font-normal text-neutral-900 sm:text-base">
            Upcoming<span className="hidden sm:inline"> meetings</span>
          </span>
        </div>
        <div className="numeric font-grotesk text-2xl leading-[140%] font-semibold text-neutral-900 sm:text-[32px]">
          {upcomingMeetingCount}
        </div>
      </Link>
      <Link
        href={`/calendars/${calendarId}/analytics`}
        className="interactive group flex min-w-0 flex-col gap-1.5 px-3 py-4 transition-colors hover:bg-neutral-25 sm:px-6 sm:py-6"
      >
        <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-1.5">
          <ChartColumn className="h-5 w-5 text-primary-500" aria-hidden />
          <span className="text-sm font-normal text-neutral-900 sm:text-base">
            Booked<span className="sm:hidden"> · 30d</span>
            <span className="hidden sm:inline"> · last 30 days</span>
          </span>
          <ArrowUpRight
            className="ml-auto hidden h-4 w-4 text-neutral-500 opacity-0 transition-opacity group-hover:opacity-100 sm:block"
            aria-hidden
          />
        </div>
        <div className="numeric font-grotesk text-2xl leading-[140%] font-semibold text-neutral-900 sm:text-[32px]">
          {bookedLast30Days}
        </div>
      </Link>
    </div>
  );
}
