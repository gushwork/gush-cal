import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BookingSuccessPanel } from "./booking-success";
import { parseInviteeLines } from "./invitee-form";
import { TimezoneSelector } from "./timezone-selector";
import type { PublicMeeting } from "@/lib/types";

const sampleMeeting: PublicMeeting = {
  startsAt: "2026-06-08T14:00:00.000Z",
  durationMinutes: 30,
  subject: "Intro call",
  meetLink: "https://meet.google.com/abc-defg-hij",
};

describe("BookingSuccessPanel", () => {
  it("renders signature success panel with Meet and Google Calendar links", () => {
    const html = renderToStaticMarkup(
      <BookingSuccessPanel
        meeting={sampleMeeting}
        viewerTimezone="UTC"
        calendarName="Sales Team"
      />,
    );

    expect(html).toContain("Meeting booked");
    expect(html).toContain("Intro call");
    expect(html).toContain("bg-primary-soft");
    expect(html).toContain("animate-pop-in");
    expect(html).toContain("animate-fade-up");
    expect(html).toContain("https://meet.google.com/abc-defg-hij");
    expect(html).toContain("Join Google Meet");
    expect(html).toContain("Add to Google Calendar");
    expect(html).toContain("calendar.google.com");
    expect(html).toContain("with Sales Team");
  });
});

describe("TimezoneSelector", () => {
  it("renders compact timezone pill with globe control", () => {
    const html = renderToStaticMarkup(
      <TimezoneSelector value="UTC" onChange={() => {}} />,
    );

    expect(html).toContain("rounded-[var(--radius-control)]");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("UTC");
  });
});

describe("parseInviteeLines", () => {
  it("splits invitees on newlines and commas", () => {
    expect(parseInviteeLines("a@x.com\nb@x.com, c@x.com")).toEqual([
      "a@x.com",
      "b@x.com",
      "c@x.com",
    ]);
  });
});

