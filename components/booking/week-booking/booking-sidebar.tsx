"use client";

import { Clock, Globe, Users } from "lucide-react";
import type { ReactNode } from "react";
import type { TeamOption } from "@/components/booking/team-picker";
import type { IanaTimezone } from "@/lib/types";
import { BookingIdentity } from "./booking-identity";
import { formatDurationLong, formatTimezoneOption } from "./format";
import { DurationSwitcher, TimezoneSelect } from "./sidebar-controls";

export type MeetingLengthProps = {
  durations: number[];
  value: number;
  onChange: (minutes: number) => void;
  /** Show the length as text (after booking, or with one duration). */
  readOnly?: boolean;
  /** Stretch the switch across the row (sidebar). */
  fill?: boolean;
};

/** Clock icon + length switch (several durations) or "30 minutes". */
export function MeetingLength({
  durations,
  value,
  onChange,
  readOnly,
  fill,
}: MeetingLengthProps) {
  return (
    <div className="flex items-center gap-3">
      <Clock aria-hidden className="size-5 shrink-0 text-neutral-500" />
      {durations.length > 1 && !readOnly ? (
        <DurationSwitcher
          durations={durations}
          value={value}
          onChange={onChange}
          className={fill ? "min-w-0 flex-1" : undefined}
        />
      ) : (
        <span className="py-0.5">{formatDurationLong(value)}</span>
      )}
    </div>
  );
}

export type ViewerTimezoneProps = {
  value: IanaTimezone;
  onChange: (timezone: IanaTimezone) => void;
  readOnly?: boolean;
  className?: string;
};

/** Globe icon + timezone select. */
export function ViewerTimezone({ value, onChange, readOnly, className }: ViewerTimezoneProps) {
  return (
    <div className={className ?? "flex items-center gap-3"}>
      <Globe aria-hidden className="size-5 shrink-0 text-neutral-500" />
      {readOnly ? (
        <span>{formatTimezoneOption(value)}</span>
      ) : (
        <TimezoneSelect value={value} onChange={onChange} />
      )}
    </div>
  );
}

export type BookingSidebarProps = {
  calendarName: string;
  description?: string;
  team: TeamOption | null;
  /** Shown when the guest picked the Team themselves. */
  onChangeTeam?: () => void;
  meetingLength: MeetingLengthProps;
  timezone: ViewerTimezoneProps;
  /** Mini month, hidden after booking or while choosing a Team. */
  monthPicker: ReactNode;
};

/** Public booking sidebar: who you are booking, length, timezone, month. */
export function BookingSidebar({
  calendarName,
  description,
  team,
  onChangeTeam,
  meetingLength,
  timezone,
  monthPicker,
}: BookingSidebarProps) {
  return (
    <aside className="flex shrink-0 flex-col gap-6 border-b border-neutral-100 p-4 sm:grid sm:grid-cols-2 sm:gap-8 sm:p-6 lg:flex lg:w-80 lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="space-y-6">
        <BookingIdentity calendarName={calendarName} />

        <div className="space-y-3 text-sm text-neutral-800">
          {team ? (
            <div className="flex items-center gap-3">
              <Users aria-hidden className="size-5 shrink-0 text-neutral-500" />
              <span className="min-w-0">
                {team.name}
                {onChangeTeam ? (
                  <button
                    type="button"
                    className="interactive ml-2 text-primary hover:underline"
                    onClick={onChangeTeam}
                  >
                    Change
                  </button>
                ) : null}
              </span>
            </div>
          ) : null}
          <MeetingLength {...meetingLength} fill />
          <ViewerTimezone {...timezone} />
        </div>

        {description ? (
          <p className="text-sm leading-body text-neutral-600">{description}</p>
        ) : null}
      </div>

      {monthPicker ? (
        <div className="sm:max-w-xs lg:mt-auto lg:max-w-none">{monthPicker}</div>
      ) : null}
    </aside>
  );
}
