import { describe, expect, it } from "vitest";
import type { Slot } from "@/lib/types";
import {
  addDays,
  addMonths,
  availabilityIntervals,
  daysFrom,
  daysUntil,
  minutesOfDay,
  monthGridFetchRange,
  monthGridKeys,
  nextDateWithSlots,
  slotBands,
  startOfWeek,
  timezoneOffsetMinutes,
  visibleHourRange,
  weekdayOf,
  zonedStartOfDay,
} from "./week-math";

function slot(startsAt: string, durationMinutes = 30): Slot {
  return { startsAt, durationMinutes, eligibleMemberCount: 1 };
}

describe("date key arithmetic", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("starts weeks on Sunday", () => {
    expect(weekdayOf("2026-12-27")).toBe(0);
    expect(startOfWeek("2026-12-31")).toBe("2026-12-27");
    expect(startOfWeek("2026-12-27")).toBe("2026-12-27");
    expect(daysFrom("2026-12-27", 7)).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("lists days up to an exclusive end", () => {
    expect(daysUntil("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]);
  });

  it("adds months across years", () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
  });

  it("covers whole weeks around a month", () => {
    // Dec 2026 starts on a Tuesday and ends on a Thursday.
    expect(monthGridKeys({ year: 2026, month: 12 })).toEqual({
      startKey: "2026-11-29",
      endKey: "2027-01-03",
    });
  });
});

describe("timezone math", () => {
  it("reads UTC offsets", () => {
    const instant = new Date("2026-12-28T00:00:00Z");
    expect(timezoneOffsetMinutes(instant, "Asia/Kolkata")).toBe(330);
    expect(timezoneOffsetMinutes(instant, "America/New_York")).toBe(-300);
    expect(timezoneOffsetMinutes(instant, "UTC")).toBe(0);
  });

  it("finds local midnight as a UTC instant", () => {
    expect(zonedStartOfDay("2026-12-28", "Asia/Kolkata").toISOString()).toBe(
      "2026-12-27T18:30:00.000Z",
    );
    expect(zonedStartOfDay("2026-12-28", "America/Los_Angeles").toISOString()).toBe(
      "2026-12-28T08:00:00.000Z",
    );
  });

  it("handles DST start days", () => {
    // US DST starts 2026-03-08 at 2am; midnight is still EST (UTC-5).
    expect(zonedStartOfDay("2026-03-08", "America/New_York").toISOString()).toBe(
      "2026-03-08T05:00:00.000Z",
    );
    expect(zonedStartOfDay("2026-03-09", "America/New_York").toISOString()).toBe(
      "2026-03-09T04:00:00.000Z",
    );
  });

  it("reads wall-clock minutes of the day", () => {
    expect(minutesOfDay("2026-12-28T11:15:00Z", "Asia/Kolkata")).toBe(16 * 60 + 45);
    expect(minutesOfDay("2026-12-28T00:00:00Z", "UTC")).toBe(0);
  });
});

describe("monthGridFetchRange", () => {
  const month = { year: 2026, month: 12 };

  it("clips the month grid to the booking window", () => {
    const range = monthGridFetchRange(
      month,
      "UTC",
      new Date("2026-12-18T06:00:00Z"),
      new Date("2027-01-01T06:00:00Z"),
    );
    expect(range).toEqual({
      from: "2026-12-18T06:00:00.000Z",
      to: "2027-01-01T06:00:00.000Z",
    });
  });

  it("uses local midnights of the grid edges", () => {
    const range = monthGridFetchRange(
      month,
      "Asia/Kolkata",
      new Date("2026-01-01T00:00:00Z"),
      new Date("2028-01-01T00:00:00Z"),
    );
    expect(range).toEqual({
      from: "2026-11-28T18:30:00.000Z",
      to: "2027-01-02T18:30:00.000Z",
    });
  });

  it("returns null outside the window", () => {
    expect(
      monthGridFetchRange(
        { year: 2027, month: 3 },
        "UTC",
        new Date("2026-12-18T00:00:00Z"),
        new Date("2027-01-01T00:00:00Z"),
      ),
    ).toBeNull();
  });
});

describe("grid geometry", () => {
  const daySlots = [
    slot("2026-12-28T09:00:00Z"),
    slot("2026-12-28T09:15:00Z"),
    slot("2026-12-28T09:30:00Z"),
    slot("2026-12-28T14:00:00Z"),
  ];

  it("merges overlapping slots into open intervals", () => {
    expect(availabilityIntervals(daySlots, "UTC")).toEqual([
      { start: 540, end: 600 },
      { start: 840, end: 870 },
    ]);
  });

  it("gives each slot a band up to the next start", () => {
    const bands = slotBands([...daySlots].reverse(), "UTC");
    expect(bands.map(({ start, end, bandEnd }) => [start, end, bandEnd])).toEqual([
      [540, 570, 555],
      [555, 585, 570],
      [570, 600, 600],
      [840, 870, 870],
    ]);
  });

  it("clips a slot that runs past midnight", () => {
    const [band] = slotBands([slot("2026-12-28T23:45:00Z")], "UTC");
    expect(band).toMatchObject({ start: 1425, end: 1440, bandEnd: 1440 });
  });

  it("pads the visible hours around open time", () => {
    expect(visibleHourRange(daySlots, "UTC")).toEqual({ startHour: 8, endHour: 16 });
    expect(
      visibleHourRange(
        [slot("2026-12-28T07:00:00Z"), slot("2026-12-28T19:30:00Z")],
        "UTC",
      ),
    ).toEqual({ startHour: 6, endHour: 21 });
  });

  it("keeps a minimum span and stays inside the day", () => {
    expect(visibleHourRange([slot("2026-12-28T23:00:00Z")], "UTC")).toEqual({
      startHour: 16,
      endHour: 24,
    });
    expect(visibleHourRange([], "UTC")).toEqual({ startHour: 8, endHour: 18 });
  });

  it("finds the next date with slots", () => {
    const byDate = new Map([
      ["2026-12-28", [slot("2026-12-28T09:00:00Z")]],
      ["2027-01-04", [slot("2027-01-04T09:00:00Z")]],
      ["2027-01-02", []],
    ]);
    expect(nextDateWithSlots(byDate, "2027-01-02")).toBe("2027-01-04");
    expect(nextDateWithSlots(byDate, "2027-01-04")).toBeNull();
  });
});
