"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { TeamOption } from "@/components/booking/team-picker";
import { parseBookingUrlContext } from "@/lib/routing/parse-request-path";

export type BookingTargetMetadata = {
  teams: TeamOption[];
  teamSelectionMode: string | null;
};

export type BookingTarget = {
  teams: TeamOption[];
  /** Team the booking goes to (from the URL or the picker). */
  activeTeam: TeamOption | null;
  teamId: string | null;
  /** Team chosen in the picker (not from the URL), so it can be changed. */
  pickedTeamId: string | null;
  pickTeam: (teamId: string | null) => void;
  /** The Calendar needs a Team and the URL names none yet. */
  needsTeamPicker: boolean;
  memberId: string | null;
  /** False while a member link is still resolving to a Member id. */
  memberResolved: boolean;
};

/**
 * Guest booking target from the URL: `?team=`/team paths and member links
 * (`/book/:slug/m/<member>`). With no `calendarSlug` (Scheduler booking) there
 * is no target: the slot engine pools the whole Calendar.
 */
export function useBookingTarget(
  calendarSlug: string | null,
  metadata: BookingTargetMetadata | null,
): BookingTarget {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const urlContext = useMemo(
    () =>
      calendarSlug
        ? parseBookingUrlContext(calendarSlug, pathname, searchParams)
        : null,
    [calendarSlug, pathname, searchParams],
  );

  const teams = metadata?.teams ?? [];
  const teamSlug = urlContext?.teamSlug ?? null;
  const teamFromUrl = teamSlug
    ? (teams.find((team) => team.slug === teamSlug) ?? null)
    : null;
  const [pickedTeamId, setPickedTeamId] = useState<string | null>(null);
  const teamId = teamFromUrl?.id ?? pickedTeamId;
  const needsTeamPicker =
    teams.length > 1 &&
    metadata?.teamSelectionMode === "url_only" &&
    !teamSlug &&
    !pickedTeamId;

  // BUG-037: member links scope slots and booking to that member; resolve the
  // member slug to an id before loading slots.
  const memberSlug = urlContext?.memberSlug ?? null;
  const [memberResolution, setMemberResolution] = useState<{
    slug: string;
    memberId: string | null;
  } | null>(null);

  useEffect(() => {
    if (!calendarSlug || !memberSlug) {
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

  const memberMatches = memberSlug !== null && memberResolution?.slug === memberSlug;

  return {
    teams,
    activeTeam: teams.find((team) => team.id === teamId) ?? null,
    teamId,
    pickedTeamId,
    pickTeam: setPickedTeamId,
    needsTeamPicker,
    memberId: memberMatches ? memberResolution.memberId : null,
    memberResolved: memberSlug === null || memberMatches,
  };
}
