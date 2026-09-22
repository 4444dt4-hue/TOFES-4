"use client";

import { useId, useRef, useState } from "react";
import { ACCEPT_ATTRIBUTE } from "@/lib/file-types";
import { Button, cn, ProgressBar } from "./ui";

export interface UploadEndpoints {
  init: string;
  complete: string;
  proxy: string;
}

type InitResponse =
  | { ok: true; mode: "direct"; uploadUrl: string; key: string; proxyLimit: number }
  | { ok: true; mode: "proxy"; proxyLimit: number }
  | { ok: false; error: string };

const MAX_BYTES = 25 * 1024 * 1024;

function xhrPut(
  url: string,
  body: Blob | FormData,
  headers: Record<string, string>,
  onProgress: (fraction: number) => void,
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(body);
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await res.json().catch(() => ({ ok: false, error: "שגיאה בשרת" }))) as T;
}

export async function uploadFile(
  file: File,
  endpoints: UploadEndpoints,
  onProgress: (fraction: number) => void,
  note = "",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const meta = { fileName: file.name, contentType: file.type || "application/octet-stream", size: file.size };
  const init = await postJson<InitResponse>(endpoints.init, meta);
  if (!init.ok) return init;

  if (init.mode === "direct") {
    try {
      // Same request the Supabase client library makes for signed upload URLs.
      const form = new FormData();
      form.append("cacheControl", "3600");
      form.append("", file);
      const res = await xhrPut(init.uploadUrl, form, { "x-upsert": "false" }, onProgress);
      if (res.status >= 200 && res.status < 300) {
        const done = await postJson<{ ok: true } | { ok: false; error: string }>(endpoints.complete, {
          ...meta,
          key: init.key,
          note,
        });
        if (done.ok) return done;
        if (file.size > init.proxyLimit) return done;
      } else if (file.size > init.proxyLimit) {
        return { ok: false, error: "ההעלאה נכשלה, נסו שוב" };
      }
    } catch {
      if (file.size > init.proxyLimit) return { ok: false, error: "ההעלאה נכשלה, בדקו את החיבור ונסו שוב" };
    }
  }

  if (file.size > init.proxyLimit) return { ok: false, error: "הקובץ גדול מדי" };
  const url = `${endpoints.proxy}?fileName=${encodeURIComponent(file.name)}${note ? `&note=${encodeURIComponent(note)}` : ""}`;
  try {
    const res = await xhrPut(url, file, { "Content-Type": meta.contentType }, onProgress);
    const data = JSON.parse(res.text || "{}") as { ok?: boolean; error?: string };
    if (res.status >= 200 && res.status < 300 && data.ok) return { ok: true };
    return { ok: false, error: data.error ?? "ההעלאה נכשלה" };
  } catch {
    return { ok: false, error: "ההעלאה נכשלה, בדקו את החיבור ונסו שוב" };
  }
}

/** File picker with drag & drop, progress and error handling. */
export function FileUploader({
  endpoints,
  buttonLabel = "בחירת קובץ",
  hint,
  onUploaded,
  large = false,
  note,
}: {
  endpoints: UploadEndpoints;
  buttonLabel?: string;
  hint?: string;
  onUploaded?: (fileName: string) => void;
  large?: boolean;
  note?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function handle(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > MAX_BYTES) {
      setError("הקובץ גדול מדי (עד 25MB)");
      return;
    }
    setProgress(0);
    const result = await uploadFile(file, endpoints, setProgress, note);
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onUploaded?.(file.name);
  }

  const busy = progress !== null;
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void handle(e.dataTransfer.files?.[0]);
      }}
      className={cn(
        "flex flex-col gap-3 rounded-xl border-2 border-dashed p-4 transition-colors",
        large && "items-center p-8 text-center",
        dragging ? "border-primary bg-primary-soft/40" : "border-line",
      )}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        onChange={(e) => void handle(e.target.files?.[0])}
        disabled={busy}
      />
      <div className={cn("flex flex-wrap items-center gap-3", large && "flex-col")}>
        <Button
          variant={large ? "primary" : "outline"}
          size={large ? "lg" : "sm"}
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? "מעלה..." : buttonLabel}
        </Button>
        {hint ? <span className="text-sm text-muted">{hint}</span> : null}
      </div>
      {busy ? <ProgressBar value={Math.round((progress ?? 0) * 100)} label="התקדמות ההעלאה" /> : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
