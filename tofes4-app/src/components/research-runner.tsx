"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProgressBar } from "./ui";

interface StepResponse {
  status?: "running" | "done" | "error" | "approved" | "discarded";
  progress?: string[];
  error?: string | null;
  busy?: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Drives a research run: calls the step endpoint again and again while the run is
 * in progress, and shows what Claude is reading. Refreshes the page when it ends.
 */
export function ResearchRunner({ runId, initialProgress }: { runId: string; initialProgress: string[] }) {
  const router = useRouter();
  const [progress, setProgress] = useState(initialProgress);
  const [problem, setProblem] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  useEffect(() => {
    let cancelled = false;
    let failures = 0;
    (async () => {
      while (!cancelled) {
        let data: StepResponse;
        try {
          const res = await fetch(`/api/research/${runId}/step`, { method: "POST" });
          data = (await res.json()) as StepResponse;
          if (!res.ok && !data.status) throw new Error(data.error ?? `HTTP ${res.status}`);
          failures = 0;
          setProblem(null);
        } catch {
          // A step can be cut off by the host's time limit; the next call picks it up again.
          failures++;
          setProblem(failures > 2 ? "יש בעיה בחיבור לשרת, ממשיך לנסות..." : null);
          await sleep(Math.min(30_000, 3_000 * failures));
          continue;
        }
        if (cancelled) return;
        if (data.progress) setProgress(data.progress);
        if (data.status && data.status !== "running") {
          router.refresh();
          return;
        }
        if (data.busy) await sleep(4_000);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [runId, router]);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [progress]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
        </span>
        <p className="font-medium">Claude סורק את אתר הרשות...</p>
        <span className="text-sm text-muted tabular-nums">
          {minutes}:{seconds}
        </span>
      </div>
      <ProgressBar value={Math.min(95, progress.length * 3)} label="התקדמות הסריקה" />
      <p className="text-sm text-muted">
        הסריקה נמשכת בדרך כלל כמה דקות. השאירו את הדף פתוח. אם תסגרו אותו, הסריקה תמשיך כשתחזרו אליו.
      </p>
      {problem ? <p className="text-sm text-warning">{problem}</p> : null}
      <ol ref={listRef} className="flex max-h-72 flex-col gap-1 overflow-y-auto rounded-xl bg-gray-50 p-3 text-sm">
        {progress.map((line, i) => (
          <li key={i} className="break-all text-muted">
            {line}
          </li>
        ))}
      </ol>
    </div>
  );
}
