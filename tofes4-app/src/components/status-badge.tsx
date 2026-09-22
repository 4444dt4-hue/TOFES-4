import { DISPLAY_STATUS_LABEL, type DisplayStatus } from "@/lib/progress";
import { Badge, type Tone } from "./ui";

const TONE: Record<DisplayStatus, Tone> = {
  checklist: "neutral",
  ready: "primary",
  sent: "info",
  overdue: "danger",
  received: "warning",
  approved: "success",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return <Badge tone={TONE[status]}>{DISPLAY_STATUS_LABEL[status]}</Badge>;
}
