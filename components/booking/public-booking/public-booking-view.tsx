"use client";

import {
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Loader2,
  MousePointerClick,
  Users,
} from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
import { TeamPicker, type TeamOption } from "@/components/booking/team-picker";
import { defaultViewerTimezone } from "@/components/booking/timezone-selector";
import type { DateKey } from "@/components/booking/types";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import type { ManageLinks } from "@/lib/meeting-tokens/links";
import { parseBookingUrlContext } from "@/lib/routing/parse-request-path";
import type { ConfirmBookingBody, PublicMeeting } from "@/lib/types";
import { useMediaQuery } from "@/lib/ui/use-media-query";
import { BookingIdentity } from "./booking-identity";
import {
  BOOKING_NAME_INPUT_ID,
  ConfirmDetailsForm,
  EMPTY_BOOKING_DETAILS,
  guestMeetingSubject,
  validateBookingDetails,
  type BookingDetails,
  type BookingDetailsErrors,
} from "./confirm-details-form";
import {
  formatDurationLong,
  formatRangeLabel,
  formatShortDate,
  formatTimezoneOption,
} from "./format";
import { MiniMonth } from "./mini-month";
import { DurationSwitcher, TimezoneSelect } from "./sidebar-controls";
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

export type PublicBookingViewProps = {
  calendarName: string;
  /** Short line under the duration and timezone, e.g. the booking window. */
  description: string;
  durations: number[];
  bookingWindowDays: number;
  calendarSlug: string;
  slotsApiPath: string;
  confirmApiPath: string;
  /** Server-loaded Teams and team selection mode. */
  initialMetadata: {
    teams: TeamOption[];
    teamSelectionMode: string | null;
  };
};

function initialAnchorKey(deepLink: BookingDeepLink | null): DateKey {
  return deepLink?.date ?? toDateKey(new Date(), defaultViewerTimezone());
}

function StatusPill({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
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

/**
 * Public booking page in a week view: the Calendar on the left (meeting
 * length, timezone, month), open times on a week grid on the right, and a
 * "Confirm your details" popover on the chosen time. Slots come from the same
 * public slots API as before, so the slot engine still decides availability.
 */
export function PublicBookingView({
  calendarName,
  description,
  durations,
  bookingWindowDays,
  calendarSlug,
  slotsApiPath,
  confirmApiPath,
  initialMetadata,
}: PublicBookingViewProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const urlContext = useMemo(
    () => parseBookingUrlContext(calendarSlug, pathname, searchParams),
    [calendarSlug, pathname, searchParams],
  );
  const deepLink = useMemo(
    () => parseBookingDeepLink(searchParams, durations),
    [searchParams, durations],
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
  const [selectedStartsAt, setSelectedStartsAt] = useState<string | null>(null);
  const [details, setDetails] = useState<BookingDetails>(EMPTY_BOOKING_DETAILS);
  const [showGuests, setShowGuests] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [detailsErrors, setDetailsErrors] = useState<BookingDetailsErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    meeting: PublicMeeting;
    manageLinks?: ManageLinks;
  } | null>(null);
  const [duplicateManageUrl, setDuplicateManageUrl] = useState<string | null>(
    null,
  );

  const todayKey = toDateKey(windowStart, timezone);
  const windowStartKey = todayKey;
  const windowEndKey = toDateKey(windowEnd, timezone);

  // --- Booking target: team from the URL or picker, member from the URL ---
  const teams = initialMetadata.teams;
  const teamFromUrl = urlContext.teamSlug
    ? (teams.find((team) => team.slug === urlContext.teamSlug) ?? null)
    : null;
  const [pickedTeamId, setPickedTeamId] = useState<string | null>(null);
  const teamId = teamFromUrl?.id ?? pickedTeamId;
  const activeTeam = teams.find((team) => team.id === teamId) ?? null;
  const needsTeamPicker =
    teams.length > 1 &&
    initialMetadata.teamSelectionMode === "url_only" &&
    !urlContext.teamSlug &&
    !pickedTeamId;

  // BUG-037: member links (/book/:slug/m/<member>) scope slots and booking to
  // that member; resolve the member slug to an id before loading slots.
  const memberSlug = urlContext.memberSlug ?? null;
  const [memberResolution, setMemberResolution] = useState<{
    slug: string;
    memberId: string | null;
  } | null>(null);
  const memberResolved =
    memberSlug === null || memberResolution?.slug === memberSlug;
  const memberId =
    memberSlug !== null && memberResolution?.slug === memberSlug
      ? memberResolution.memberId
      : null;

  useEffect(() => {
    if (!memberSlug) {
      return;
    }
    let cancelled = false;
    void (async () => {
      let resolved: string | null = null;
      try {
        const res = await fetch(
          `/api/book/${calendarSlug}/resolve?memberSlug=${encodeURIComponent(memberSlug)}`,
        );
        const data = (await res.json()) as { target?: { memberId?: string } };
        resolved = data.target?.memberId ?? null;
      } catch {
        resolved = null;
      }
      if (!cancelled) {
        setMemberResolution({ slug: memberSlug, memberId: resolved });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [calendarSlug, memberSlug]);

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
      compareMonths(gridMonth, miniMonth) === 0
        ? [gridMonth]
        : [gridMonth, miniMonth],
    [gridMonth, miniMonth],
  );

  const { slotsFor, error: loadError, invalidate } = useMonthGridSlots({
    slotsApiPath,
    months,
    durationMinutes,
    timezone,
    windowStart,
    windowEnd,
    teamId,
    memberId,
    enabled: memberResolved && !needsTeamPicker,
  });

  const gridSlots = slotsFor(gridMonth);
  const slotsByDate = useMemo(
    () => groupSlotsByDate(gridSlots ?? [], timezone),
    [gridSlots, timezone],
  );
  const miniSlots = slotsFor(miniMonth);
  const miniCounts = useMemo(
    () =>
      miniSlots ? countSlotsByDate(groupSlotsByDate(miniSlots, timezone)) : null,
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

  // Deep link (?date=&time=[&duration=]): preselect that time once its
  // month has loaded.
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
  const canGoBack = firstVisible > windowStartKey;
  const canGoForward = lastVisible < windowEndKey;
  const unit = isPhone ? "day" : "week";

  function goTo(key: DateKey) {
    setAnchorKey(key);
    setMiniMonth(monthOf(key));
    setSelectedStartsAt(null);
  }

  function selectDate(key: DateKey) {
    goTo(key);
    if (isPhone) {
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

  // --- Booking ---
  async function schedule(forceDuplicate = false) {
    if (!selectedSlot) {
      return;
    }
    const errors = validateBookingDetails(details);
    setDetailsErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload: ConfirmBookingBody = {
      startsAt: selectedSlot.startsAt,
      durationMinutes,
      subject: guestMeetingSubject(details.name, calendarName),
      body: details.note.trim(),
      invitees: parseInviteeLines(details.guests),
      guestEmail: details.email.trim(),
      viewerTimezone: timezone,
      ...(teamId ? { teamId } : {}),
      ...(memberId ? { memberId } : {}),
      ...(forceDuplicate ? { forceDuplicate: true } : {}),
    };

    setSubmitting(true);
    setError(null);
    const result = await submitBooking(confirmApiPath, payload);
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
            manageLinks={confirmed.manageLinks}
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
  } else if (needsTeamPicker) {
    main = (
      <div className="flex flex-1 items-start justify-center overflow-y-auto p-4 sm:p-10">
        <div className="w-full max-w-xl space-y-4">
          <h2 className="font-grotesk text-lg font-semibold text-neutral-900">
            Choose a team
          </h2>
          <TeamPicker
            teams={teams}
            selectedTeamId={pickedTeamId}
            onSelect={setPickedTeamId}
          />
        </div>
      </div>
    );
  } else {
    main = (
      <>
        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 px-4 py-3 sm:gap-3 sm:px-6">
          <Button
            variant="secondary"
            size="sm"
            disabled={visibleDays.includes(todayKey)}
            onClick={() => goTo(todayKey)}
          >
            Today
          </Button>
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="sm"
              className="size-8 p-0"
              aria-label={`Previous ${unit}`}
              disabled={!canGoBack}
              onClick={() => goTo(addDays(anchorKey, -stepDays))}
            >
              <ChevronLeft aria-hidden className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="size-8 p-0"
              aria-label={`Next ${unit}`}
              disabled={!canGoForward}
              onClick={() => goTo(addDays(anchorKey, stepDays))}
            >
              <ChevronRight aria-hidden className="size-5" />
            </Button>
          </div>
          <h2
            className="font-grotesk text-lg font-semibold text-neutral-900"
            aria-live="polite"
          >
            {formatRangeLabel(visibleDays)}
          </h2>
        </div>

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
      <div
        data-testid="public-booking"
        className="flex flex-col overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3 lg:h-[calc(100dvh-7.5rem)] lg:min-h-[38rem] lg:flex-row"
      >
        <aside className="flex shrink-0 flex-col gap-6 border-b border-neutral-100 p-4 sm:grid sm:grid-cols-2 sm:gap-8 sm:p-6 lg:flex lg:w-80 lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-b-0">
          <div className="space-y-6">
            <BookingIdentity calendarName={calendarName} />

            <ul className="space-y-3 text-sm text-neutral-800">
              {activeTeam ? (
                <li className="flex items-center gap-3">
                  <Users aria-hidden className="size-5 shrink-0 text-neutral-500" />
                  <span className="min-w-0">
                    {activeTeam.name}
                    {pickedTeamId && !confirmed ? (
                      <button
                        type="button"
                        className="interactive ml-2 text-primary hover:underline"
                        onClick={() => {
                          setPickedTeamId(null);
                          setSelectedStartsAt(null);
                        }}
                      >
                        Change
                      </button>
                    ) : null}
                  </span>
                </li>
              ) : null}
              <li className="flex items-start gap-3">
                <Clock aria-hidden className="mt-1 size-5 shrink-0 text-neutral-500" />
                {durations.length > 1 && !confirmed ? (
                  <DurationSwitcher
                    durations={durations}
                    value={durationMinutes}
                    onChange={changeDuration}
                  />
                ) : (
                  <span className="py-0.5">
                    {formatDurationLong(
                      confirmed?.meeting.durationMinutes ?? durationMinutes,
                    )}
                  </span>
                )}
              </li>
              <li className="flex items-center gap-3">
                <Globe aria-hidden className="size-5 shrink-0 text-neutral-500" />
                {confirmed ? (
                  <span>{formatTimezoneOption(timezone)}</span>
                ) : (
                  <TimezoneSelect value={timezone} onChange={changeTimezone} />
                )}
              </li>
            </ul>

            {description ? (
              <p className="text-sm leading-body text-neutral-600">{description}</p>
            ) : null}
          </div>

          {!confirmed && !needsTeamPicker ? (
            <div className="sm:max-w-xs lg:mt-auto lg:max-w-none">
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
            </div>
          ) : null}
        </aside>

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
          className="w-[min(25rem,calc(100vw-2rem))] p-4 sm:p-6"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById(BOOKING_NAME_INPUT_ID)?.focus();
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
          <ConfirmDetailsForm
            slot={selectedSlot}
            timezone={timezone}
            titleId={popoverTitleId}
            values={details}
            onChange={(patch) => setDetails((prev) => ({ ...prev, ...patch }))}
            showGuests={showGuests}
            onShowGuests={() => setShowGuests(true)}
            showNote={showNote}
            onShowNote={() => setShowNote(true)}
            errors={detailsErrors}
            submitting={submitting}
            onSubmit={() => void schedule()}
            onClose={closeDetails}
          />
        </PopoverContent>
      ) : null}
    </Popover>
  );
}
