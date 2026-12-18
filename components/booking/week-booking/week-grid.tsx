"use client";

import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import type { DateKey, GroupedSlots } from "@/components/booking/types";
import type { IanaTimezone, Slot } from "@/lib/types";
import { cn } from "@/lib/ui/cn";
import {
  formatDayHeader,
  formatDayLabel,
  formatHourLabel,
  formatOffsetShort,
  formatSlotRange,
  formatSlotTime,
} from "./format";
import {
  availabilityIntervals,
  slotBands,
  type HourRange,
  type SlotBand,
} from "./week-math";

/** Grid scale: one pixel per minute, so an hour row is 60px. */
const PX_PER_MINUTE = 1;
const HOUR_PX = 60 * PX_PER_MINUTE;

export type WeekGridProps = {
  /** Visible days in order: seven for the week view, one on phones. */
  days: DateKey[];
  slotsByDate: GroupedSlots;
  hourRange: HourRange;
  timezone: IanaTimezone;
  todayKey: DateKey;
  /** Booking window in date keys; days outside it get muted headers. */
  windowStartKey: DateKey;
  windowEndKey: DateKey;
  selectedStartsAt: string | null;
  onSelectSlot: (slot: Slot) => void;
  /** Wraps the selected block, e.g. to anchor the confirm popover to it. */
  wrapSelected?: (block: ReactElement) => ReactNode;
  /** Floating status pill shown over the top of the grid. */
  status?: ReactNode;
  /** Extra line for a time, e.g. "3 members free"; also read by screen readers. */
  slotDetail?: (slot: Slot) => string | null;
  className?: string;
};

type Column = {
  day: DateKey;
  bands: SlotBand[];
  intervals: { start: number; end: number }[];
};

function gridTemplate(dayCount: number): CSSProperties {
  return {
    gridTemplateColumns: `3.75rem repeat(${dayCount}, minmax(0, 1fr))`,
  };
}

/** Top/height for a meeting block, with tighter text on short (15 min) blocks. */
function blockStyle(
  startMinute: number,
  endMinute: number,
  toY: (minute: number) => number,
): { style: CSSProperties; compact: boolean; tall: boolean } {
  const height = Math.max((endMinute - startMinute) * PX_PER_MINUTE - 2, 12);
  return {
    style: { top: toY(startMinute) + 1, height },
    compact: height < 26,
    tall: height >= 40,
  };
}

function BlockLabel({
  time,
  detail,
}: {
  time: string;
  detail: string | null;
}) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="truncate">{time}</span>
      {detail ? <span className="truncate font-medium opacity-80">{detail}</span> : null}
    </span>
  );
}

function nearestBandIndex(bands: SlotBand[], minute: number): number {
  let best = 0;
  bands.forEach((band, index) => {
    if (Math.abs(band.start - minute) < Math.abs(bands[best].start - minute)) {
      best = index;
    }
  });
  return best;
}

export function WeekGrid({
  days,
  slotsByDate,
  hourRange,
  timezone,
  todayKey,
  windowStartKey,
  windowEndKey,
  selectedStartsAt,
  onSelectSlot,
  wrapSelected,
  status,
  slotDetail,
  className,
}: WeekGridProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [activeByDay, setActiveByDay] = useState<Record<DateKey, string>>({});

  const rangeStart = hourRange.startHour * 60;
  const rangeEnd = hourRange.endHour * 60;
  const bodyHeight = (rangeEnd - rangeStart) * PX_PER_MINUTE;
  const toY = (minute: number) => (minute - rangeStart) * PX_PER_MINUTE;

  const columns = useMemo<Column[]>(
    () =>
      days.map((day) => {
        const slots = slotsByDate.get(day) ?? [];
        return {
          day,
          bands: slotBands(slots, timezone).filter(
            (band) => band.end > rangeStart && band.start < rangeEnd,
          ),
          intervals: availabilityIntervals(slots, timezone),
        };
      }),
    [days, slotsByDate, timezone, rangeStart, rangeEnd],
  );

  const hours = useMemo(
    () =>
      Array.from(
        { length: hourRange.endHour - hourRange.startHour },
        (_, index) => hourRange.startHour + index,
      ),
    [hourRange.startHour, hourRange.endHour],
  );

  function focusBand(col: number, idx: number): boolean {
    const target = bodyRef.current?.querySelector<HTMLButtonElement>(
      `[data-col="${col}"][data-idx="${idx}"]`,
    );
    target?.focus();
    return Boolean(target);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.dataset.col == null || target.dataset.idx == null) {
      return;
    }
    const col = Number(target.dataset.col);
    const idx = Number(target.dataset.idx);
    const bands = columns[col]?.bands ?? [];

    let moved = false;
    switch (event.key) {
      case "ArrowDown":
        moved = focusBand(col, Math.min(idx + 1, bands.length - 1));
        break;
      case "ArrowUp":
        moved = focusBand(col, Math.max(idx - 1, 0));
        break;
      case "Home":
        moved = focusBand(col, 0);
        break;
      case "End":
        moved = focusBand(col, bands.length - 1);
        break;
      case "ArrowLeft":
      case "ArrowRight": {
        const step = event.key === "ArrowRight" ? 1 : -1;
        const minute = bands[idx]?.start ?? 0;
        for (
          let next = col + step;
          next >= 0 && next < columns.length;
          next += step
        ) {
          const nextBands = columns[next].bands;
          if (nextBands.length > 0) {
            moved = focusBand(next, nearestBandIndex(nextBands, minute));
            break;
          }
        }
        break;
      }
      default:
        return;
    }
    if (moved || event.key.startsWith("Arrow")) {
      event.preventDefault();
    }
  }

  return (
    <div className={cn("relative flex min-h-0 flex-1 flex-col", className)}>
      {status ? (
        <div className="pointer-events-none absolute inset-x-0 top-[4.75rem] z-40 flex justify-center px-3">
          <div className="pointer-events-auto">{status}</div>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="week-grid">
        <div
          className="sticky top-0 z-30 grid border-b border-neutral-100 bg-white"
          style={gridTemplate(days.length)}
        >
          <div className="flex items-end justify-center px-1 pb-2.5 text-[10px] font-medium whitespace-nowrap text-neutral-500">
            {formatOffsetShort(timezone)}
          </div>
          {days.map((day) => {
            const { weekday, day: dayOfMonth } = formatDayHeader(day);
            const isToday = day === todayKey;
            const outsideWindow = day < windowStartKey || day > windowEndKey;
            return (
              <div
                key={day}
                className="flex flex-col items-center gap-1 py-2.5"
              >
                <span
                  className={cn(
                    "text-[11px] font-semibold tracking-wider uppercase",
                    isToday ? "text-primary" : "text-neutral-500",
                  )}
                >
                  {weekday}
                </span>
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full font-grotesk text-lg leading-none font-semibold",
                    isToday && "bg-primary text-white",
                    !isToday && outsideWindow && "text-neutral-500",
                    !isToday && !outsideWindow && "text-neutral-900",
                  )}
                >
                  {dayOfMonth}
                </span>
              </div>
            );
          })}
        </div>

        <div
          ref={bodyRef}
          className="grid"
          style={gridTemplate(days.length)}
          onKeyDown={handleKeyDown}
          onMouseLeave={() => setHovered(null)}
        >
          <div aria-hidden className="relative" style={{ height: bodyHeight }}>
            {hours.map((hour, index) => (
              <span
                key={hour}
                className="absolute right-2 text-[11px] leading-none text-neutral-500"
                style={{ top: index * HOUR_PX + 5 }}
              >
                {formatHourLabel(hour)}
              </span>
            ))}
          </div>

          {columns.map(({ day, bands, intervals }, col) => {
            const selectedBand = bands.find(
              (band) => band.slot.startsAt === selectedStartsAt,
            );
            const hoveredBand = bands.find(
              (band) => band.slot.startsAt === hovered,
            );
            const tabStop =
              selectedBand?.slot.startsAt ??
              (bands.some((band) => band.slot.startsAt === activeByDay[day])
                ? activeByDay[day]
                : bands[0]?.slot.startsAt);
            const dayLabel = formatDayLabel(day);

            const selectedGeometry = selectedBand
              ? blockStyle(selectedBand.start, selectedBand.end, toY)
              : null;
            const hoveredGeometry =
              hoveredBand && hoveredBand !== selectedBand
                ? blockStyle(hoveredBand.start, hoveredBand.end, toY)
                : null;

            const selectedBlock =
              selectedBand && selectedGeometry ? (
                <div
                  data-testid="selected-slot"
                  className={cn(
                    "pointer-events-none absolute inset-x-1 z-20 flex overflow-hidden rounded-md bg-primary px-2 text-[11px] leading-none font-semibold whitespace-nowrap text-white shadow-s3",
                    selectedGeometry.compact ? "items-center" : "items-start py-1.5",
                  )}
                  style={selectedGeometry.style}
                >
                  <BlockLabel
                    time={formatSlotTime(selectedBand.slot.startsAt, timezone)}
                    detail={
                      selectedGeometry.tall ? (slotDetail?.(selectedBand.slot) ?? null) : null
                    }
                  />
                </div>
              ) : null;

            return (
              <div
                key={day}
                role="group"
                aria-label={`${dayLabel}: ${
                  bands.length === 0
                    ? "no open times"
                    : `${bands.length} open time${bands.length === 1 ? "" : "s"}`
                }`}
                className="bg-hatch relative border-l border-neutral-100"
                style={{ height: bodyHeight }}
              >
                {intervals.map((interval) => (
                  <div
                    key={interval.start}
                    aria-hidden
                    className="absolute inset-x-0 bg-white"
                    style={{
                      top: toY(interval.start),
                      height: (interval.end - interval.start) * PX_PER_MINUTE,
                    }}
                  />
                ))}

                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      "linear-gradient(to bottom, var(--colors-neutral-100) 1px, transparent 1px)",
                    backgroundSize: `100% ${HOUR_PX}px`,
                  }}
                />

                {bands.map((band, idx) => {
                  const { startsAt } = band.slot;
                  const isSelected = startsAt === selectedStartsAt;
                  const detail = slotDetail?.(band.slot);
                  return (
                    <button
                      key={startsAt}
                      type="button"
                      data-slot-start={startsAt}
                      data-col={col}
                      data-idx={idx}
                      tabIndex={startsAt === tabStop ? 0 : -1}
                      aria-pressed={isSelected}
                      aria-label={`${dayLabel}, ${formatSlotRange(
                        startsAt,
                        band.slot.durationMinutes,
                        timezone,
                      )}${detail ? `, ${detail}` : ""}`}
                      className="absolute inset-x-0 z-10 cursor-pointer outline-none"
                      style={{
                        top: toY(band.start),
                        height: (band.bandEnd - band.start) * PX_PER_MINUTE,
                      }}
                      onMouseEnter={() => setHovered(startsAt)}
                      onFocus={() => {
                        setHovered(startsAt);
                        setActiveByDay((prev) =>
                          prev[day] === startsAt ? prev : { ...prev, [day]: startsAt },
                        );
                      }}
                      onBlur={() =>
                        setHovered((current) =>
                          current === startsAt ? null : current,
                        )
                      }
                      onClick={() => onSelectSlot(band.slot)}
                    />
                  );
                })}

                {hoveredBand && hoveredGeometry ? (
                  <div
                    aria-hidden
                    data-testid="slot-preview"
                    className={cn(
                      "pointer-events-none absolute inset-x-1 z-20 flex overflow-hidden rounded-md border border-primary-200 bg-primary-25 px-2 text-[11px] leading-none font-semibold whitespace-nowrap text-primary-600 shadow-sm",
                      hoveredGeometry.compact ? "items-center" : "items-start py-1.5",
                    )}
                    style={hoveredGeometry.style}
                  >
                    <BlockLabel
                      time={formatSlotTime(hoveredBand.slot.startsAt, timezone)}
                      detail={
                        hoveredGeometry.tall ? (slotDetail?.(hoveredBand.slot) ?? null) : null
                      }
                    />
                  </div>
                ) : null}

                {selectedBlock
                  ? wrapSelected
                    ? wrapSelected(selectedBlock)
                    : selectedBlock
                  : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
