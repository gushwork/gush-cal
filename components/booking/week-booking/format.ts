import type { DateKey } from "@/components/booking/types";
import type { IanaTimezone } from "@/lib/types";
import type { YearMonth } from "./week-math";

/** A date key as a Date at noon UTC, safe to format with `timeZone: "UTC"`. */
function keyAsUtcNoon(key: DateKey): Date {
  return new Date(`${key}T12:00:00Z`);
}

function lowercaseMeridiem(label: string): string {
  return label.replace(/\s?([AP])\.?M\.?/i, (_, letter: string) =>
    ` ${letter.toLowerCase()}m`,
  );
}

/** "4:45 pm" in the viewer timezone. */
export function formatSlotTime(
  instant: string | Date,
  timezone: IanaTimezone,
): string {
  return lowercaseMeridiem(
    new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
    }).format(new Date(instant)),
  );
}

/** "4:45 pm – 5:15 pm" */
export function formatSlotRange(
  startsAt: string,
  durationMinutes: number,
  timezone: IanaTimezone,
): string {
  const end = new Date(new Date(startsAt).getTime() + durationMinutes * 60_000);
  return `${formatSlotTime(startsAt, timezone)} – ${formatSlotTime(end, timezone)}`;
}

/** Gutter label for an hour of the day: "7am", "12pm" (or "07" in 24h locales). */
export function formatHourLabel(hour: number): string {
  const label = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2024, 0, 1, hour)));
  return lowercaseMeridiem(label).replace(" ", "");
}

/** "Monday, December 28, 2026" */
export function formatLongDate(key: DateKey): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(keyAsUtcNoon(key));
}

/** "Monday, December 28" */
export function formatDayLabel(key: DateKey): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(keyAsUtcNoon(key));
}

/** "Tue, Jan 5" */
export function formatShortDate(key: DateKey): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(keyAsUtcNoon(key));
}

/** Column header parts: weekday "Sun" and day of month 27. */
export function formatDayHeader(key: DateKey): { weekday: string; day: number } {
  return {
    weekday: new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      timeZone: "UTC",
    }).format(keyAsUtcNoon(key)),
    day: Number(key.slice(8, 10)),
  };
}

/** "December 2026" */
export function formatMonthLabel(month: YearMonth): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(month.year, month.month - 1, 15)));
}

/** Toolbar title: "December 2026", "Nov – Dec 2026" or "Dec 2026 – Jan 2027". */
export function formatRangeLabel(days: DateKey[]): string {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) {
    return "";
  }
  const [firstYear, firstMonth] = first.split("-");
  const [lastYear, lastMonth] = last.split("-");
  if (firstYear === lastYear && firstMonth === lastMonth) {
    return formatMonthLabel({ year: Number(firstYear), month: Number(firstMonth) });
  }
  const short = (key: DateKey, withYear: boolean) =>
    new Intl.DateTimeFormat(undefined, {
      month: "short",
      ...(withYear ? { year: "numeric" as const } : {}),
      timeZone: "UTC",
    }).format(keyAsUtcNoon(key));
  if (firstYear === lastYear) {
    return `${short(first, false)} – ${short(last, true)}`;
  }
  return `${short(first, true)} – ${short(last, true)}`;
}

function offsetName(
  timezone: IanaTimezone,
  style: "shortOffset" | "longOffset",
  at: Date,
): string {
  try {
    const name =
      new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        timeZoneName: style,
      })
        .formatToParts(at)
        .find((part) => part.type === "timeZoneName")?.value ?? "GMT";
    if (name === "GMT" || name === "UTC") {
      return style === "longOffset" ? "GMT+00:00" : "GMT";
    }
    return name;
  } catch {
    return timezone;
  }
}

/** Short offset for the grid corner: "GMT+5:30". */
export function formatOffsetShort(
  timezone: IanaTimezone,
  at: Date = new Date(),
): string {
  return offsetName(timezone, "shortOffset", at);
}

/** Timezone option label: "(GMT+05:30) Asia/Kolkata". */
export function formatTimezoneOption(
  timezone: IanaTimezone,
  at: Date = new Date(),
): string {
  return `(${offsetName(timezone, "longOffset", at)}) ${timezone.replace(/_/g, " ")}`;
}

/** "30 minutes", "1 hour", "90 minutes" */
export function formatDurationLong(minutes: number): string {
  if (minutes === 60) {
    return "1 hour";
  }
  return `${minutes} minutes`;
}
