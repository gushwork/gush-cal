import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConfirmBookingBody } from "@/lib/types";
import { SLOT_TAKEN_MESSAGE, submitBooking } from "./submit-booking";

const payload: ConfirmBookingBody = {
  startsAt: "2026-12-28T11:15:00.000Z",
  durationMinutes: 30,
  subject: "Jane Doe and Sales",
  body: "",
  invitees: [],
  guestEmail: "jane@example.com",
  viewerTimezone: "Asia/Kolkata",
};

const meeting = {
  startsAt: payload.startsAt,
  durationMinutes: 30,
  subject: payload.subject,
  meetLink: null,
};

function respond(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("submitBooking", () => {
  it("posts the payload as JSON and returns the booked meeting", async () => {
    respond(201, { meeting, manageLinks: { manageUrl: "https://x/manage/t" } });
    const result = await submitBooking("/api/book/demo/confirm", payload);

    expect(result).toMatchObject({ kind: "booked", meeting });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("/api/book/demo/confirm");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual(payload);
  });

  it("classifies a taken slot", async () => {
    respond(409, { error: "SLOT_UNAVAILABLE" });
    await expect(submitBooking("/c", payload)).resolves.toEqual({
      kind: "slot-taken",
      message: SLOT_TAKEN_MESSAGE,
    });
  });

  it("classifies minimum notice violations with the server message", async () => {
    respond(400, { error: "MIN_NOTICE_VIOLATION", message: "Too soon." });
    await expect(submitBooking("/c", payload)).resolves.toEqual({
      kind: "min-notice",
      message: "Too soon.",
    });
  });

  it("classifies duplicates and failures", async () => {
    respond(200, { error: "DUPLICATE_MEETING" });
    await expect(submitBooking("/c", payload)).resolves.toMatchObject({
      kind: "duplicate",
    });

    respond(502, { error: "Failed to create calendar event" });
    await expect(submitBooking("/c", payload)).resolves.toEqual({
      kind: "failed",
      message: "Failed to create calendar event",
    });
  });

  it("never throws on network errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    await expect(submitBooking("/c", payload)).resolves.toEqual({
      kind: "failed",
      message: "offline",
    });
  });
});
