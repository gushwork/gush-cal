import type { Slot } from "@/lib/types";

export type DateKey = string; // YYYY-MM-DD in viewer timezone

export type GroupedSlots = Map<DateKey, Slot[]>;
