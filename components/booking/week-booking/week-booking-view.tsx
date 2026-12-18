"use client";

import { CalendarX2, Loader2, MousePointerClick } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { BookingSuccessPanel } from "@/components/booking/booking-success";
import { DuplicatePrompt } from "@/components/booking/duplicate-prompt";
import {
  countSlotsByDate,
  groupSlotsByDate,
  toDateKey,
} from "@/components/booking/group-slots-by-date";
import { parseInviteeLines } from "@/components/booking/invitee-form";
import {
  findSlotForDeepLink,
  parseBookingDeepLink,
  type BookingDeepLink,
} from "@/components/booking/parse-booking-deep-link";
import { submitBooking } from "@/components/booking/submit-booking";
import { TeamPicker } from "@/components/booking/team-picker";
import { defaultViewerTimezone } from "@/components/booking/timezone-selector";
import type { DateKey } from "@/components/booking/types";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import type { ManageLinks } from "@/lib/meeting-tokens/links";
import type { ConfirmBookingBody, PublicMeeting, Slot } from "@/lib/types";
import { useMediaQuery } from "@/lib/ui/use-media-query";
import { BookingSidebar, MeetingLength, ViewerTimezone } from "./booking-sidebar";
import { BookingToolbar } from "./booking-toolbar";
import {
  BOOKING_NAME_INPUT_ID,
  ConfirmDetailsForm,
  EMPTY_BOOKING_DETAILS,
  guestMeetingSubject,
  validateBookingDetails,
  type BookingDetails,
  type BookingDetailsErrors,
} from "./confirm-details-form";
import { formatRangeLabel, formatShortDate } from "./format";
import { WEEK_BOOKING_CARD_CLASS } from "./layout";
import { MiniMonth } from "./mini-month";
import {
  defaultSchedulerDetails,
  membersFreeLabel,
  SCHEDULER_INVITEES_INPUT_ID,
  SchedulerDetailsForm,
  validateSchedulerDetails,
  type SchedulerDetails,
  type SchedulerDetailsErrors,
} from "./scheduler-details-form";
import { useBookingTarget, type BookingTargetMetadata } from "./use-booking-target";
import { useMonthGridSlots } from "./use-month-grid-slots";
import { WeekGrid } from "./week-grid";
import {
  addDays,
  compareMonths,
  daysFrom,
  monthOf,
  nextDateWithSlots,
  startOfWeek,
  visibleHourRange,
  type YearMonth,
} from "./week-math";

/** Below this width the grid shows one day at a time. */
const PHONE_QUERY = "(max-width: 767px)";

/**
 * `guest`: public page with a sidebar (Calendar, length, timezone, month) and
 * a name/email form. `scheduler`: admin page inside the Calendar layout, with
 * the controls in the toolbar and an invitees/subject/message form.
 */
export type WeekBookingVariant = "guest" | "scheduler";

export type WeekBookingViewProps = {
  variant: WeekBookingVariant;
  calendarName: string;
  durations: number[];
  bookingWindowDays: number;
  slotsApiPath: string;
  confirmApiPath: string;
  /** Guest: line under the length and timezone, e.g. the booking window. */
  description?: string;
  /** Guest: resolves team and member links. */
  calendarSlug?: string;
  /** Guest: server-loaded Teams and team selection mode. */
  initialMetadata?: BookingTargetMetadata;
  /** Scheduler: "View meetings" link after booking. */
  meetingsHref?: string;
};

type DetailsErrors = BookingDetailsErrors & SchedulerDetailsErrors;

function initialAnchorKey(deepLink: BookingDeepLink | null): DateKey {
  return deepLink?.date ?? toDateKey(new Date(), defaultViewerTimezone());
}

function StatusPill({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-full border border-neutral-100 bg-white py-1.5 pr-4 pl-1.5 text-sm font-medium text-neutral-900 shadow-s4"
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
        {icon}
      </span>
      <span className="flex flex-wrap items-center gap-x-2">{children}</span>
    </div>
  );
}

function slotsMembersFree(slot: Slot): string {
  return membersFreeLabel(slot.eligibleMemberCount);
}

/**
 * Week-view booking: open times on a week grid and a details popover on the
 * chosen time. Slots come from the slots API, so the slot engine (guest or
 * admin policy) still decides what is bookable.
 */
export function WeekBookingView({
  variant,
  calendarName,
  durations,
  bookingWindowDays,
  slotsApiPath,
  confirmApiPath,
  description,
  calendarSlug,
  initialMetadata,
  meetingsHref,
}: WeekBookingViewProps) {
  const isGuest = variant === "guest";
  const searchParams = useSearchParams();
  const deepLink = useMemo(
    () => parseBookingDeepLink(searchParams, durations),
    [searchParams, durations],
  );
  const target = useBookingTarget(
    isGuest ? (calendarSlug ?? null) : null,
    isGuest ? (initialMetadata ?? null) : null,
  );
  const isPhone = useMediaQuery(PHONE_QUERY);
  const popoverTitleId = useId();
  const mainRef = useRef<HTMLElement>(null);
  const lastSelectedRef = useRef<string | null>(null);

  // Booking window: fixed for the life of the page.
  const [{ windowStart, windowEnd }] = useState(() => {
    const start = new Date();
    const end = new Date(start);
    end.setDate(end.getDate() + bookingWindowDays);
    return { windowStart: start, windowEnd: end };
  });

  const [timezone, setTimezone] = useState(defaultViewerTimezone);
  const [durationMinutes, setDurationMinutes] = useState(
    () => deepLink?.durationMinutes ?? durations[0],
  );
  const [anchorKey, setAnchorKey] = useState(() => initialAnchorKey(deepLink));
  const [miniMonth, setMiniMonth] = useState<YearMonth>(() =>
    monthOf(initialAnchorKey(deepLink)),
  );
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [selectedStartsAt, setSelectedStartsAt] = useState<string | null>(null);
  const [guestDetails, setGuestDetails] = useState<BookingDetails>(EMPTY_BOOKING_DETAILS);
  const [showGuests, setShowGuests] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [schedulerDetails, setSchedulerDetails] = useState<SchedulerDetails>(() =>
    defaultSchedulerDetails(calendarName),
  );
  const [detailsErrors, setDetailsErrors] = useState<DetailsErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    meeting: PublicMeeting;
    manageLinks?: ManageLinks;
  } | null>(null);
  const [duplicateManageUrl, setDuplicateManageUrl] = useState<string | null>(null);

  const todayKey = toDateKey(windowStart, timezone);
  const windowStartKey = todayKey;
  const windowEndKey = toDateKey(windowEnd, timezone);

  // --- Visible days and slot data ---
  const visibleDays = useMemo(
    () => (isPhone ? [anchorKey] : daysFrom(startOfWeek(anchorKey), 7)),
    [isPhone, anchorKey],
  );
  const firstVisible = visibleDays[0];
  const lastVisible = visibleDays[visibleDays.length - 1];
  const gridMonth = useMemo(() => monthOf(firstVisible), [firstVisible]);
  const months = useMemo(
    () =>
      compareMonths(gridMonth, miniMonth) === 0 ? [gridMonth] : [gridMonth, miniMonth],
    [gridMonth, miniMonth],
  );

  const { slotsFor, error: loadError, invalidate } = useMonthGridSlots({
    slotsApiPath,
    months,
    durationMinutes,
    timezone,
    windowStart,
    windowEnd,
    teamId: target.teamId,
    memberId: target.memberId,
    enabled: target.memberResolved && !target.needsTeamPicker,
  });

  const gridSlots = slotsFor(gridMonth);
  const slotsByDate = useMemo(
    () => groupSlotsByDate(gridSlots ?? [], timezone),
    [gridSlots, timezone],
  );
  const miniSlots = slotsFor(miniMonth);
  const miniCounts = useMemo(
    () => (miniSlots ? countSlotsByDate(groupSlotsByDate(miniSlots, timezone)) : null),
    [miniSlots, timezone],
  );
  const hourRange = useMemo(
    () => visibleHourRange(gridSlots ?? [], timezone),
    [gridSlots, timezone],
  );
  const visibleSlotCount = visibleDays.reduce(
    (count, day) => count + (slotsByDate.get(day)?.length ?? 0),
    0,
  );
  const selectedSlot =
    selectedStartsAt && gridSlots
      ? (gridSlots.find((slot) => slot.startsAt === selectedStartsAt) ?? null)
      : null;

  // First load: skip ahead to the first day with open times.
  const [autoAdvanced, setAutoAdvanced] = useState(Boolean(deepLink));
  if (!autoAdvanced && gridSlots !== null) {
    setAutoAdvanced(true);
    if (visibleSlotCount === 0) {
      const next = nextDateWithSlots(slotsByDate, lastVisible);
      if (next) {
        setAnchorKey(next);
        setMiniMonth(monthOf(next));
      }
    }
  }

  // Deep link (?date=&time=[&duration=], e.g. from the availability grid):
  // preselect that time once its month has loaded.
  const [deepLinkPending, setDeepLinkPending] = useState(Boolean(deepLink));
  if (deepLinkPending && deepLink && gridSlots !== null) {
    setDeepLinkPending(false);
    if (deepLink.date < windowStartKey || deepLink.date > windowEndKey) {
      setError("That date is outside the booking window.");
    } else {
      const match = findSlotForDeepLink(gridSlots, deepLink, timezone);
      if (match) {
        setSelectedStartsAt(match.startsAt);
      } else {
        setError("That time is no longer available. Choose another slot.");
      }
    }
  }

  // --- Navigation ---
  const stepDays = isPhone ? 1 : 7;
  const canGoForward = lastVisible < windowEndKey;
  const unit = isPhone ? "day" : "week";

  function goTo(key: DateKey) {
    setAnchorKey(key);
    setMiniMonth(monthOf(key));
    setSelectedStartsAt(null);
  }

  function selectDate(key: DateKey) {
    goTo(key);
    setMonthPickerOpen(false);
    if (isPhone && isGuest) {
      mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function changeDuration(minutes: number) {
    setDurationMinutes(minutes);
    setSelectedStartsAt(null);
  }

  function changeTimezone(next: string) {
    setTimezone(next);
    setSelectedStartsAt(null);
  }

  function closeDetails() {
    if (!submitting) {
      setSelectedStartsAt(null);
    }
  }

  function bookAnother() {
    setConfirmed(null);
    setSelectedStartsAt(null);
    setSchedulerDetails(defaultSchedulerDetails(calendarName));
    setDetailsErrors({});
    invalidate();
  }

  // --- Booking ---
  function buildPayload(slot: Slot): ConfirmBookingBody | null {
    const errors = isGuest
      ? validateBookingDetails(guestDetails)
      : validateSchedulerDetails(schedulerDetails);
    setDetailsErrors(errors);
    if (Object.keys(errors).length > 0) {
      return null;
    }
    const base = {
      startsAt: slot.startsAt,
      durationMinutes,
      viewerTimezone: timezone,
      ...(target.teamId ? { teamId: target.teamId } : {}),
      ...(target.memberId ? { memberId: target.memberId } : {}),
    };
    if (isGuest) {
      return {
        ...base,
        subject: guestMeetingSubject(guestDetails.name, calendarName),
        body: guestDetails.note.trim(),
        invitees: parseInviteeLines(guestDetails.guests),
        guestEmail: guestDetails.email.trim(),
      };
    }
    return {
      ...base,
      subject: schedulerDetails.subject.trim(),
      body: schedulerDetails.body.trim(),
      invitees: parseInviteeLines(schedulerDetails.invitees),
    };
  }

  async function schedule(forceDuplicate = false) {
    if (!selectedSlot) {
      return;
    }
    const payload = buildPayload(selectedSlot);
    if (!payload) {
      return;
    }

    setSubmitting(true);
    setError(null);
    const result = await submitBooking(
      confirmApiPath,
      forceDuplicate ? { ...payload, forceDuplicate: true } : payload,
    );
    setSubmitting(false);

    switch (result.kind) {
      case "booked":
        if (result.duplicateWarning) {
          setDuplicateManageUrl(result.duplicateWarning.manageUrl);
          return;
        }
        if (result.redirectUrl) {
          window.location.href = result.redirectUrl;
          return;
        }
        setSelectedStartsAt(null);
        setDuplicateManageUrl(null);
        setConfirmed({ meeting: result.meeting, manageLinks: result.manageLinks });
        return;
      case "duplicate":
      case "failed":
        setDetailsErrors({ form: result.message });
        return;
      case "slot-taken":
      case "min-notice":
        setSelectedStartsAt(null);
        invalidate();
        toast(result.message, { variant: "error" });
        setError(result.message);
        return;
    }
  }

  // --- Main pane ---
  const miniMonthPicker = (
    <MiniMonth
      month={miniMonth}
      onMonthChange={setMiniMonth}
      todayKey={todayKey}
      windowStartKey={windowStartKey}
      windowEndKey={windowEndKey}
      slotCounts={miniCounts}
      visibleDays={visibleDays}
      onSelectDate={selectDate}
    />
  );
  const meetingLength = {
    durations,
    value: confirmed?.meeting.durationMinutes ?? durationMinutes,
    onChange: changeDuration,
    readOnly: Boolean(confirmed),
  };
  const timezoneControl = {
    value: timezone,
    onChange: changeTimezone,
    readOnly: Boolean(confirmed),
  };

  const bannerError = error ?? loadError;
  let status: ReactNode = null;
  if (gridSlots === null) {
    status = (
      <StatusPill icon={<Loader2 aria-hidden className="size-4 animate-spin" />}>
        Loading open times…
      </StatusPill>
    );
  } else if (visibleSlotCount === 0) {
    const next = nextDateWithSlots(slotsByDate, lastVisible);
    status = (
      <StatusPill icon={<CalendarX2 aria-hidden className="size-4" />}>
        No open times this {unit}.
        {next ? (
          <button
            type="button"
            className="interactive font-semibold text-primary hover:underline"
            onClick={() => goTo(next)}
          >
            Next available: {formatShortDate(next)} →
          </button>
        ) : canGoForward ? (
          <button
            type="button"
            className="interactive font-semibold text-primary hover:underline"
            onClick={() => goTo(addDays(anchorKey, stepDays))}
          >
            Next {unit} →
          </button>
        ) : null}
      </StatusPill>
    );
  } else if (!selectedStartsAt) {
    status = (
      <StatusPill icon={<MousePointerClick aria-hidden className="size-4" />}>
        Select an open slot on the calendar
      </StatusPill>
    );
  }

  let main: ReactNode;
  if (confirmed) {
    main = (
      <div className="flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-10">
        <div className="w-full max-w-xl">
          <BookingSuccessPanel
            meeting={confirmed.meeting}
            viewerTimezone={timezone}
            calendarName={calendarName}
            manageLinks={isGuest ? confirmed.manageLinks : undefined}
            meetingsHref={isGuest ? undefined : meetingsHref}
            onBookAnother={isGuest ? undefined : bookAnother}
          />
        </div>
      </div>
    );
  } else if (duplicateManageUrl) {
    main = (
      <div className="flex flex-1 items-start justify-center overflow-y-auto p-4 sm:p-10">
        <div className="w-full max-w-xl">
          <DuplicatePrompt
            manageUrl={duplicateManageUrl}
            loading={submitting}
            onCancel={() => {
              setDuplicateManageUrl(null);
              setSelectedStartsAt(null);
            }}
            onContinue={() => {
              setDuplicateManageUrl(null);
              void schedule(true);
            }}
          />
        </div>
      </div>
    );
  } else if (target.needsTeamPicker) {
    main = (
      <div className="flex flex-1 items-start justify-center overflow-y-auto p-4 sm:p-10">
        <div className="w-full max-w-xl space-y-4">
          <h2 className="font-grotesk text-lg font-semibold text-neutral-900">
            Choose a team
          </h2>
          <TeamPicker
            teams={target.teams}
            selectedTeamId={target.pickedTeamId}
            onSelect={target.pickTeam}
          />
        </div>
      </div>
    );
  } else {
    main = (
      <>
        <BookingToolbar
          rangeLabel={formatRangeLabel(visibleDays)}
          unit={unit}
          canGoBack={firstVisible > windowStartKey}
          canGoForward={canGoForward}
          showsToday={visibleDays.includes(todayKey)}
          onToday={() => goTo(todayKey)}
          onBack={() => goTo(addDays(anchorKey, -stepDays))}
          onForward={() => goTo(addDays(anchorKey, stepDays))}
          monthPicker={
            isGuest
              ? undefined
              : {
                  content: miniMonthPicker,
                  open: monthPickerOpen,
                  onOpenChange: setMonthPickerOpen,
                }
          }
          controls={
            isGuest ? undefined : (
              <>
                <MeetingLength {...meetingLength} />
                <ViewerTimezone
                  {...timezoneControl}
                  className="flex w-64 max-w-full items-center gap-3"
                />
              </>
            )
          }
        />

        {bannerError ? (
          <AlertBanner variant="error" className="mx-4 mt-3 sm:mx-6">
            <span className="flex flex-wrap items-center justify-between gap-2">
              {bannerError}
              {loadError && !error ? (
                <button
                  type="button"
                  className="interactive font-semibold underline"
                  onClick={invalidate}
                >
                  Try again
                </button>
              ) : null}
            </span>
          </AlertBanner>
        ) : null}

        <WeekGrid
          days={visibleDays}
          slotsByDate={slotsByDate}
          hourRange={hourRange}
          timezone={timezone}
          todayKey={todayKey}
          windowStartKey={windowStartKey}
          windowEndKey={windowEndKey}
          selectedStartsAt={selectedSlot?.startsAt ?? null}
          onSelectSlot={(slot) => {
            lastSelectedRef.current = slot.startsAt;
            setDetailsErrors({});
            setError(null);
            setSelectedStartsAt(slot.startsAt);
          }}
          wrapSelected={(block) => <PopoverAnchor asChild>{block}</PopoverAnchor>}
          status={status}
          slotDetail={isGuest ? undefined : slotsMembersFree}
        />
      </>
    );
  }

  const popoverOpen = selectedSlot !== null && !confirmed && !duplicateManageUrl;

  return (
    <Popover
      open={popoverOpen}
      onOpenChange={(open) => {
        if (!open) {
          closeDetails();
        }
      }}
    >
      <div data-testid="week-booking" className={WEEK_BOOKING_CARD_CLASS[variant]}>
        {isGuest ? (
          <BookingSidebar
            calendarName={calendarName}
            description={description}
            team={target.activeTeam}
            onChangeTeam={
              target.pickedTeamId && !confirmed
                ? () => {
                    target.pickTeam(null);
                    setSelectedStartsAt(null);
                  }
                : undefined
            }
            meetingLength={meetingLength}
            timezone={timezoneControl}
            monthPicker={!confirmed && !target.needsTeamPicker ? miniMonthPicker : null}
          />
        ) : null}

        <section
          ref={mainRef}
          aria-label="Pick a time"
          className="flex min-h-[28rem] min-w-0 flex-1 flex-col lg:min-h-0"
        >
          {main}
        </section>
      </div>

      {selectedSlot ? (
        <PopoverContent
          side={isPhone ? "bottom" : "right"}
          align="start"
          sideOffset={10}
          collisionPadding={16}
          aria-labelledby={popoverTitleId}
          className="max-h-[var(--radix-popover-content-available-height)] w-[min(25rem,calc(100vw-2rem))] overflow-y-auto p-4 sm:p-6"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            document
              .getElementById(isGuest ? BOOKING_NAME_INPUT_ID : SCHEDULER_INVITEES_INPUT_ID)
              ?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // Escape: return focus to the time that was open. After a click on
            // another time, focus is already there.
            if (document.activeElement === document.body && lastSelectedRef.current) {
              document
                .querySelector<HTMLButtonElement>(
                  `[data-slot-start="${lastSelectedRef.current}"]`,
                )
                ?.focus();
            }
          }}
          onInteractOutside={(event) => {
            if (submitting) {
              event.preventDefault();
            }
          }}
          onEscapeKeyDown={(event) => {
            if (submitting) {
              event.preventDefault();
            }
          }}
        >
          {isGuest ? (
            <ConfirmDetailsForm
              slot={selectedSlot}
              timezone={timezone}
              titleId={popoverTitleId}
              values={guestDetails}
              onChange={(patch) => setGuestDetails((prev) => ({ ...prev, ...patch }))}
              showGuests={showGuests}
              onShowGuests={() => setShowGuests(true)}
              showNote={showNote}
              onShowNote={() => setShowNote(true)}
              errors={detailsErrors}
              submitting={submitting}
              onSubmit={() => void schedule()}
              onClose={closeDetails}
            />
          ) : (
            <SchedulerDetailsForm
              slot={selectedSlot}
              timezone={timezone}
              titleId={popoverTitleId}
              values={schedulerDetails}
              onChange={(patch) =>
                setSchedulerDetails((prev) => ({ ...prev, ...patch }))
              }
              errors={detailsErrors}
              submitting={submitting}
              onSubmit={() => void schedule()}
              onClose={closeDetails}
            />
          )}
        </PopoverContent>
      ) : null}
    </Popover>
  );
}
