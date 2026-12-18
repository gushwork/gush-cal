"use client";

import { ChevronDown } from "lucide-react";
import { useId, useMemo, useRef, type KeyboardEvent } from "react";
import type { IanaTimezone } from "@/lib/types";
import { cn } from "@/lib/ui/cn";
import { formatTimezoneOption } from "./format";

export type DurationSwitcherProps = {
  durations: number[];
  value: number;
  onChange: (minutes: number) => void;
  className?: string;
};

/** More options than this switch to compact labels ("15m") to stay on one row. */
const FULL_LABEL_MAX_OPTIONS = 3;

/**
 * Segmented control for the meeting length (a radio group). Segments share the
 * width equally and never wrap; with many lengths the labels shorten to "15m"
 * (still announced as "15 min").
 */
export function DurationSwitcher({
  durations,
  value,
  onChange,
  className,
}: DurationSwitcherProps) {
  const compact = durations.length > FULL_LABEL_MAX_OPTIONS;
  const groupRef = useRef<HTMLDivElement>(null);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    const index = durations.indexOf(value);
    const next = durations[(index + step + durations.length) % durations.length];
    onChange(next);
    groupRef.current
      ?.querySelector<HTMLButtonElement>(`[data-minutes="${next}"]`)
      ?.focus();
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label="Meeting length"
      className={cn(
        "inline-grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-neutral-50 p-1",
        className,
      )}
      onKeyDown={handleKeyDown}
    >
      {durations.map((minutes) => {
        const selected = minutes === value;
        return (
          <button
            key={minutes}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            data-minutes={minutes}
            onClick={() => onChange(minutes)}
            className={cn(
              "interactive rounded-lg py-1.5 text-center text-sm font-medium whitespace-nowrap tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              compact ? "px-1.5" : "px-3",
              selected
                ? "bg-white text-neutral-900 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900",
            )}
          >
            {compact ? (
              <>
                {minutes}
                <span aria-hidden>m</span>
                <span className="sr-only"> min</span>
              </>
            ) : (
              `${minutes} min`
            )}
          </button>
        );
      })}
    </div>
  );
}

const FALLBACK_TIMEZONES: IanaTimezone[] = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "Europe/London",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "UTC",
];

type TimezoneOption = { value: IanaTimezone; label: string; offset: number };

let cachedOptions: TimezoneOption[] | null = null;

function offsetFromLabel(label: string): number {
  const match = label.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!match) {
    return 0;
  }
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

function toOption(value: IanaTimezone, at: Date): TimezoneOption {
  const label = formatTimezoneOption(value, at);
  return { value, label, offset: offsetFromLabel(label) };
}

/** Every IANA zone the browser knows, labelled and sorted by UTC offset. */
function timezoneOptions(): TimezoneOption[] {
  if (cachedOptions) {
    return cachedOptions;
  }
  let zones: IanaTimezone[];
  try {
    zones = Intl.supportedValuesOf("timeZone");
  } catch {
    zones = FALLBACK_TIMEZONES;
  }
  const now = new Date();
  cachedOptions = zones
    .map((zone) => toOption(zone, now))
    .sort((a, b) => a.offset - b.offset || a.value.localeCompare(b.value));
  return cachedOptions;
}

export type TimezoneSelectProps = {
  value: IanaTimezone;
  onChange: (timezone: IanaTimezone) => void;
};

/** Inline "(GMT+05:30) Asia/Kolkata ⌄" picker backed by a native select. */
export function TimezoneSelect({ value, onChange }: TimezoneSelectProps) {
  const id = useId();
  const options = useMemo(() => {
    const all = timezoneOptions();
    return all.some((option) => option.value === value)
      ? all
      : [toOption(value, new Date()), ...all];
  }, [value]);

  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <label htmlFor={id} className="sr-only">
        Time zone
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="interactive w-full min-w-0 cursor-pointer appearance-none truncate rounded-md bg-transparent py-0.5 pr-6 text-sm text-neutral-800 outline-none hover:text-neutral-900 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-0 size-4 text-neutral-500"
      />
    </div>
  );
}
