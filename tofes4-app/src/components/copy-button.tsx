"use client";

import { useState } from "react";
import { Button } from "./ui";

export function CopyButton({ text, label = "העתקה", size = "sm" }: { text: string; label?: string; size?: "sm" | "md" }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size={size}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          window.prompt("העתיקו את הטקסט:", text);
        }
      }}
    >
      {copied ? "הועתק" : label}
    </Button>
  );
}
