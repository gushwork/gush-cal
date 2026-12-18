import { describe, expect, it } from "vitest";
import {
  formatDurationLong,
  formatHourLabel,
  formatOffsetShort,
  formatRangeLabel,
  formatSlotRange,
  formatSlotTime,
  formatTimezoneOption,
} from "./format";

// Node's default locale in tests is en-US; these pin the visible formats.
describe("public booking formats", () => {
  it("formats times in lowercase with the viewer timezone", () => {
    expect(formatSlotTime("2026-12-28T11:15:00Z", "Asia/Kolkata")).toBe("4:45 pm");
    expect(formatSlotRange("2026-12-28T11:15:00Z", 30, "Asia/Kolkata")).toBe(
      "4:45 pm – 5:15 pm",
    );
  });

  it("formats compact hour labels", () => {
    expect(formatHourLabel(7)).toBe("7am");
    expect(formatHourLabel(12)).toBe("12pm");
  });

  it("labels the visible range", () => {
    expect(formatRangeLabel(["2026-12-06", "2026-12-12"])).toBe("December 2026");
    expect(formatRangeLabel(["2026-11-29", "2026-12-05"])).toBe("Nov – Dec 2026");
    expect(formatRangeLabel(["2026-12-27", "2027-01-02"])).toBe(
      "Dec 2026 – Jan 2027",
    );
  });

  it("labels timezones with their offset", () => {
    const at = new Date("2026-12-28T00:00:00Z");
    expect(formatTimezoneOption("Asia/Kolkata", at)).toBe("(GMT+05:30) Asia/Kolkata");
    expect(formatTimezoneOption("America/New_York", at)).toBe(
      "(GMT-05:00) America/New York",
    );
    expect(formatTimezoneOption("UTC", at)).toBe("(GMT+00:00) UTC");
    expect(formatOffsetShort("Asia/Kolkata", at)).toBe("GMT+5:30");
  });

  it("spells out durations", () => {
    expect(formatDurationLong(30)).toBe("30 minutes");
    expect(formatDurationLong(60)).toBe("1 hour");
  });
});
