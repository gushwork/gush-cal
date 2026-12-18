"use client";

import { CalendarDays, CalendarPlus, Users, X } from "lucide-react";
import { toDateKey } from "@/components/booking/group-slots-by-date";
import {
  InviteeForm,
  isGuestEmailValid,
  parseInviteeLines,
} from "@/components/booking/invitee-form";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Button } from "@/components/ui/button";
import type { IanaTimezone, Slot } from "@/lib/types";
import { formatLongDate, formatOffsetShort, formatSlotRange } from "./format";

export type SchedulerDetails = {
  /** Invitee emails, one per line (commas also work). */
  invitees: string;
  subject: string;
  body: string;
};

export type SchedulerDetailsErrors = Partial<
  Record<"invitees" | "subject" | "form", string>
>;

/** Id of the invitees field; the popover focuses it when it opens. */
export const SCHEDULER_INVITEES_INPUT_ID = "invitees";

export function defaultSchedulerDetails(calendarName: string): SchedulerDetails {
  return { invitees: "", subject: `Meeting with ${calendarName}`, body: "" };
}

export function validateSchedulerDetails(
  details: SchedulerDetails,
): SchedulerDetailsErrors {
  const errors: SchedulerDetailsErrors = {};
  const invalid = parseInviteeLines(details.invitees).find(
    (email) => !isGuestEmailValid(email),
  );
  if (invalid) {
    errors.invitees = `"${invalid}" is not a valid email address.`;
  }
  if (!details.subject.trim()) {
    errors.subject = "Enter a subject.";
  }
  return errors;
}

export function membersFreeLabel(count: number): string {
  return `${count} member${count === 1 ? "" : "s"} free`;
}

export type SchedulerDetailsFormProps = {
  slot: Slot;
  timezone: IanaTimezone;
  titleId: string;
  values: SchedulerDetails;
  onChange: (patch: Partial<SchedulerDetails>) => void;
  errors: SchedulerDetailsErrors;
  submitting: boolean;
  onSubmit: () => void;
  onClose: () => void;
};

/** Scheduler booking card: invitees, subject and message for the chosen time. */
export function SchedulerDetailsForm({
  slot,
  timezone,
  titleId,
  values,
  onChange,
  errors,
  submitting,
  onSubmit,
  onClose,
}: SchedulerDetailsFormProps) {
  const dateKey = toDateKey(new Date(slot.startsAt), timezone);

  return (
    <form
      noValidate
      className="space-y-5"
      data-testid="scheduler-details"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <CalendarPlus aria-hidden className="size-4" />
        </span>
        <h2
          id={titleId}
          className="flex-1 font-grotesk text-base font-semibold text-neutral-900"
        >
          Book this time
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

      <div className="space-y-2 text-sm text-neutral-800">
        <div className="flex gap-3">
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
        <div className="flex items-center gap-3">
          <Users aria-hidden className="size-5 shrink-0 text-neutral-500" />
          <p className="text-neutral-600">
            {membersFreeLabel(slot.eligibleMemberCount)}; one is assigned when
            you book.
          </p>
        </div>
      </div>

      <InviteeForm
        invitees={values.invitees}
        subject={values.subject}
        body={values.body}
        onInviteesChange={(invitees) => onChange({ invitees })}
        onSubjectChange={(subject) => onChange({ subject })}
        onBodyChange={(body) => onChange({ body })}
        disabled={submitting}
        inviteesError={errors.invitees}
        subjectError={errors.subject}
      />

      {errors.form ? <AlertBanner variant="error">{errors.form}</AlertBanner> : null}

      <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-4">
        <p className="text-xs leading-5 text-neutral-500">
          Google Calendar sends the invite with a Meet link.
        </p>
        <Button type="submit" size="lg" loading={submitting} loadingLabel="Booking…">
          Book meeting
        </Button>
      </div>
    </form>
  );
}
