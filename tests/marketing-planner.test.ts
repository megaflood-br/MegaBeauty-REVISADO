import { describe, expect, it } from "vitest";
import {
  buildPlannerMonthGrid,
  combineScheduledDateTime,
  filterPlannerPosts,
  postPlannerDateKey,
  postPlannerTime,
  seasonalDatesForMonth,
  summarizePlannerMonth,
  type PlannerPostItem,
} from "@/lib/marketing-planner";
import { parseMarketingTab } from "@/lib/marketing-shared";
import {
  defaultPlatformModules,
  isModuleEnabled,
  parsePlatformModules,
  serializePlatformModules,
} from "@/lib/platform-modules";

function makePost(overrides: Partial<PlannerPostItem>): PlannerPostItem {
  return {
    id: "p1",
    serviceId: null,
    packageId: null,
    title: "Promoção Escova",
    headline: "Escova Modelada",
    caption: "Agende seu horário!",
    format: "feed",
    style: "editorial",
    imageUrl: "/uploads/salon-marketing/t1/a.png",
    status: "SCHEDULED",
    publishTarget: "FEED",
    scheduledFor: "2026-11-15T13:00:00.000Z", // 10:00 America/Sao_Paulo
    publishedAt: null,
    notes: null,
    instagramMediaId: null,
    instagramPermalink: null,
    errorMessage: null,
    createdAt: "2026-11-01T12:00:00.000Z",
    ...overrides,
  };
}

describe("marketing-planner", () => {
  it("recognizes planner tab and global marketingPlanner module toggle", () => {
    expect(parseMarketingTab("planner")).toBe("planner");

    const defaults = defaultPlatformModules();
    expect(isModuleEnabled(defaults, "marketingPlanner")).toBe(true);
    const serialized = serializePlatformModules(defaults, { marketingPlanner: false });
    const parsed = parsePlatformModules(serialized);
    expect(isModuleEnabled(parsed, "marketingPlanner")).toBe(false);
  });

  it("builds a complete Sunday-to-Saturday monthly calendar grid", () => {
    const grid = buildPlannerMonthGrid("2026-11", "2026-11-15");
    expect(grid.length % 7).toBe(0);
    expect(grid[0].dateStr).toBe("2026-11-01"); // Nov 1 2026 is Sunday
    expect(grid.find((cell) => cell.dateStr === "2026-11-15")?.isToday).toBe(true);
    expect(grid.filter((cell) => cell.inCurrentMonth).length).toBe(30);
  });

  it("calculates fixed and moving Brazilian beauty seasonal dates accurately", () => {
    const may2026 = seasonalDatesForMonth("2026-05");
    expect(may2026.find((d) => d.title === "Dia das Mães")?.dateStr).toBe("2026-05-10");

    const nov2026 = seasonalDatesForMonth("2026-11");
    expect(nov2026.find((d) => d.title === "Black Friday")?.dateStr).toBe("2026-11-27");
    expect(nov2026.find((d) => d.title === "Dia do Cabeleireiro")?.dateStr).toBe("2026-11-03");

    const mar2026 = seasonalDatesForMonth("2026-03");
    expect(mar2026.find((d) => d.title === "Dia da Mulher")?.dateStr).toBe("2026-03-08");
  });

  it("combines date/time in salon timezone and extracts planner keys cleanly", () => {
    const dt = combineScheduledDateTime("2026-11-20", "14:30");
    expect(dt).not.toBeNull();
    const post = makePost({ scheduledFor: dt!.toISOString() });
    expect(postPlannerDateKey(post)).toBe("2026-11-20");
    expect(postPlannerTime(post)).toBe("14:30");
    expect(combineScheduledDateTime("invalida", "10:00")).toBeNull();
  });

  it("summarizes monthly planner KPIs and filters posts by status and target", () => {
    const posts: PlannerPostItem[] = [
      makePost({ id: "1", status: "SCHEDULED", publishTarget: "FEED", scheduledFor: "2026-11-10T13:00:00.000Z" }),
      makePost({ id: "2", status: "PUBLISHED", publishTarget: "STORY", scheduledFor: null, publishedAt: "2026-11-12T15:00:00.000Z" }),
      makePost({ id: "3", status: "FAILED", publishTarget: "FEED", scheduledFor: "2026-11-14T15:00:00.000Z" }),
      makePost({ id: "4", status: "DRAFT", publishTarget: "FEED", scheduledFor: null }),
      makePost({ id: "5", status: "SCHEDULED", publishTarget: "FEED", scheduledFor: "2026-12-02T15:00:00.000Z" }),
    ];

    const summary = summarizePlannerMonth(posts, "2026-11");
    expect(summary).toEqual({
      scheduled: 1,
      published: 1,
      failed: 1,
      monthDrafts: 0,
      unscheduledDrafts: 1,
      totalInMonth: 3,
    });

    expect(filterPlannerPosts(posts, "SCHEDULED", "ALL").map((p) => p.id)).toEqual(["1", "5"]);
    expect(filterPlannerPosts(posts, "ALL", "STORY").map((p) => p.id)).toEqual(["2"]);
  });
});
