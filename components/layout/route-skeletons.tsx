import { BookingIdentity } from "@/components/booking/week-booking/booking-identity";
import { WEEK_BOOKING_CARD_CLASS } from "@/components/booking/week-booking/layout";
import { AdminPanelSkeleton } from "@/components/calendar-admin/admin-panel-skeleton";
import { PageContainer } from "@/components/layout/page-container";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/cn";

/**
 * Route-level loading UI used by `loading.tsx` files. These render instantly on
 * navigation (and are prefetched), so the shell responds before server data
 * arrives.
 */

function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      className={className}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function PageHeaderSkeleton({ withSubtitle = true }: { withSubtitle?: boolean }) {
  return (
    <div className="mb-8 space-y-3">
      <Skeleton className="h-8 w-56 max-w-full" />
      {withSubtitle ? <Skeleton className="h-4 w-80 max-w-full" /> : null}
    </div>
  );
}

/** Content-pane skeleton inside the Calendar detail layout (header + sidebar stay mounted). */
export function CalendarSectionSkeleton() {
  return (
    <LoadingRegion label="Loading section" className="min-w-0 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <AdminPanelSkeleton section="section" />
    </LoadingRegion>
  );
}

/** Full admin page skeleton: Calendar list, new Calendar, or first entry into a Calendar. */
export function AdminPageSkeleton() {
  return (
    <PageContainer>
      <LoadingRegion label="Loading page">
        <Skeleton className="mb-6 h-4 w-40" />
        <PageHeaderSkeleton />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="space-y-4 rounded-xl border border-neutral-100 bg-white p-4 shadow-s3"
            >
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <div className="flex gap-2">
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </LoadingRegion>
    </PageContainer>
  );
}

/** Booking wizard body: duration chips + slot grid card. */
export function BookingFlowSkeleton({ className }: { className?: string }) {
  return (
    <LoadingRegion label="Loading booking" className={cn("space-y-6", className)}>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-20 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>
      <div className="space-y-3 rounded-xl border border-neutral-100 bg-white p-4 shadow-s3">
        <Skeleton className="h-5 w-40" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Array.from({ length: 9 }).map((_, index) => (
            <Skeleton key={index} className="h-10" />
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

function WeekGridSkeleton() {
  return (
    <LoadingRegion
      label="Loading open times"
      className="flex min-h-[28rem] min-w-0 flex-1 flex-col"
    >
      <div className="flex items-center gap-3 border-b border-neutral-100 px-6 py-3">
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-6 w-40" />
      </div>
      <div className="h-16 border-b border-neutral-100" />
      <div className="bg-hatch flex-1" />
    </LoadingRegion>
  );
}

/**
 * Week booking view. `guest` (public page) adds the sidebar; with
 * `calendarName` its real heading renders on the server, before the view
 * hydrates. `scheduler` is the toolbar + grid card on the admin page.
 */
export function WeekBookingSkeleton({
  variant = "guest",
  calendarName,
  description,
}: {
  variant?: "guest" | "scheduler";
  calendarName?: string;
  description?: string;
}) {
  if (variant === "scheduler") {
    return (
      <div className={WEEK_BOOKING_CARD_CLASS.scheduler}>
        <WeekGridSkeleton />
      </div>
    );
  }

  return (
    <div className={WEEK_BOOKING_CARD_CLASS.guest}>
      <div className="flex shrink-0 flex-col gap-6 border-b border-neutral-100 p-4 sm:p-6 lg:w-80 lg:border-r lg:border-b-0">
        {calendarName ? (
          <BookingIdentity calendarName={calendarName} />
        ) : (
          <div className="space-y-4">
            <Skeleton className="size-16 rounded-full" />
            <Skeleton className="h-7 w-48 max-w-full" />
          </div>
        )}
        <div className="space-y-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-5 w-52 max-w-full" />
        </div>
        {description ? (
          <p className="text-sm leading-body text-neutral-600">{description}</p>
        ) : (
          <Skeleton className="h-4 w-56 max-w-full" />
        )}
        <div className="hidden space-y-3 lg:mt-auto lg:block">
          <Skeleton className="mx-auto h-5 w-32" />
          <Skeleton className="h-52 w-full" />
        </div>
      </div>
      <WeekGridSkeleton />
    </div>
  );
}

/** Public booking / manage pages: header + booking wizard body. */
export function BookingPageSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <PageHeaderSkeleton />
      <BookingFlowSkeleton />
    </div>
  );
}

function AnalyticsBlocksSkeleton({ dark = false }: { dark?: boolean }) {
  return (
    <>
      <div
        className={cn(
          "space-y-4 rounded-xl border border-neutral-100 p-4 shadow-s3",
          dark ? "bg-neutral-900" : "bg-white",
        )}
      >
        <Skeleton className={cn("h-12 w-40", dark && "bg-white/10")} />
        <Skeleton className={cn("h-3 w-72 max-w-full", dark && "bg-white/10")} />
        <Skeleton className={cn("h-36 w-full", dark && "bg-white/10")} />
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-100 bg-neutral-100 shadow-s3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2 bg-white px-4 py-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="space-y-3 rounded-xl border border-neutral-100 bg-white p-4 shadow-s3"
          >
            <Skeleton className="h-4 w-32" />
            {Array.from({ length: 4 }).map((__, row) => (
              <Skeleton key={row} className="h-7 w-full" />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

/** Calendar Analytics content pane (header + sidebar stay mounted). */
export function AnalyticsSectionSkeleton() {
  return (
    <LoadingRegion label="Loading analytics" className="min-w-0 space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-6 w-64 max-w-full" />
        </div>
        <Skeleton className="h-8 w-32 rounded-full" />
      </div>
      <AnalyticsBlocksSkeleton />
    </LoadingRegion>
  );
}

/** App Admin platform usage page. */
export function AnalyticsPageSkeleton() {
  return (
    <PageContainer variant="booking">
      <LoadingRegion label="Loading platform usage" className="space-y-4">
        <PageHeaderSkeleton />
        <AnalyticsBlocksSkeleton dark />
      </LoadingRegion>
    </PageContainer>
  );
}
