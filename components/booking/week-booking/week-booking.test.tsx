import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/book/demo",
}));

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { BookingSuccessPanel } from "@/components/booking/booking-success";
import { groupSlotsByDate } from "@/components/booking/group-slots-by-date";
import type { Slot } from "@/lib/types";
import {
  ConfirmDetailsForm,
  EMPTY_BOOKING_DETAILS,
  guestMeetingSubject,
  validateBookingDetails,
} from "./confirm-details-form";
import { MiniMonth } from "./mini-month";
import {
  SchedulerDetailsForm,
  defaultSchedulerDetails,
  validateSchedulerDetails,
} from "./scheduler-details-form";
import { WeekBookingView } from "./week-booking-view";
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

  it("adds the slot detail to labels when given", () => {
    const html = renderToStaticMarkup(
      <WeekGrid
        days={days}
        slotsByDate={groupSlotsByDate(weekSlots, "Asia/Kolkata")}
        hourRange={{ startHour: 8, endHour: 18 }}
        timezone="Asia/Kolkata"
        todayKey="2026-12-28"
        windowStartKey="2026-12-28"
        windowEndKey="2027-01-10"
        selectedStartsAt={null}
        onSelectSlot={() => {}}
        slotDetail={(slot) => `${slot.eligibleMemberCount} members free`}
      />,
    );
    expect(html).toContain(
      'aria-label="Monday, December 28, 4:45 pm – 5:15 pm, 2 members free"',
    );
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

  it("shows open days of the neighbouring month in the shared week", () => {
    // January 2027 starts on a Friday; Dec 27–31 share its first week.
    const html = renderToStaticMarkup(
      <MiniMonth
        month={{ year: 2027, month: 1 }}
        onMonthChange={() => {}}
        todayKey="2026-12-18"
        windowStartKey="2026-12-18"
        windowEndKey="2027-01-17"
        slotCounts={
          new Map([
            ["2026-12-28", 6],
            ["2027-01-04", 3],
          ])
        }
        visibleDays={daysFrom("2026-12-27", 7)}
        onSelectDate={() => {}}
      />,
    );
    expect(html).toContain("January 2027");
    expect(html).toMatch(
      /<button[^>]*aria-pressed="true"[^>]*aria-label="Monday, December 28, 6 open times"/,
    );
    expect(html).toContain('aria-label="Sunday, December 27, no open times"');
    expect(html).not.toContain("<span aria-hidden=\"true\"></span>");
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
    expect(html).toContain("grid-flow-col");
    expect(html).not.toContain("flex-wrap");
  });

  it("uses compact one-row labels when there are many lengths", () => {
    const html = renderToStaticMarkup(
      <DurationSwitcher
        durations={[15, 30, 45, 60, 90]}
        value={15}
        onChange={() => {}}
      />,
    );
    expect(html.match(/role="radio"/g)).toHaveLength(5);
    expect(html).toContain('90<span aria-hidden="true">m</span><span class="sr-only"> min</span>');
    expect(html).not.toContain("90 min<");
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

describe("WeekBookingView (guest)", () => {
  it("renders the sidebar, meeting length options and a loading week grid", () => {
    const html = renderToStaticMarkup(
      <WeekBookingView
        variant="guest"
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
      <WeekBookingView
        variant="guest"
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
      <WeekBookingView
        variant="guest"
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

describe("WeekBookingView (scheduler)", () => {
  const render = (durations: number[]) =>
    renderToStaticMarkup(
      <WeekBookingView
        variant="scheduler"
        calendarName="Sales Team"
        durations={durations}
        bookingWindowDays={14}
        slotsApiPath="/api/calendars/c1/slots"
        confirmApiPath="/api/calendars/c1/book"
        meetingsHref="/calendars/c1/meetings"
      />,
    );

  it("puts length and timezone in the toolbar and the month behind the date label", () => {
    const html = render([30, 60]);
    expect(html).not.toContain("<h1");
    expect(html).not.toContain('data-testid="mini-month"');
    expect(html).toContain('aria-label="Meeting length"');
    expect(html).toContain("Time zone");
    expect(html).toMatch(/aria-label="[^"]+\. Choose a date"/);
    expect(html).toContain('data-testid="week-grid"');
  });

  it("shows a fixed length as text", () => {
    expect(render([45])).toContain("45 minutes");
  });
});

describe("Scheduler details", () => {
  it("defaults the subject and validates invitees and subject", () => {
    const defaults = defaultSchedulerDetails("Sales Team");
    expect(defaults.subject).toBe("Meeting with Sales Team");
    expect(validateSchedulerDetails(defaults)).toEqual({});
    expect(
      validateSchedulerDetails({ invitees: "ok@x.com\nnope", subject: " ", body: "" }),
    ).toEqual({
      invitees: '"nope" is not a valid email address.',
      subject: "Enter a subject.",
    });
  });

  it("renders the time, free members and the invitee fields", () => {
    const html = renderToStaticMarkup(
      <SchedulerDetailsForm
        slot={weekSlots[0]}
        timezone="Asia/Kolkata"
        titleId="title"
        values={defaultSchedulerDetails("Sales Team")}
        onChange={() => {}}
        errors={{ invitees: '"nope" is not a valid email address.' }}
        submitting={false}
        onSubmit={() => {}}
        onClose={() => {}}
      />,
    );
    expect(html).toContain("Book this time");
    expect(html).toContain("4:45 pm – 5:15 pm (GMT+5:30)");
    expect(html).toContain("2 members free");
    expect(html).toContain("Invitees");
    expect(html).toContain('value="Meeting with Sales Team"');
    expect(html).toContain("is not a valid email address.");
    expect(html).toContain("Book meeting");
  });

  it("offers Book another and View meetings after booking", () => {
    const html = renderToStaticMarkup(
      <BookingSuccessPanel
        meeting={{
          startsAt: weekSlots[0].startsAt,
          durationMinutes: 30,
          subject: "Meeting with Sales Team",
          meetLink: null,
        }}
        viewerTimezone="UTC"
        meetingsHref="/calendars/c1/meetings"
        onBookAnother={() => {}}
      />,
    );
    expect(html).toMatch(/<button[^>]*>Book another meeting<\/button>/);
    expect(html).toContain('href="/calendars/c1/meetings"');
  });
});

describe("public book page", () => {
  it("renders the week view with a matching server skeleton", () => {
    const source = readFileSync(
      join(process.cwd(), "app/book/[slug]/page.tsx"),
      "utf8",
    );
    expect(source).toContain("<WeekBookingView");
    expect(source).toContain("WeekBookingSkeleton");
    expect(source).toContain("<ClientOnly");
  });
});
