"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";
import type { DateKey } from "@/components/booking/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/cn";
import { formatDayLabel, formatMonthLabel } from "./format";
import {
  addMonths,
  compareMonths,
  daysUntil,
  monthGridKeys,
  monthOf,
  type YearMonth,
} from "./week-math";

export type MiniMonthProps = {
  month: YearMonth;
  onMonthChange: (month: YearMonth) => void;
  todayKey: DateKey;
  /** Booking window, inclusive date keys. */
  windowStartKey: DateKey;
  windowEndKey: DateKey;
  /** Open slots per day; null while the month is still loading. */
  slotCounts: Map<DateKey, number> | null;
  /** Days currently shown on the week grid. */
  visibleDays: DateKey[];
  onSelectDate: (key: DateKey) => void;
};

const WEEKDAY_LETTERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function MiniMonth({
  month,
  onMonthChange,
  todayKey,
  windowStartKey,
  windowEndKey,
  slotCounts,
  visibleDays,
  onSelectDate,
}: MiniMonthProps) {
  const days = useMemo(() => {
    const { startKey, endKey } = monthGridKeys(month);
    return daysUntil(startKey, endKey);
  }, [month]);

  const visible = useMemo(() => new Set(visibleDays), [visibleDays]);
  const canGoBack = compareMonths(month, monthOf(windowStartKey)) > 0;
  const canGoForward = compareMonths(month, monthOf(windowEndKey)) < 0;

  return (
    <div className="w-full" data-testid="mini-month">
      <div className="mb-2 flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          className="size-8 p-0"
          aria-label="Previous month"
          disabled={!canGoBack}
          onClick={() => onMonthChange(addMonths(month, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <p className="text-sm font-semibold text-neutral-900" aria-live="polite">
          {formatMonthLabel(month)}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="size-8 p-0"
          aria-label="Next month"
          disabled={!canGoForward}
          onClick={() => onMonthChange(addMonths(month, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAY_LETTERS.map((letter) => (
          <span
            key={letter}
            aria-hidden
            className="pb-1 text-[11px] font-medium text-neutral-500"
          >
            {letter}
          </span>
        ))}

        {days.map((key) => {
          // Days of the neighbouring months that share a week with this one
          // are shown too: their week can be the one on the grid.
          const inMonth = compareMonths(monthOf(key), month) === 0;
          const inWindow = key >= windowStartKey && key <= windowEndKey;
          const count = slotCounts?.get(key) ?? 0;
          const known = slotCounts !== null;
          const available = inWindow && known && count > 0;
          const unavailable = !inWindow || (known && count === 0);
          const isVisible = visible.has(key);
          const isToday = key === todayKey;

          return (
            <div key={key} className="flex justify-center">
              <button
                type="button"
                disabled={unavailable}
                aria-pressed={isVisible}
                aria-label={`${formatDayLabel(key)}${
                  available
                    ? `, ${count} open time${count === 1 ? "" : "s"}`
                    : unavailable
                      ? ", no open times"
                      : ""
                }`}
                onClick={() => onSelectDate(key)}
                className={cn(
                  "interactive flex size-9 items-center justify-center rounded-full text-sm tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  available &&
                    !isVisible &&
                    "bg-neutral-50 font-semibold hover:bg-neutral-100",
                  available && !isVisible && (inMonth ? "text-neutral-900" : "text-neutral-600"),
                  available &&
                    isVisible &&
                    "bg-primary-100 font-semibold text-primary-600 hover:bg-primary-200",
                  !available &&
                    !unavailable &&
                    (inMonth ? "text-neutral-800" : "text-neutral-500"),
                  !available && !unavailable && "hover:bg-neutral-50",
                  unavailable &&
                    "cursor-default text-neutral-200 line-through decoration-neutral-200",
                  isToday && "ring-1 ring-neutral-500 ring-inset",
                )}
              >
                {Number(key.slice(8, 10))}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
