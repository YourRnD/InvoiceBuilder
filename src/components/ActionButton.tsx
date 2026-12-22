"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { FormState } from "@/lib/actions";
import { ErrorMessage } from "./ui";

interface Props {
  action: () => Promise<FormState | void>;
  /** When set, the button asks for a second click before it runs. */
  confirm?: string;
  className?: string;
  /** Says what the button does when its text is not enough on its own. */
  label?: string;
  children: ReactNode;
}

export function ActionButton({ action, confirm, className = "btn", label, children }: Props) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const result = await action();
      setError(result?.error);
      setAsking(false);
    });

  if (asking) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 rounded-md bg-panel px-2 py-1 text-sm">
        {confirm}
        <button type="button" className={className} disabled={pending} onClick={run}>
          Yes
        </button>
        <button type="button" className="btn" disabled={pending} onClick={() => setAsking(false)}>
          No
        </button>
      </span>
    );
  }
  return (
    <>
      <button type="button" className={className} aria-label={label} disabled={pending} onClick={() => (confirm ? setAsking(true) : run())}>
        {children}
      </button>
      <ErrorMessage>{error}</ErrorMessage>
    </>
  );
}
