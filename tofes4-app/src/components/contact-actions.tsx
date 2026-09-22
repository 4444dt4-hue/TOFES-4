"use client";

import { useState } from "react";
import { inspectorText } from "@/lib/messages";
import { isWhatsAppCapable, mailtoLink, telLink, waLink } from "@/lib/phone";
import { ConfirmDialog } from "./confirm-dialog";
import { Button, buttonClass, Select, Textarea } from "./ui";

export interface ProjectContext {
  id: string;
  name: string;
  address: string;
  permitNumber: string;
}

/** Call / WhatsApp / email buttons for an authority employee, with an editable starting message. */
export function ContactActions({
  name,
  phone,
  mobile,
  email,
  projects,
  defaultProjectId,
  senderName,
}: {
  name: string;
  phone: string;
  mobile: string;
  email: string;
  projects: ProjectContext[];
  defaultProjectId?: string;
  senderName: string;
}) {
  const waNumber = [mobile, phone].find((n) => n && isWhatsAppCapable(n)) ?? "";
  const callNumber = mobile || phone;
  const [channel, setChannel] = useState<"whatsapp" | "email" | null>(null);
  const [projectId, setProjectId] = useState(defaultProjectId ?? projects[0]?.id ?? "");
  const [text, setText] = useState("");

  const open = (c: "whatsapp" | "email") => {
    const p = projects.find((x) => x.id === projectId);
    setText(inspectorText({ contactName: name, projectName: p?.name, projectAddress: p?.address, permitNumber: p?.permitNumber, senderName }));
    setChannel(c);
  };

  const link =
    channel === "whatsapp"
      ? waLink(waNumber, text)
      : channel === "email"
        ? mailtoLink(email, "טופס 4" + (projects.find((x) => x.id === projectId) ? ` - ${projects.find((x) => x.id === projectId)?.name}` : ""), text)
        : "";

  return (
    <div className="flex flex-wrap gap-2">
      {callNumber ? (
        <a href={telLink(callNumber)} className={buttonClass("outline", "sm")}>
          חיוג
        </a>
      ) : null}
      {waNumber ? (
        <Button size="sm" variant="whatsapp" onClick={() => open("whatsapp")}>
          וואטסאפ
        </Button>
      ) : null}
      {email ? (
        <Button size="sm" variant="outline" onClick={() => open("email")}>
          מייל
        </Button>
      ) : null}
      <ConfirmDialog
        open={channel !== null}
        title={channel === "whatsapp" ? `הודעת וואטסאפ ל${name || "איש הקשר"}` : `מייל ל${name || "איש הקשר"}`}
        confirmLabel={channel === "whatsapp" ? "פתיחה בוואטסאפ" : "פתיחה במייל"}
        onClose={() => setChannel(null)}
        onConfirm={() => {
          window.open(link, "_blank", "noopener,noreferrer");
          setChannel(null);
        }}
      >
        <div className="flex flex-col gap-3">
          {projects.length ? (
            <label className="flex flex-col gap-1 text-sm text-ink">
              בעניין הפרויקט
              <Select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  const p = projects.find((x) => x.id === e.target.value);
                  setText(inspectorText({ contactName: name, projectName: p?.name, projectAddress: p?.address, permitNumber: p?.permitNumber, senderName }));
                }}
              >
                <option value="">ללא פרויקט</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </label>
          ) : null}
          <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-40 text-ink" aria-label="נוסח ההודעה" />
        </div>
      </ConfirmDialog>
    </div>
  );
}
