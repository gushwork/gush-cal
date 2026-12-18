import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("SP-10 calendars list", () => {
  it("uses Button asChild, icons, empty state, and a responsive card grid", () => {
    const source = readFileSync(
      join(process.cwd(), "app/(admin)/calendars/page.tsx"),
      "utf8",
    );
    expect(source).toContain("Button asChild");
    expect(source).toContain("CalendarDays");
    expect(source).toContain("Calendar");
    expect(source).toContain("EmptyState");
    expect(source).toContain("sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4");
    expect(source).toContain("SummaryStat");
    expect(source).toContain("CalendarCard");
    expect(source).toContain("upcoming");
  });
});
