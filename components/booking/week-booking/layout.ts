/**
 * Card sizes shared by the week booking view and its loading skeleton, so the
 * skeleton never jumps when the view mounts.
 */
export const WEEK_BOOKING_CARD_CLASS = {
  /** Public page: sidebar + grid, filling the viewport under the brand header. */
  guest:
    "flex flex-col overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3 lg:h-[calc(100dvh-7.5rem)] lg:min-h-[38rem] lg:flex-row",
  /** Scheduler page inside the Calendar layout: toolbar + grid. */
  scheduler:
    "flex flex-col overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3 lg:h-[calc(100dvh-14rem)] lg:min-h-[34rem]",
} as const;
