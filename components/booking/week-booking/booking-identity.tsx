import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/ui/cn";

export type BookingIdentityProps = {
  calendarName: string;
  className?: string;
};

/**
 * Avatar and title at the top of the public booking sidebar. Has no client
 * state, so the server-rendered loading skeleton shows the same heading.
 */
export function BookingIdentity({ calendarName, className }: BookingIdentityProps) {
  return (
    <div className={cn("space-y-4", className)}>
      <Avatar name={calendarName} size="lg" />
      <h1 className="font-grotesk text-2xl leading-tight font-semibold tracking-tight text-balance text-neutral-900">
        {calendarName}
      </h1>
    </div>
  );
}
