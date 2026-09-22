import { describe, expect, it } from "vitest";
import { DAY_MS, displayStatus, isOverdue, projectPace, projectStats, type ConsultantProgressInput } from "@/lib/progress";

const now = new Date("2026-09-20T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY_MS);

function c(partial: Partial<ConsultantProgressInput>): ConsultantProgressInput {
  return {
    status: "pending",
    checklistTotal: 3,
    checklistDone: 0,
    firstSentAt: null,
    lastSentAt: null,
    receivedAt: null,
    approvedAt: null,
    ...partial,
  };
}

describe("status", () => {
  it("blocks sending until the checklist is done", () => {
    expect(displayStatus(c({ checklistDone: 2 }), 3, now)).toBe("checklist");
    expect(displayStatus(c({ checklistDone: 3 }), 3, now)).toBe("ready");
    expect(displayStatus(c({ checklistTotal: 0 }), 3, now)).toBe("ready");
  });

  it("flags requests that were not answered in time", () => {
    const sent = c({ status: "sent", checklistDone: 3, firstSentAt: daysAgo(5), lastSentAt: daysAgo(5) });
    expect(isOverdue(sent, 3, now)).toBe(true);
    expect(isOverdue({ ...sent, lastSentAt: daysAgo(1) }, 3, now)).toBe(false);
    expect(displayStatus(sent, 3, now)).toBe("overdue");
    expect(displayStatus({ ...sent, status: "received" }, 3, now)).toBe("received");
  });
});

describe("project stats", () => {
  it("counts each state once", () => {
    const stats = projectStats(
      [
        c({ status: "approved", checklistDone: 3, approvedAt: daysAgo(1) }),
        c({ status: "received", checklistDone: 3 }),
        c({ status: "sent", checklistDone: 3, lastSentAt: daysAgo(10) }),
        c({ status: "sent", checklistDone: 3, lastSentAt: daysAgo(1) }),
        c({ checklistDone: 3 }),
        c({ checklistDone: 1 }),
      ],
      3,
      now,
    );
    expect(stats).toMatchObject({ total: 6, approved: 1, received: 1, waiting: 2, overdue: 1, notSent: 2, readyToSend: 1 });
    expect(stats.percent).toBe(17);
    expect(stats.checklistDone).toBe(3 * 5 + 1);
  });
});

describe("pace", () => {
  it("estimates the finish date from the recent pace", () => {
    const rows = [
      c({ firstSentAt: daysAgo(14), approvedAt: daysAgo(10) }),
      c({ firstSentAt: daysAgo(14), approvedAt: daysAgo(3) }),
      c({ firstSentAt: daysAgo(14) }),
      c({ firstSentAt: daysAgo(14) }),
    ];
    const pace = projectPace(rows, now);
    expect(pace.windowDays).toBeCloseTo(14, 0);
    expect(pace.perWeek).toBeCloseTo(1, 1);
    expect(pace.remaining).toBe(2);
    expect(pace.etaDays).toBe(14);
    expect(pace.series[0]).toEqual({ date: "2026-09-06", approved: 0 });
    expect(pace.series.find((p) => p.date === "2026-09-10")?.approved).toBe(1);
    expect(pace.series.at(-1)).toEqual({ date: "2026-09-20", approved: 2 });
  });

  it("counts days in Israel time", () => {
    // 23:30 UTC on Sep 19 is already Sep 20 in Israel.
    const late = new Date("2026-09-19T23:30:00Z");
    const pace = projectPace([c({ firstSentAt: late, approvedAt: late })], new Date("2026-09-20T08:00:00Z"));
    expect(pace.series).toEqual([{ date: "2026-09-20", approved: 1 }]);
  });

  it("needs a week of history before it trusts the pace", () => {
    const pace = projectPace([c({ firstSentAt: daysAgo(1), approvedAt: daysAgo(0.5) }), c({ firstSentAt: daysAgo(1) })], now);
    expect(pace.perWeek).toBeCloseTo(1, 5);
    expect(pace.etaDays).toBe(7);
  });

  it("has no estimate before anything is approved", () => {
    const pace = projectPace([c({ firstSentAt: daysAgo(2) })], now);
    expect(pace.perWeek).toBe(0);
    expect(pace.etaDate).toBeNull();
  });

  it("is done when everything is approved", () => {
    const pace = projectPace([c({ firstSentAt: daysAgo(5), approvedAt: daysAgo(1) })], now);
    expect(pace.etaDays).toBe(0);
  });
});
