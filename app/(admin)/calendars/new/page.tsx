import { pageTitle } from "@/lib/brand/metadata";
import { CalendarForm } from "@/components/calendar-admin/calendar-form";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageContainer } from "@/components/layout/page-container";
import { Card, PageHeader } from "@/components/ui";
import { Link2, UserPlus, Video } from "lucide-react";

export const metadata = pageTitle("New Calendar");

const NEXT_STEPS = [
  {
    icon: UserPlus,
    title: "Add Members",
    body: "Pool the Google Calendars of the people who take these meetings.",
  },
  {
    icon: Link2,
    title: "Share the public link",
    body: "Guests pick a time that works for at least one free Member.",
  },
  {
    icon: Video,
    title: "Meetings book themselves",
    body: "Each booking lands on a Member's calendar with a Meet link and invite.",
  },
];

export default function NewCalendarPage() {
  return (
    <PageContainer variant="default">
      <Breadcrumbs
        items={[
          { label: "Calendars", href: "/calendars" },
          { label: "New Calendar" },
        ]}
      />
      <PageHeader
        title="New Calendar"
        subtitle="Set timezone, default working hours, booking rules, and meeting durations."
      />
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="min-w-0">
          <h2 className="text-heading font-semibold text-ink">Calendar Settings</h2>
          <Card className="mt-4">
            <CalendarForm mode="create" />
          </Card>
        </section>

        <aside
          aria-labelledby="new-calendar-next"
          className="rounded-xl border border-neutral-100 bg-white p-6 shadow-s3 xl:sticky xl:top-[calc(var(--header-h)+var(--section-gap))] xl:mt-11"
        >
          <h2
            id="new-calendar-next"
            className="font-grotesk text-lg font-medium text-neutral-900"
          >
            What happens next
          </h2>
          <ol className="mt-4 space-y-4">
            {NEXT_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span
                  aria-hidden
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-25 text-primary"
                >
                  <step.icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-medium text-neutral-900">
                    <span className="text-neutral-500">{index + 1}. </span>
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-sm text-neutral-500">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </PageContainer>
  );
}
