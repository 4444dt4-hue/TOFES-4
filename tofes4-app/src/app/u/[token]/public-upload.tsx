"use client";

import { useState } from "react";
import { FileUploader } from "@/components/file-uploader";
import { Button, Textarea } from "@/components/ui";

export function PublicUpload({ token }: { token: string }) {
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const base = `/api/public/${token}/upload`;

  if (uploaded.length) {
    return (
      <div className="flex flex-col items-center gap-4 text-center" role="status">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-2xl text-success" aria-hidden>
          ✓
        </div>
        <div>
          <p className="text-lg font-bold">תודה! הקובץ התקבל</p>
          <ul className="mt-2 text-sm text-muted">
            {uploaded.map((name, i) => (
              <li key={`${name}-${i}`}>{name}</li>
            ))}
          </ul>
        </div>
        <Button variant="outline" onClick={() => setUploaded([])}>
          העלאת קובץ נוסף
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <FileUploader
        large
        endpoints={{ init: base, complete: `${base}/complete`, proxy: `${base}/proxy` }}
        buttonLabel="בחירת הטופס החתום"
        hint="PDF או צילום ברור של הטופס (עד 25MB)"
        note={note}
        onUploaded={(name) => setUploaded((list) => [...list, name])}
      />
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">הערה (לא חובה)</span>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className="min-h-16" />
      </label>
    </div>
  );
}
