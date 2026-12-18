import Link from "next/link";
import { DeleteMemberButton } from "@/components/calendar-admin/delete-member-button";
import { Badge } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/ui/cn";
import type { CalendarMember } from "@/lib/types";
import { ChevronRight } from "lucide-react";

/** Calendar-level values a Member falls back to when it has no override. */
export type MemberListDefaults = {
  maxPerDay: number;
  maxPerWeek: number;
  timezone: string;
};

type MemberListProps = {
  calendarId: string;
  members: CalendarMember[];
  defaults?: MemberListDefaults;
  className?: string;
};

const headCell =
  "px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-neutral-600";

/**
 * Members as a clean table: identity first, then the scheduling rules that
 * differ per Member (timezone, hours, caps). Overrides read darker than the
 * Calendar defaults they replace.
 */
export function MemberList({
  calendarId,
  members,
  defaults,
  className,
}: MemberListProps) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-neutral-100 bg-neutral-25">
            <th scope="col" className={cn(headCell, "pl-4 sm:pl-6")}>
              Member
            </th>
            <th scope="col" className={cn(headCell, "hidden lg:table-cell")}>
              Timezone
            </th>
            <th scope="col" className={cn(headCell, "hidden md:table-cell")}>
              Working hours
            </th>
            <th scope="col" className={cn(headCell, "hidden sm:table-cell")}>
              Daily cap
            </th>
            <th scope="col" className={cn(headCell, "hidden sm:table-cell")}>
              Weekly cap
            </th>
            <th scope="col" className={cn(headCell, "w-px pr-6")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => {
            const href = `/calendars/${calendarId}/members/${member.id}`;
            const name = member.displayName ?? member.email;
            return (
              <tr
                key={member.id}
                className="group border-b border-neutral-100 transition-colors last:border-0 hover:bg-neutral-25"
              >
                <td className="w-full max-w-0 py-0 pr-4 pl-4 sm:w-auto sm:max-w-none sm:pl-6">
                  <Link
                    href={href}
                    className="interactive flex min-h-14 min-w-0 items-center gap-3 py-2"
                  >
                    <Avatar name={name} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink group-hover:text-primary">
                        {name}
                      </span>
                      {member.displayName && (
                        <span className="block truncate text-ink-muted">
                          {member.email}
                        </span>
                      )}
                    </span>
                  </Link>
                </td>
                <td className="hidden px-4 py-2 text-neutral-600 lg:table-cell">
                  <OverrideValue
                    value={member.timezone}
                    fallback={defaults?.timezone ?? "Calendar timezone"}
                  />
                </td>
                <td className="hidden px-4 py-2 md:table-cell">
                  {member.workingHoursOverride ? (
                    <Badge variant="info">Custom</Badge>
                  ) : (
                    <span className="text-neutral-500">Calendar hours</span>
                  )}
                </td>
                <td className="numeric hidden px-4 py-2 sm:table-cell">
                  <OverrideValue
                    value={member.maxPerDayOverride}
                    fallback={defaults?.maxPerDay}
                  />
                </td>
                <td className="numeric hidden px-4 py-2 sm:table-cell">
                  <OverrideValue
                    value={member.maxPerWeekOverride}
                    fallback={defaults?.maxPerWeek}
                  />
                </td>
                <td className="py-2 pr-3 pl-2 sm:pr-6 sm:pl-4">
                  <div className="flex items-center justify-end gap-1">
                    <DeleteMemberButton
                      calendarId={calendarId}
                      memberId={member.id}
                      memberName={name}
                      compact
                    />
                    <Link
                      href={href}
                      aria-label={`Edit ${name}`}
                      className="interactive rounded-md p-1.5 text-ink-muted hover:bg-white hover:text-neutral-900"
                    >
                      <ChevronRight className="h-5 w-5" aria-hidden />
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function OverrideValue({
  value,
  fallback,
}: {
  value: string | number | null;
  fallback?: string | number;
}) {
  if (value != null) {
    return <span className="font-medium text-neutral-900">{value}</span>;
  }
  if (fallback == null) {
    return <span className="text-neutral-500">Default</span>;
  }
  return (
    <span className="text-neutral-500" title="Calendar default">
      {fallback}
    </span>
  );
}
