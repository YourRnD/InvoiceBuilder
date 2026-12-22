"use client";

import { useState } from "react";
import { setInvoiceStatus } from "@/lib/actions";
import { today } from "@/lib/dates";
import type { Status } from "@/lib/types";
import { ActionButton } from "./ActionButton";

export function StatusActions({ id, status }: { id: number; status: Status }) {
  const [paidDate, setPaidDate] = useState(today);
  const to = (next: Status, date: string | null = null) => () => setInvoiceStatus(id, next, date);

  if (status === "draft") {
    return <ActionButton className="btn btn-primary" action={to("issued")}>Mark as issued</ActionButton>;
  }
  if (status === "issued") {
    return (
      <>
        <span className="inline-flex flex-wrap items-center gap-2">
          <label className="text-sm" htmlFor="paid-date">Payment date</label>
          <input id="paid-date" className="field w-auto" type="date" value={paidDate} suppressHydrationWarning onChange={(event) => setPaidDate(event.target.value)} />
          <ActionButton className="btn btn-primary" action={to("paid", paidDate)}>Mark as paid</ActionButton>
        </span>
        <ActionButton action={to("draft")}>Back to draft</ActionButton>
        <ActionButton className="btn btn-danger" confirm="Cancel this invoice?" action={to("cancelled")}>Cancel invoice</ActionButton>
      </>
    );
  }
  return (
    <>
      <ActionButton confirm="Move this invoice back to Issued?" action={to("issued")}>Back to issued</ActionButton>
      {status === "paid" && (
        <ActionButton className="btn btn-danger" confirm="Cancel this paid invoice?" action={to("cancelled")}>Cancel invoice</ActionButton>
      )}
    </>
  );
}
