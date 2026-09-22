"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileUploader } from "./file-uploader";

/** Owner upload (form file / signed form) that refreshes the page when done. */
export function RefreshingUploader({
  consultantId,
  purpose,
  buttonLabel,
  hint,
}: {
  consultantId: string;
  purpose: "form" | "signed";
  buttonLabel: string;
  hint?: string;
}) {
  const router = useRouter();
  const [done, setDone] = useState<string | null>(null);
  const base = `/api/consultants/${consultantId}/uploads/${purpose}`;
  return (
    <div className="flex flex-col gap-2">
      <FileUploader
        endpoints={{ init: base, complete: `${base}/complete`, proxy: `${base}/proxy` }}
        buttonLabel={buttonLabel}
        hint={hint}
        onUploaded={(name) => {
          setDone(name);
          router.refresh();
        }}
      />
      {done ? <p className="text-sm text-success">הקובץ {done} הועלה</p> : null}
    </div>
  );
}
