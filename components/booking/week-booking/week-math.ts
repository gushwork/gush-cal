import type { DateKey } from "@/components/booking/types";
import type { IanaTimezone, Slot } from "@/lib/types";

/**
 * Pure calendar math for the public week view. Date keys are YYYY-MM-DD in the
 * viewer timezone; arithmetic on them is plain calendar arithmetic (no clock or
 * timezone involved), so it is safe to unit test and to run anywhere.
 */

const MS_PER_MINUTE = 60_000;
export const MINUTES_PER_DAY = 24 * 60;

export type YearMonth = { year: number; month: number };

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function parseKey(key: DateKey): { year: number; month: number; day: number } {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month, day };
}

function keyFromUtcDate(date: Date): DateKey {
  return date.toISOString().slice(0, 10);
}

export function addDays(key: DateKey, days: number): DateKey {
  const { year, month, day } = parseKey(key);
  return keyFromUtcDate(new Date(Date.UTC(year, month - 1, day + days)));
}

/** Sunday = 0. */
export function weekdayOf(key: DateKey): number {
  const { year, month, day } = parseKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Sunday on or before `key`; weeks start on Sunday like the rest of the app. */
export function startOfWeek(key: DateKey): DateKey {
  return addDays(key, -weekdayOf(key));
}

export function daysFrom(start: DateKey, count: number): DateKey[] {
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}

/** Every date from `startKey` up to, not including, `endKey`. */
export function daysUntil(startKey: DateKey, endKey: DateKey): DateKey[] {
  const days: DateKey[] = [];
  for (let key = startKey; key < endKey; key = addDays(key, 1)) {
    days.push(key);
  }
  return days;
}

export function monthOf(key: DateKey): YearMonth {
  const { year, month } = parseKey(key);
  return { year, month };
}

export function firstOfMonth({ year, month }: YearMonth): DateKey {
  return `${year}-${pad2(month)}-01`;
}

export function lastOfMonth({ year, month }: YearMonth): DateKey {
  return keyFromUtcDate(new Date(Date.UTC(year, month, 0)));
}

export function addMonths({ year, month }: YearMonth, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function compareMonths(a: YearMonth, b: YearMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/**
 * Whole weeks the month grid shows: from the Sunday on or before the 1st to the
 * Sunday after the week holding the last day (exclusive).
 */
export function monthGridKeys(month: YearMonth): {
  startKey: DateKey;
  endKey: DateKey;
} {
  const startKey = startOfWeek(firstOfMonth(month));
  const endKey = addDays(startOfWeek(lastOfMonth(month)), 7);
  return { startKey, endKey };
}

function zonedParts(instant: Date, timezone: IanaTimezone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour") % 24,
    minute: read("minute"),
    second: read("second"),
  };
}

/** Minutes the timezone is ahead of UTC at `instant` (e.g. 330 for Asia/Kolkata). */
export function timezoneOffsetMinutes(
  instant: Date,
  timezone: IanaTimezone,
): number {
  const parts = zonedParts(instant, timezone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const wholeSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((asUtc - wholeSeconds) / MS_PER_MINUTE);
}

/** UTC instant of local midnight starting `key` in `timezone`. */
export function zonedStartOfDay(key: DateKey, timezone: IanaTimezone): Date {
  const { year, month, day } = parseKey(key);
  const wallClockAsUtc = Date.UTC(year, month - 1, day);
  const offset = timezoneOffsetMinutes(new Date(wallClockAsUtc), timezone);
  const candidate = wallClockAsUtc - offset * MS_PER_MINUTE;
  // Correct when a DST change falls between the guess and the real instant.
  const offsetAtCandidate = timezoneOffsetMinutes(new Date(candidate), timezone);
  if (offsetAtCandidate === offset) {
    return new Date(candidate);
  }
  return new Date(wallClockAsUtc - offsetAtCandidate * MS_PER_MINUTE);
}

/** Wall-clock minutes since local midnight for `instant` in `timezone`. */
export function minutesOfDay(
  instant: Date | string,
  timezone: IanaTimezone,
): number {
  const parts = zonedParts(new Date(instant), timezone);
  return parts.hour * 60 + parts.minute;
}

/**
 * The ISO range to request slots for one month grid, clipped to the booking
 * window. Null when the grid lies entirely outside the window.
 */
export function monthGridFetchRange(
  month: YearMonth,
  timezone: IanaTimezone,
  windowStart: Date,
  windowEnd: Date,
): { from: string; to: string } | null {
  const { startKey, endKey } = monthGridKeys(month);
  const start = Math.max(
    zonedStartOfDay(startKey, timezone).getTime(),
    windowStart.getTime(),
  );
  const end = Math.min(
    zonedStartOfDay(endKey, timezone).getTime(),
    windowEnd.getTime(),
  );
  if (start >= end) {
    return null;
  }
  return {
    from: new Date(start).toISOString(),
    to: new Date(end).toISOString(),
  };
}

export type MinuteInterval = { start: number; end: number };

/** Open time on one day: the union of every slot's [start, start + duration). */
export function availabilityIntervals(
  slots: Slot[],
  timezone: IanaTimezone,
): MinuteInterval[] {
  const intervals = slots
    .map((slot) => {
      const start = minutesOfDay(slot.startsAt, timezone);
      return {
        start,
        end: Math.min(MINUTES_PER_DAY, start + slot.durationMinutes),
      };
    })
    .sort((a, b) => a.start - b.start);

  const merged: MinuteInterval[] = [];
  for (const interval of intervals) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

/**
 * A slot's hit area on the grid. Slots overlap (a 30 min meeting can start
 * every 15 min), so each slot owns the band from its start to the next slot's
 * start (or its own end), and hovering anywhere in the band previews it.
 */
export type SlotBand = {
  slot: Slot;
  /** Minutes since local midnight. */
  start: number;
  end: number;
  bandEnd: number;
};

export function slotBands(slots: Slot[], timezone: IanaTimezone): SlotBand[] {
  const sorted = slots
    .map((slot) => ({ slot, start: minutesOfDay(slot.startsAt, timezone) }))
    .sort((a, b) => a.start - b.start);

  const bands: SlotBand[] = [];
  sorted.forEach(({ slot, start }, index) => {
    const end = Math.min(MINUTES_PER_DAY, start + slot.durationMinutes);
    const nextStart = sorted[index + 1]?.start ?? end;
    const bandEnd = Math.min(end, nextStart);
    // Skip a slot hidden behind another at the same wall-clock minute
    // (only possible on a DST fall-back night).
    if (bandEnd > start) {
      bands.push({ slot, start, end, bandEnd });
    }
  });
  return bands;
}

export type HourRange = { startHour: number; endHour: number };

/**
 * Hours the grid shows: the open time in `slots` padded by an hour each side,
 * at least `minSpanHours` tall, inside the day. Business hours by default.
 */
export function visibleHourRange(
  slots: Slot[],
  timezone: IanaTimezone,
  {
    fallback = { startHour: 8, endHour: 18 },
    minSpanHours = 8,
    padHours = 1,
  }: {
    fallback?: HourRange;
    minSpanHours?: number;
    padHours?: number;
  } = {},
): HourRange {
  if (slots.length === 0) {
    return fallback;
  }

  let earliest = MINUTES_PER_DAY;
  let latest = 0;
  for (const slot of slots) {
    const start = minutesOfDay(slot.startsAt, timezone);
    earliest = Math.min(earliest, start);
    latest = Math.max(
      latest,
      Math.min(MINUTES_PER_DAY, start + slot.durationMinutes),
    );
  }

  let startHour = Math.max(0, Math.floor(earliest / 60) - padHours);
  let endHour = Math.min(24, Math.ceil(latest / 60) + padHours);
  if (endHour - startHour < minSpanHours) {
    endHour = Math.min(24, startHour + minSpanHours);
    startHour = Math.max(0, endHour - minSpanHours);
  }
  return { startHour, endHour };
}

/** First date after `afterKey` (exclusive) that has open slots. */
export function nextDateWithSlots(
  slotsByDate: Map<DateKey, Slot[]>,
  afterKey: DateKey,
): DateKey | null {
  const candidates = [...slotsByDate.entries()]
    .filter(([key, slots]) => key > afterKey && slots.length > 0)
    .map(([key]) => key)
    .sort();
  return candidates[0] ?? null;
}
