"use client";

import { CalendarDays, MessageSquareText, PencilLine, UserPlus, X } from "lucide-react";
import { toDateKey } from "@/components/booking/group-slots-by-date";
import {
  isGuestEmailValid,
  parseInviteeLines,
} from "@/components/booking/invitee-form";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { IanaTimezone, Slot } from "@/lib/types";
import { formatLongDate, formatOffsetShort, formatSlotRange } from "./format";

export const NOTE_MAX_LENGTH = 2000;

export type BookingDetails = {
  name: string;
  email: string;
  /** Extra guest emails, separated by commas or new lines. */
  guests: string;
  note: string;
};

export type BookingDetailsErrors = Partial<
  Record<"name" | "email" | "guests" | "form", string>
>;

export const EMPTY_BOOKING_DETAILS: BookingDetails = {
  name: "",
  email: "",
  guests: "",
  note: "",
};

export function validateBookingDetails(
  details: BookingDetails,
): BookingDetailsErrors {
  const errors: BookingDetailsErrors = {};
  if (!details.name.trim()) {
    errors.name = "Enter your name.";
  }
  if (!details.email.trim()) {
    errors.email = "Enter your email address.";
  } else if (!isGuestEmailValid(details.email)) {
    errors.email = "Enter a valid email address.";
  }
  const invalidGuest = parseInviteeLines(details.guests).find(
    (email) => !isGuestEmailValid(email),
  );
  if (invalidGuest) {
    errors.guests = `"${invalidGuest}" is not a valid email address.`;
  }
  return errors;
}

/** Google Calendar event title for a guest booking: "Jane Doe and Sales Team". */
export function guestMeetingSubject(guestName: string, calendarName: string): string {
  return `${guestName.trim()} and ${calendarName}`;
}

export type ConfirmDetailsFormProps = {
  slot: Slot;
  timezone: IanaTimezone;
  titleId: string;
  values: BookingDetails;
  onChange: (patch: Partial<BookingDetails>) => void;
  showGuests: boolean;
  onShowGuests: () => void;
  showNote: boolean;
  onShowNote: () => void;
  errors: BookingDetailsErrors;
  submitting: boolean;
  onSubmit: () => void;
  onClose: () => void;
};

/** Id of the name input; the popover focuses it when it opens. */
export const BOOKING_NAME_INPUT_ID = "booking-name";

export function ConfirmDetailsForm({
  slot,
  timezone,
  titleId,
  values,
  onChange,
  showGuests,
  onShowGuests,
  showNote,
  onShowNote,
  errors,
  submitting,
  onSubmit,
  onClose,
}: ConfirmDetailsFormProps) {
  const dateKey = toDateKey(new Date(slot.startsAt), timezone);

  return (
    <form
      noValidate
      className="space-y-5"
      data-testid="confirm-details"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <PencilLine aria-hidden className="size-4" />
        </span>
        <h2
          id={titleId}
          className="flex-1 font-grotesk text-base font-semibold text-neutral-900"
        >
          Confirm your details
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close"
          className="interactive -mr-1 flex size-8 items-center justify-center rounded-md text-neutral-500 outline-none hover:bg-neutral-25 hover:text-neutral-900 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>

      <div className="flex gap-3 text-sm text-neutral-800">
        <CalendarDays aria-hidden className="mt-0.5 size-5 shrink-0 text-neutral-500" />
        <p className="leading-6">
          <span className="block font-medium text-neutral-900">
            {formatLongDate(dateKey)}
          </span>
          <span className="block text-neutral-600">
            {formatSlotRange(slot.startsAt, slot.durationMinutes, timezone)} (
            {formatOffsetShort(timezone, new Date(slot.startsAt))})
          </span>
        </p>
      </div>

      <div className="space-y-4">
        <FormField
          id={BOOKING_NAME_INPUT_ID}
          label="Your full name"
          required
          error={errors.name}
        >
          <Input
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={(event) => onChange({ name: event.target.value })}
            disabled={submitting}
          />
        </FormField>

        <FormField
          id="booking-email"
          label="Your email address"
          required
          error={errors.email}
        >
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            onChange={(event) => onChange({ email: event.target.value })}
            disabled={submitting}
          />
        </FormField>

        {showGuests ? (
          <FormField
            id="booking-guests"
            label="Guest emails"
            hint="Separate with commas or new lines."
            error={errors.guests}
          >
            <Textarea
              rows={2}
              value={values.guests}
              onChange={(event) => onChange({ guests: event.target.value })}
              placeholder="colleague@example.com"
              disabled={submitting}
              autoFocus
            />
          </FormField>
        ) : null}

        {showNote ? (
          <FormField id="booking-note" label="Anything we should know? (optional)">
            <Textarea
              rows={3}
              value={values.note}
              maxLength={NOTE_MAX_LENGTH}
              onChange={(event) =>
                onChange({ note: event.target.value.slice(0, NOTE_MAX_LENGTH) })
              }
              disabled={submitting}
              autoFocus
            />
          </FormField>
        ) : null}

        {!showGuests || !showNote ? (
          <div className="flex flex-wrap gap-2">
            {!showGuests ? (
              <OptionPill onClick={onShowGuests} disabled={submitting}>
                <UserPlus aria-hidden className="size-4" />
                Add a guest
              </OptionPill>
            ) : null}
            {!showNote ? (
              <OptionPill onClick={onShowNote} disabled={submitting}>
                <MessageSquareText aria-hidden className="size-4" />
                Add a note
              </OptionPill>
            ) : null}
          </div>
        ) : null}
      </div>

      {errors.form ? <AlertBanner variant="error">{errors.form}</AlertBanner> : null}

      <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-4">
        <p className="text-xs leading-5 text-neutral-500">
          You&apos;ll get a calendar invite with a Google Meet link.
        </p>
        <Button type="submit" size="lg" loading={submitting} loadingLabel="Scheduling…">
          Schedule
        </Button>
      </div>
    </form>
  );
}

function OptionPill({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="interactive inline-flex items-center gap-1.5 rounded-full border border-neutral-100 bg-white px-3 py-1.5 text-sm font-medium text-neutral-800 outline-none hover:bg-neutral-25 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
    >
      {children}
    </button>
  );
}
