import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/book/demo",
}));

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { groupSlotsByDate } from "@/components/booking/group-slots-by-date";
import type { Slot } from "@/lib/types";
import {
  ConfirmDetailsForm,
  EMPTY_BOOKING_DETAILS,
  guestMeetingSubject,
  validateBookingDetails,
} from "./confirm-details-form";
import { MiniMonth } from "./mini-month";
import { PublicBookingView } from "./public-booking-view";
import { DurationSwitcher } from "./sidebar-controls";
import { WeekGrid } from "./week-grid";
import { daysFrom } from "./week-math";

function slot(startsAt: string, durationMinutes = 30): Slot {
  return { startsAt, durationMinutes, eligibleMemberCount: 2 };
}

const weekSlots = [
  slot("2026-12-28T11:15:00Z"),
  slot("2026-12-28T11:30:00Z"),
  slot("2026-12-29T04:30:00Z"),
];

describe("validateBookingDetails", () => {
  it("requires a name and a valid email", () => {
    expect(validateBookingDetails(EMPTY_BOOKING_DETAILS)).toEqual({
      name: "Enter your name.",
      email: "Enter your email address.",
    });
    expect(
      validateBookingDetails({ ...EMPTY_BOOKING_DETAILS, name: "Jane", email: "jane@" }),
    ).toEqual({ email: "Enter a valid email address." });
  });

  it("checks every guest email", () => {
    expect(
      validateBookingDetails({
        name: "Jane",
        email: "jane@example.com",
        guests: "sam@example.com, not-an-email",
        note: "",
      }),
    ).toEqual({ guests: '"not-an-email" is not a valid email address.' });
  });

  it("builds the event title from the guest and Calendar names", () => {
    expect(guestMeetingSubject("  Jane Doe ", "Sales Team")).toBe(
      "Jane Doe and Sales Team",
    );
  });
});

describe("WeekGrid", () => {
  const days = daysFrom("2026-12-27", 7);
  const render = (selectedStartsAt: string | null = null) =>
    renderToStaticMarkup(
      <WeekGrid
        days={days}
        slotsByDate={groupSlotsByDate(weekSlots, "Asia/Kolkata")}
        hourRange={{ startHour: 8, endHour: 18 }}
        timezone="Asia/Kolkata"
        todayKey="2026-12-28"
        windowStartKey="2026-12-28"
        windowEndKey="2027-01-10"
        selectedStartsAt={selectedStartsAt}
        onSelectSlot={() => {}}
        wrapSelected={(block) => <div data-anchor>{block}</div>}
        status={<span>status pill</span>}
      />,
    );

  it("renders a column per day with hatched background and open-time blocks", () => {
    const html = render();
    expect(html.match(/role="group"/g)).toHaveLength(7);
    expect(html).toContain("bg-hatch");
    expect(html).toContain("Monday, December 28: 2 open times");
    expect(html).toContain("Sunday, December 27: no open times");
    expect(html).toContain("GMT+5:30");
    expect(html).toContain("status pill");
  });

  it("renders one button per slot with a readable label and one tab stop per day", () => {
    const html = render();
    expect(html.match(/data-slot-start=/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Monday, December 28, 4:45 pm – 5:15 pm"');
    expect(html.match(/tabindex="0"/g)).toHaveLength(2);
  });

  it("wraps the selected time so the popover can anchor to it", () => {
    const html = render("2026-12-28T11:30:00Z");
    expect(html).toContain("data-anchor");
    expect(html).toContain('data-testid="selected-slot"');
    expect(html).toContain('aria-pressed="true"');
  });
});

describe("MiniMonth", () => {
  it("strikes through days without open times and marks visible days", () => {
    const html = renderToStaticMarkup(
      <MiniMonth
        month={{ year: 2026, month: 12 }}
        onMonthChange={() => {}}
        todayKey="2026-12-18"
        windowStartKey="2026-12-18"
        windowEndKey="2027-01-01"
        slotCounts={new Map([["2026-12-28", 4]])}
        visibleDays={daysFrom("2026-12-27", 7)}
        onSelectDate={() => {}}
      />,
    );
    expect(html).toContain("December 2026");
    expect(html).toContain('aria-label="Monday, December 28, 4 open times"');
    expect(html).toContain('aria-label="Tuesday, December 29, no open times"');
    expect(html).toContain("line-through");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Previous month"/);
  });
});

describe("DurationSwitcher", () => {
  it("renders a radio group with the current length checked", () => {
    const html = renderToStaticMarkup(
      <DurationSwitcher durations={[15, 30, 60]} value={30} onChange={() => {}} />,
    );
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Meeting length"');
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain("60 min");
  });
});

describe("ConfirmDetailsForm", () => {
  it("shows the chosen time and the name, email and option controls", () => {
    const html = renderToStaticMarkup(
      <ConfirmDetailsForm
        slot={weekSlots[0]}
        timezone="Asia/Kolkata"
        titleId="title"
        values={EMPTY_BOOKING_DETAILS}
        onChange={() => {}}
        showGuests={false}
        onShowGuests={() => {}}
        showNote={false}
        onShowNote={() => {}}
        errors={{ email: "Enter a valid email address." }}
        submitting={false}
        onSubmit={() => {}}
        onClose={() => {}}
      />,
    );
    expect(html).toContain("Confirm your details");
    expect(html).toContain("Monday, December 28, 2026");
    expect(html).toContain("4:45 pm – 5:15 pm (GMT+5:30)");
    expect(html).toContain("Your full name");
    expect(html).toContain("Your email address");
    expect(html).toContain("Add a guest");
    expect(html).toContain("Add a note");
    expect(html).toContain("Enter a valid email address.");
    expect(html).toContain("Schedule");
  });
});

describe("PublicBookingView", () => {
  it("renders the sidebar, meeting length options and a loading week grid", () => {
    const html = renderToStaticMarkup(
      <PublicBookingView
        calendarName="Sales Team"
        description="Pick a time in the next 14 days."
        durations={[30, 60]}
        bookingWindowDays={14}
        calendarSlug="demo"
        slotsApiPath="/api/book/demo/slots"
        confirmApiPath="/api/book/demo/confirm"
        initialMetadata={{ teams: [], teamSelectionMode: null }}
      />,
    );
    expect(html).toMatch(/<h1[^>]*>Sales Team<\/h1>/);
    expect(html).toContain('aria-label="Meeting length"');
    expect(html).toContain("Time zone");
    expect(html).toContain("Pick a time in the next 14 days.");
    expect(html).toContain('data-testid="mini-month"');
    expect(html).toContain('data-testid="week-grid"');
    expect(html).toContain("Loading open times…");
    expect(html).toContain("Today");
  });

  it("shows a fixed length as text when the Calendar has one duration", () => {
    const html = renderToStaticMarkup(
      <PublicBookingView
        calendarName="Sales Team"
        description=""
        durations={[30]}
        bookingWindowDays={14}
        calendarSlug="demo"
        slotsApiPath="/api/book/demo/slots"
        confirmApiPath="/api/book/demo/confirm"
        initialMetadata={{ teams: [], teamSelectionMode: null }}
      />,
    );
    expect(html).toContain("30 minutes");
    expect(html).not.toContain('role="radiogroup"');
  });

  it("asks for a team first when the Calendar requires one", () => {
    const html = renderToStaticMarkup(
      <PublicBookingView
        calendarName="Sales Team"
        description=""
        durations={[30]}
        bookingWindowDays={14}
        calendarSlug="demo"
        slotsApiPath="/api/book/demo/slots"
        confirmApiPath="/api/book/demo/confirm"
        initialMetadata={{
          teams: [
            { id: "t1", name: "East", slug: "east" },
            { id: "t2", name: "West", slug: "west" },
          ],
          teamSelectionMode: "url_only",
        }}
      />,
    );
    expect(html).toContain("Choose a team");
    expect(html).not.toContain('data-testid="week-grid"');
  });
});

describe("public book page", () => {
  it("renders the week view with a matching server skeleton", () => {
    const source = readFileSync(
      join(process.cwd(), "app/book/[slug]/page.tsx"),
      "utf8",
    );
    expect(source).toContain("<PublicBookingView");
    expect(source).toContain("PublicBookingSkeleton");
    expect(source).toContain("<ClientOnly");
    expect(source).not.toContain("<BookingFlow");
  });
});
