"use client";

import { useState, useTransition } from "react";
import { syncInboxNow } from "@/app/actions/settings";
import { Button } from "./ui";

export function SyncInboxButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await syncInboxNow();
            setMessage({ ok: r.ok, text: r.message });
          })
        }
      >
        {pending ? "בודק..." : "בדיקת המייל עכשיו"}
      </Button>
      {message ? <span className={message.ok ? "text-sm text-success" : "text-sm text-danger"}>{message.text}</span> : null}
    </div>
  );
}
