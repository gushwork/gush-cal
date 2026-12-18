"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type BookingToolbarProps = {
  rangeLabel: string;
  unit: "day" | "week";
  canGoBack: boolean;
  canGoForward: boolean;
  showsToday: boolean;
  onToday: () => void;
  onBack: () => void;
  onForward: () => void;
  /**
   * When set, the range label opens this month picker (used where there is no
   * sidebar to hold the mini month).
   */
  monthPicker?: {
    content: ReactNode;
    open: boolean;
    onOpenChange: (open: boolean) => void;
  };
  /** Extra controls on the right, e.g. meeting length and timezone. */
  controls?: ReactNode;
};

export function BookingToolbar({
  rangeLabel,
  unit,
  canGoBack,
  canGoForward,
  showsToday,
  onToday,
  onBack,
  onForward,
  monthPicker,
  controls,
}: BookingToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-neutral-100 px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Button variant="secondary" size="sm" disabled={showsToday} onClick={onToday}>
          Today
        </Button>
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="sm"
            className="size-8 p-0"
            aria-label={`Previous ${unit}`}
            disabled={!canGoBack}
            onClick={onBack}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="size-8 p-0"
            aria-label={`Next ${unit}`}
            disabled={!canGoForward}
            onClick={onForward}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
        </div>
        {monthPicker ? (
          <h2 className="min-w-0">
            <Popover open={monthPicker.open} onOpenChange={monthPicker.onOpenChange}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`${rangeLabel}. Choose a date`}
                  className="interactive inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-grotesk text-lg font-semibold whitespace-nowrap text-neutral-900 outline-none hover:bg-neutral-25 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span aria-live="polite">{rangeLabel}</span>
                  <ChevronDown aria-hidden className="size-4 text-neutral-500" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 p-4">
                {monthPicker.content}
              </PopoverContent>
            </Popover>
          </h2>
        ) : (
          <h2
            className="font-grotesk text-lg font-semibold whitespace-nowrap text-neutral-900"
            aria-live="polite"
          >
            {rangeLabel}
          </h2>
        )}
      </div>
      {controls ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-800 lg:ml-auto">
          {controls}
        </div>
      ) : null}
    </div>
  );
}
