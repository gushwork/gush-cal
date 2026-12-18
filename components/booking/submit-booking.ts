import type { ManageLinks } from "@/lib/meeting-tokens/links";
import type { ConfirmBookingBody, PublicMeeting } from "@/lib/types";

export type SubmitBookingResult =
  | {
      kind: "booked";
      meeting: PublicMeeting;
      duplicateWarning?: { manageUrl: string };
      redirectUrl?: string;
      manageLinks?: ManageLinks;
    }
  /** The guest already has a Meeting on this Calendar. */
  | { kind: "duplicate"; message: string }
  /** Someone else took the slot; reload slots and pick again. */
  | { kind: "slot-taken"; message: string }
  /** The slot is inside the Calendar's minimum notice; reload and pick again. */
  | { kind: "min-notice"; message: string }
  | { kind: "failed"; message: string };

export const SLOT_TAKEN_MESSAGE =
  "That time was just taken. Please pick another slot.";
const MIN_NOTICE_FALLBACK =
  "This time is too soon. Pick a slot further in the future.";

type ConfirmResponse = {
  meeting?: PublicMeeting;
  error?: string;
  message?: string;
  manageUrl?: string;
  duplicateWarning?: { existingMeetingId: string; manageUrl: string };
  redirectUrl?: string;
  manageLinks?: ManageLinks;
};

/** POST a booking to a confirm API and classify the response. Never throws. */
export async function submitBooking(
  confirmApiPath: string,
  payload: ConfirmBookingBody,
): Promise<SubmitBookingResult> {
  try {
    const res = await fetch(confirmApiPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as ConfirmResponse;

    if (data.error === "DUPLICATE_MEETING") {
      return {
        kind: "duplicate",
        message: data.manageUrl
          ? "You already have a meeting. Use the manage link in your email or pick another time."
          : "You already have a meeting scheduled with this email.",
      };
    }
    if (res.status === 409) {
      return { kind: "slot-taken", message: SLOT_TAKEN_MESSAGE };
    }
    if (data.error === "MIN_NOTICE_VIOLATION") {
      return { kind: "min-notice", message: data.message ?? MIN_NOTICE_FALLBACK };
    }
    if (!res.ok || !data.meeting) {
      return { kind: "failed", message: data.error ?? "Booking failed" };
    }
    return {
      kind: "booked",
      meeting: data.meeting,
      duplicateWarning: data.duplicateWarning,
      redirectUrl: data.redirectUrl,
      manageLinks: data.manageLinks,
    };
  } catch (err) {
    return {
      kind: "failed",
      message: err instanceof Error ? err.message : "Booking failed",
    };
  }
}
