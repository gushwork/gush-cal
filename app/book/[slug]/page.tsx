import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WeekBookingView } from "@/components/booking/week-booking/week-booking-view";
import { WeekBookingSkeleton } from "@/components/layout/route-skeletons";
import { PageContainer } from "@/components/layout/page-container";
import { ClientOnly } from "@/components/ui";
import { publicBookingUrl } from "@/components/calendar-admin/validation";
import { loadCalendarBundleBySlug } from "@/lib/booking/load-calendar-by-slug";
import { loadPublicBookingMetadata } from "@/lib/booking/public-booking-metadata";
import { toPublicCalendar } from "@/lib/booking/to-public-meeting";
import { getSiteName, pageTitle } from "@/lib/brand/metadata";
import type { PublicCalendar } from "@/lib/types";
import type { Metadata } from "next";

/** Sidebar line under the meeting length and timezone (the length has its own control). */
function publicBookPageSubtitle(
  calendar: Pick<PublicCalendar, "bookingWindowDays">,
): string {
  const windowLabel =
    calendar.bookingWindowDays === 1
      ? "the next day"
      : `the next ${calendar.bookingWindowDays} days`;
  return `Pick a time in ${windowLabel}.`;
}

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const bundle = await loadCalendarBundleBySlug(slug);
  if (!bundle) {
    return pageTitle("Book");
  }

  const title = bundle.name;
  const description = `Pick a time that works for you. Book with ${bundle.name} on ${getSiteName()}.`;
  const url = publicBookingUrl(slug);

  return {
    ...pageTitle(title),
    description,
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: getSiteName(),
    },
  };
}

export default async function PublicBookPage({ params }: PageProps) {
  const { slug } = await params;
  const bundle = await loadCalendarBundleBySlug(slug);

  if (!bundle) {
    notFound();
  }

  const calendar = toPublicCalendar(bundle);
  const metadata = await loadPublicBookingMetadata(bundle.id);
  const description = publicBookPageSubtitle(calendar);
  const skeleton = (
    <WeekBookingSkeleton calendarName={calendar.name} description={description} />
  );

  return (
    <PageContainer variant="booking">
      <Suspense fallback={skeleton}>
        <ClientOnly fallback={skeleton}>
          <WeekBookingView
            variant="guest"
            calendarName={calendar.name}
            description={description}
            durations={calendar.durations}
            bookingWindowDays={calendar.bookingWindowDays}
            calendarSlug={slug}
            slotsApiPath={`/api/book/${slug}/slots`}
            confirmApiPath={`/api/book/${slug}/confirm`}
            initialMetadata={{
              teams: metadata.teams,
              teamSelectionMode: metadata.settings?.teamSelectionMode ?? null,
            }}
          />
        </ClientOnly>
      </Suspense>
    </PageContainer>
  );
}
