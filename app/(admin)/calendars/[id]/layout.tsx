import { CalendarSidebar } from "@/components/calendar-admin/calendar-sidebar";
import { CopyLinkButton } from "@/components/calendar-admin/copy-link-button";
import { loadCalendarBundle } from "@/components/calendar-admin/load-calendar-bundle";
import { publicBookingUrl } from "@/components/calendar-admin/validation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { Button, PageHeader } from "@/components/ui";
import { getSchedulerId } from "@/lib/auth";
import { ExternalLink } from "lucide-react";
import { notFound, redirect } from "next/navigation";

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
};

/**
 * Calendar workspace: a navigation rail pinned to the left edge (a scrolling
 * strip below `lg`) and a content pane that fills the rest of the viewport.
 */
export default async function CalendarDetailLayout({
  children,
  params,
}: LayoutProps) {
  const schedulerId = await getSchedulerId();
  if (!schedulerId) {
    redirect("/login");
  }

  const { id } = await params;
  const bundle = await loadCalendarBundle(id, schedulerId);
  if (!bundle) {
    notFound();
  }

  const bookingUrl = publicBookingUrl(bundle.slug);

  return (
    <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
      <aside className="min-w-0 border-b border-neutral-100 bg-white lg:sticky lg:top-[var(--header-h)] lg:h-[calc(100dvh-var(--header-h))] lg:w-[var(--rail-w)] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <CalendarSidebar calendarId={id} calendarName={bundle.name} />
      </aside>

      <div className="min-w-0 flex-1 px-[var(--page-px)] py-[var(--page-py)]">
        <div className="max-w-[var(--content-admin)]">
          {/* Phones already show the section strip and header "Calendars" link. */}
          <Breadcrumbs
            className="hidden sm:block"
            items={[
              { label: "Calendars", href: "/calendars" },
              { label: bundle.name, href: `/calendars/${id}` },
            ]}
          />

          <PageHeader
            compact
            title={bundle.name}
            subtitle={`Public link: ${bookingUrl}`}
            actions={
              <div className="flex items-center gap-2">
                <Button asChild variant="secondary" className="hidden sm:inline-flex">
                  <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" aria-hidden />
                    Open page
                  </a>
                </Button>
                <CopyLinkButton url={bookingUrl} />
              </div>
            }
          />

          <div className="min-w-0 overflow-x-clip">{children}</div>
        </div>
      </div>
    </div>
  );
}
