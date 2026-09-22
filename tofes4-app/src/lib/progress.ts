import type { ConsultantStatus } from "./db/schema";

/** Progress and pace calculations. Pure functions, used on the server and in tests. */

export const DAY_MS = 24 * 60 * 60 * 1000;

export interface ConsultantProgressInput {
  status: ConsultantStatus;
  checklistTotal: number;
  checklistDone: number;
  firstSentAt: Date | null;
  lastSentAt: Date | null;
  receivedAt: Date | null;
  approvedAt: Date | null;
}

export type DisplayStatus = "checklist" | "ready" | "sent" | "overdue" | "received" | "approved";

export const DISPLAY_STATUS_LABEL: Record<DisplayStatus, string> = {
  checklist: "צ'קליסט בתהליך",
  ready: "מוכן לשליחה",
  sent: "נשלח, ממתין לחתימה",
  overdue: "טרם התקבל",
  received: "התקבל, ממתין לאישורך",
  approved: "אושר",
};

export function isChecklistComplete(c: Pick<ConsultantProgressInput, "checklistTotal" | "checklistDone">): boolean {
  return c.checklistDone >= c.checklistTotal;
}

export function daysSince(date: Date | null, now: Date = new Date()): number {
  if (!date) return 0;
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / DAY_MS));
}

export function isOverdue(c: ConsultantProgressInput, reminderAfterDays: number, now: Date = new Date()): boolean {
  if (c.status !== "sent" || !c.lastSentAt) return false;
  return now.getTime() - c.lastSentAt.getTime() >= reminderAfterDays * DAY_MS;
}

export function displayStatus(c: ConsultantProgressInput, reminderAfterDays: number, now: Date = new Date()): DisplayStatus {
  switch (c.status) {
    case "approved":
      return "approved";
    case "received":
      return "received";
    case "sent":
      return isOverdue(c, reminderAfterDays, now) ? "overdue" : "sent";
    default:
      return isChecklistComplete(c) ? "ready" : "checklist";
  }
}

export interface ProjectStats {
  total: number;
  approved: number;
  received: number;
  waiting: number;
  overdue: number;
  notSent: number;
  readyToSend: number;
  checklistTotal: number;
  checklistDone: number;
  /** Share of consultants whose signed form was approved, 0-100. */
  percent: number;
}

export function projectStats(
  consultants: ConsultantProgressInput[],
  reminderAfterDays: number,
  now: Date = new Date(),
): ProjectStats {
  const stats: ProjectStats = {
    total: consultants.length,
    approved: 0,
    received: 0,
    waiting: 0,
    overdue: 0,
    notSent: 0,
    readyToSend: 0,
    checklistTotal: 0,
    checklistDone: 0,
    percent: 0,
  };
  for (const c of consultants) {
    stats.checklistTotal += c.checklistTotal;
    stats.checklistDone += Math.min(c.checklistDone, c.checklistTotal);
    const s = displayStatus(c, reminderAfterDays, now);
    if (s === "approved") stats.approved++;
    else if (s === "received") stats.received++;
    else if (s === "sent") stats.waiting++;
    else if (s === "overdue") {
      stats.waiting++;
      stats.overdue++;
    } else {
      stats.notSent++;
      if (s === "ready") stats.readyToSend++;
    }
  }
  stats.percent = stats.total ? Math.round((stats.approved / stats.total) * 100) : 0;
  return stats;
}

export interface PacePoint {
  /** yyyy-mm-dd */
  date: string;
  /** Cumulative number of approved forms at the end of that day. */
  approved: number;
}

export interface Pace {
  total: number;
  approved: number;
  remaining: number;
  /** Approved forms per week, measured over the recent window. */
  perWeek: number;
  windowDays: number;
  /** Days until all forms are approved at the current pace; null when there is no pace yet. */
  etaDays: number | null;
  etaDate: Date | null;
  series: PacePoint[];
}

const israelDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar day in Israel, as yyyy-mm-dd. */
export function israelDayKey(d: Date): string {
  return israelDay.format(d);
}

function nextDayKey(key: string, days = 1): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Pace = approvals in the last `windowDays` (or since the first request was sent, if that is
 * more recent, but never less than a week), expressed per week. The estimate assumes the
 * same pace continues.
 */
export function projectPace(
  consultants: Pick<ConsultantProgressInput, "firstSentAt" | "approvedAt">[],
  now: Date = new Date(),
  windowDays = 28,
): Pace {
  const total = consultants.length;
  const approvedDates = consultants
    .map((c) => c.approvedAt)
    .filter((d): d is Date => d instanceof Date)
    .sort((a, b) => a.getTime() - b.getTime());
  const approved = approvedDates.length;
  const remaining = total - approved;

  const firstSent = consultants
    .map((c) => c.firstSentAt)
    .filter((d): d is Date => d instanceof Date)
    .sort((a, b) => a.getTime() - b.getTime())[0];
  const start = firstSent ?? approvedDates[0] ?? null;

  let perWeek = 0;
  let effectiveWindow = windowDays;
  if (start) {
    // At least a week: one early approval should not promise an unrealistic finish date.
    const sinceStart = Math.max(7, (now.getTime() - start.getTime()) / DAY_MS);
    effectiveWindow = Math.min(windowDays, sinceStart);
    const from = now.getTime() - effectiveWindow * DAY_MS;
    const recent = approvedDates.filter((d) => d.getTime() >= from).length;
    perWeek = (recent / effectiveWindow) * 7;
  }

  let etaDays: number | null = null;
  let etaDate: Date | null = null;
  if (remaining === 0 && total > 0) {
    etaDays = 0;
    etaDate = now;
  } else if (perWeek > 0) {
    etaDays = Math.ceil((remaining / perWeek) * 7);
    etaDate = new Date(now.getTime() + etaDays * DAY_MS);
  }

  // Cumulative approvals per day (Israel calendar days), from the start of activity until today.
  const series: PacePoint[] = [];
  if (start) {
    const firstKey = israelDayKey(start);
    const lastKey = israelDayKey(now);
    const approvedKeys = approvedDates.map(israelDayKey);
    const days = Math.round((Date.parse(`${lastKey}T00:00:00Z`) - Date.parse(`${firstKey}T00:00:00Z`)) / DAY_MS);
    // Keep the chart readable: at most ~120 points.
    const step = Math.max(1, Math.ceil(days / 120));
    for (let i = 0; i <= days; i += step) {
      const key = nextDayKey(firstKey, i);
      series.push({ date: key, approved: approvedKeys.filter((k) => k <= key).length });
    }
    if (series.length && series[series.length - 1].date !== lastKey) series.push({ date: lastKey, approved });
  }

  return { total, approved, remaining, perWeek, windowDays: effectiveWindow, etaDays, etaDate, series };
}
