import type { DisplayStatus, Status } from "./types";

export const TRANSITIONS: Record<Status, readonly Status[]> = {
  draft: ["issued"],
  issued: ["paid", "cancelled", "draft"],
  paid: ["cancelled", "issued"],
  cancelled: ["issued"],
};

export const DISPLAY_STATUSES: readonly DisplayStatus[] = ["draft", "issued", "overdue", "paid", "cancelled"];

export const STATUS_LABELS: Record<DisplayStatus, string> = {
  draft: "Draft",
  issued: "Issued",
  overdue: "Overdue",
  paid: "Paid",
  cancelled: "Cancelled",
};

export function displayStatus(status: Status, dueDate: string, today: string): DisplayStatus {
  return status === "issued" && dueDate < today ? "overdue" : status;
}
