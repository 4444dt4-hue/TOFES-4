"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Cumulative approved forms over time, with a dashed projection to completion at the
 * current pace. Single series: no legend (the card title names it), end value labeled
 * directly, crosshair tooltip on hover/keyboard, and a table view below.
 * Time runs left to right, as in most Hebrew dashboards.
 */

export interface PacePointView {
  date: string; // yyyy-mm-dd
  approved: number;
}

const DAY = 24 * 60 * 60 * 1000;
const PLOT_H = 190;
const AXIS_H = 30;
const M = { top: 18, right: 18, left: 34 };

const COLOR = "var(--color-chart)";
const GRID = "var(--color-chart-grid)";
const MUTED = "#6b7280";

function t(date: string): number {
  return new Date(`${date}T00:00:00Z`).getTime();
}

function label(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()}.${d.getUTCMonth() + 1}`;
}

export function PaceChart({
  points,
  total,
  approved,
  etaDate,
  targetDate,
  today,
}: {
  points: PacePointView[];
  total: number;
  approved: number;
  etaDate: string | null;
  targetDate: string | null;
  today: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null); // ms of the hovered day

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => setWidth(Math.max(260, Math.round(entries[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const todayMs = t(today);
    const start = points.length ? t(points[0].date) : todayMs;
    const horizon = todayMs + 365 * DAY;
    const eta = etaDate ? Math.min(t(etaDate), horizon) : null;
    const target = targetDate && t(targetDate) >= start && t(targetDate) <= horizon ? t(targetDate) : null;
    const end = Math.max(todayMs, eta ?? 0, target ?? 0, start + 7 * DAY);
    const plotW = width - M.left - M.right;
    const x = (ms: number) => M.left + ((ms - start) / (end - start)) * plotW;
    const yMax = Math.max(total, 1);
    const y = (v: number) => M.top + PLOT_H - (v / yMax) * PLOT_H;
    return { todayMs, start, end, eta, target, x, y, yMax, plotW };
  }, [points, total, etaDate, targetDate, today, width]);

  const { todayMs, start, end, eta, target, x, y, yMax } = geo;

  // Step line: the count changes on the day a form is approved.
  const series = points.length ? points : [{ date: today, approved }];
  let line = `M ${x(t(series[0].date))} ${y(series[0].approved)}`;
  for (let i = 1; i < series.length; i++) {
    const px = x(t(series[i].date));
    line += ` H ${px} V ${y(series[i].approved)}`;
  }
  line += ` H ${x(todayMs)}`;
  const area = `${line} V ${y(0)} H ${x(t(series[0].date))} Z`;

  const showProjection = eta !== null && approved < total && eta > todayMs;
  const yTicks = total >= 4 ? [0, Math.round(total / 2), total] : [...new Set([0, total])];

  const valueAt = (ms: number): { value: number; projected: boolean } => {
    if (ms <= todayMs) {
      let v = 0;
      for (const p of series) if (t(p.date) <= ms) v = p.approved;
      return { value: v, projected: false };
    }
    if (showProjection && eta) {
      const f = Math.min(1, (ms - todayMs) / (eta - todayMs));
      return { value: approved + (total - approved) * f, projected: true };
    }
    return { value: approved, projected: true };
  };

  const snap = (clientX: number, rect: DOMRect) => {
    const px = clientX - rect.left;
    const ms = start + ((px - M.left) / geo.plotW) * (end - start);
    const day = Math.round(ms / DAY) * DAY;
    return Math.min(end, Math.max(start, day));
  };

  const xLabels: { ms: number; text: string }[] = [{ ms: start, text: label(start) }];
  const addLabel = (ms: number, text: string) => {
    if (xLabels.every((l) => Math.abs(x(l.ms) - x(ms)) > 56)) xLabels.push({ ms, text });
  };
  addLabel(todayMs, "היום");
  if (showProjection && eta) addLabel(eta, `צפי ${label(eta)}`);
  if (target) addLabel(target, `יעד ${label(target)}`);

  const hovered = hover !== null ? valueAt(hover) : null;
  const endX = x(todayMs);
  const endLabelLeft = endX > width - 110;

  return (
    <div className="flex flex-col gap-3">
      <div ref={wrapRef} className="relative w-full" dir="ltr" style={{ height: M.top + PLOT_H + AXIS_H }}>
        <svg width={width} height={M.top + PLOT_H + AXIS_H} role="img" aria-label={`${approved} מתוך ${total} טפסים אושרו`}>
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={MUTED} style={{ fontVariantNumeric: "tabular-nums" }}>
                {v}
              </text>
            </g>
          ))}

          {target ? (
            <g>
              <line x1={x(target)} x2={x(target)} y1={M.top} y2={y(0)} stroke="#9ca3af" strokeWidth={1} />
            </g>
          ) : null}

          <path d={area} fill={COLOR} fillOpacity={0.1} />
          <path d={line} fill="none" stroke={COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {showProjection && eta ? (
            <line
              x1={endX}
              y1={y(approved)}
              x2={x(eta)}
              y2={y(total)}
              stroke={COLOR}
              strokeOpacity={0.6}
              strokeWidth={2}
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
          ) : null}

          {/* x axis */}
          <line x1={M.left} x2={width - M.right} y1={y(0)} y2={y(0)} stroke="#d1d5db" strokeWidth={1} />
          {xLabels.map((l) => {
            const px = x(l.ms);
            // Keep labels inside the chart: anchor to the edge they are close to.
            const anchor = px < M.left + 40 ? "start" : px > width - M.right - 40 ? "end" : "middle";
            return (
              <text key={l.text} x={px} y={y(0) + 18} textAnchor={anchor} fontSize={11} fill={MUTED}>
                {l.text}
              </text>
            );
          })}

          {/* end marker with a surface ring, labeled directly */}
          <circle cx={endX} cy={y(approved)} r={5} fill={COLOR} stroke="#fff" strokeWidth={2} />
          <text
            x={endLabelLeft ? endX - 10 : endX + 10}
            y={y(approved)}
            dy={approved >= yMax * 0.85 ? "1.3em" : "-0.6em"}
            textAnchor={endLabelLeft ? "end" : "start"}
            fontSize={12}
            fontWeight={600}
            fill="#1f2937"
          >
            {approved} אושרו
          </text>

          {hover !== null && hovered ? (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={y(0)} stroke="#9ca3af" strokeWidth={1} />
              <circle cx={x(hover)} cy={y(hovered.value)} r={4} fill={COLOR} stroke="#fff" strokeWidth={2} />
            </g>
          ) : null}

          <rect
            x={M.left}
            y={M.top}
            width={Math.max(0, width - M.left - M.right)}
            height={PLOT_H}
            fill="transparent"
            tabIndex={0}
            aria-label="מעבר על הגרף: חיצים ימינה ושמאלה"
            onPointerMove={(e) => setHover(snap(e.clientX, (e.currentTarget.ownerSVGElement ?? e.currentTarget).getBoundingClientRect()))}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(todayMs)}
            onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              setHover((h) => Math.min(end, Math.max(start, (h ?? todayMs) + (e.key === "ArrowRight" ? DAY : -DAY))));
            }}
            style={{ outline: "none", cursor: "crosshair" }}
          />
        </svg>

        {hover !== null && hovered ? (
          <div
            dir="rtl"
            className="pointer-events-none absolute top-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md"
            style={{
              left: Math.min(Math.max(x(hover) - 70, 0), width - 150),
              width: 150,
            }}
          >
            <p className="flex items-center gap-2">
              <span aria-hidden className="inline-block h-0.5 w-3 rounded" style={{ background: COLOR }} />
              <span className="font-bold">
                {hovered.projected ? `~${Math.round(hovered.value)}` : hovered.value} מתוך {total}
              </span>
            </p>
            <p className="text-xs text-muted">
              {label(hover)}
              {hover === todayMs ? " (היום)" : ""}
              {hovered.projected ? " · צפי לפי הקצב" : ""}
            </p>
          </div>
        ) : null}
      </div>

      <details className="text-sm">
        <summary className="w-fit cursor-pointer text-muted hover:text-ink">הצגה כטבלה</summary>
        <table className="mt-2 w-full max-w-sm text-sm">
          <thead>
            <tr className="text-muted">
              <th className="py-1 text-start font-medium">תאריך</th>
              <th className="py-1 text-start font-medium">טפסים שאושרו (מצטבר)</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {series
              .filter((p, i) => i === 0 || p.approved !== series[i - 1].approved)
              .map((p) => (
                <tr key={p.date} className="border-t border-line">
                  <td className="py-1">{label(t(p.date))}</td>
                  <td className="py-1">
                    {p.approved} / {total}
                  </td>
                </tr>
              ))}
            {showProjection && eta ? (
              <tr className="border-t border-line text-muted">
                <td className="py-1">{label(eta)} (צפי)</td>
                <td className="py-1">
                  {total} / {total}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </details>
    </div>
  );
}
