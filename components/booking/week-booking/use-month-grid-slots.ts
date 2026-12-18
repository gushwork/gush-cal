"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { IanaTimezone, Slot } from "@/lib/types";
import { monthGridFetchRange, type YearMonth } from "./week-math";

/** Shared empty result so callers' memoized values stay stable. */
const NO_SLOTS: Slot[] = [];

type Options = {
  slotsApiPath: string;
  /** Month grids to load (whole weeks around each month). */
  months: YearMonth[];
  durationMinutes: number;
  timezone: IanaTimezone;
  windowStart: Date;
  windowEnd: Date;
  teamId: string | null;
  memberId: string | null;
  /** False while the booking target (team/member) is still resolving. */
  enabled: boolean;
};

export type MonthGridSlots = {
  /** Slots for a month grid, or null while it is loading. */
  slotsFor: (month: YearMonth) => Slot[] | null;
  /** First load error among the requested months, if any. */
  error: string | null;
  /** Drop every cached month (e.g. after a slot was taken) and refetch. */
  invalidate: () => void;
};

type CacheScope = Pick<
  Options,
  "durationMinutes" | "timezone" | "teamId" | "memberId"
>;

function cacheKey(
  month: YearMonth,
  { durationMinutes, timezone, teamId, memberId }: CacheScope,
): string {
  return [
    `${month.year}-${month.month}`,
    durationMinutes,
    timezone,
    teamId ?? "",
    memberId ?? "",
  ].join("|");
}

/**
 * Loads public slots one month grid at a time and caches them per duration,
 * timezone and booking target, so switching weeks, durations or timezones back
 * and forth does not refetch.
 */
export function useMonthGridSlots(options: Options): MonthGridSlots {
  const [cache, setCache] = useState<Record<string, Slot[]>>({});
  const [failures, setFailures] = useState<Record<string, string>>({});
  const inflight = useRef(new Set<string>());
  const generation = useRef(0);

  const {
    slotsApiPath,
    months,
    durationMinutes,
    timezone,
    windowStart,
    windowEnd,
    teamId,
    memberId,
    enabled,
  } = options;

  const scope = useMemo<CacheScope>(
    () => ({ durationMinutes, timezone, teamId, memberId }),
    [durationMinutes, timezone, teamId, memberId],
  );

  const requests = useMemo(
    () =>
      months.map((month) => ({
        key: cacheKey(month, scope),
        range: monthGridFetchRange(month, timezone, windowStart, windowEnd),
      })),
    [months, scope, timezone, windowStart, windowEnd],
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }
    for (const { key, range } of requests) {
      if (!range || key in cache || key in failures || inflight.current.has(key)) {
        continue;
      }
      inflight.current.add(key);
      const startedIn = generation.current;
      const params = new URLSearchParams({
        duration: String(durationMinutes),
        from: range.from,
        to: range.to,
        tz: timezone,
      });
      if (teamId) {
        params.set("teamId", teamId);
      }
      if (memberId) {
        params.set("memberId", memberId);
      }

      void (async () => {
        try {
          const res = await fetch(`${slotsApiPath}?${params}`);
          const data = (await res.json()) as { slots?: Slot[]; error?: string };
          if (!res.ok) {
            throw new Error(data.error ?? "Failed to load slots");
          }
          if (generation.current === startedIn) {
            setCache((prev) => ({ ...prev, [key]: data.slots ?? [] }));
          }
        } catch (err) {
          if (generation.current === startedIn) {
            setFailures((prev) => ({
              ...prev,
              [key]: err instanceof Error ? err.message : "Failed to load slots",
            }));
          }
        } finally {
          inflight.current.delete(key);
        }
      })();
    }
  }, [
    enabled,
    requests,
    cache,
    failures,
    slotsApiPath,
    durationMinutes,
    timezone,
    teamId,
    memberId,
  ]);

  const slotsFor = useCallback(
    (month: YearMonth): Slot[] | null => {
      const key = cacheKey(month, scope);
      const range = monthGridFetchRange(month, timezone, windowStart, windowEnd);
      if (!range || key in failures) {
        return NO_SLOTS;
      }
      return cache[key] ?? null;
    },
    [cache, failures, scope, timezone, windowStart, windowEnd],
  );

  const error =
    requests.map(({ key }) => failures[key]).find((message) => message) ?? null;

  const invalidate = useCallback(() => {
    generation.current += 1;
    inflight.current.clear();
    setCache({});
    setFailures({});
  }, []);

  return { slotsFor, error, invalidate };
}
