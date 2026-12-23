import type { ComponentProps, ReactNode } from "react";
import { STATUS_LABELS } from "@/lib/status";
import type { DisplayStatus } from "@/lib/types";

const STATUS_STYLES: Record<DisplayStatus, string> = {
  draft: "bg-slate-200 text-slate-700",
  issued: "bg-sky-100 text-sky-800",
  overdue: "bg-red-100 text-red-800",
  paid: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-stone-100 text-stone-600 line-through",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${STATUS_STYLES[status]}`}>{STATUS_LABELS[status]}</span>;
}

export function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="flex items-center gap-3">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const TextField = ({ label, hint, className, ...props }: { label: string; hint?: string } & ComponentProps<"input">) => (
  <Field label={label} hint={hint} className={className}>
    <input className="field" {...props} />
  </Field>
);

export const TextArea = ({ label, hint, className, ...props }: { label: string; hint?: string } & ComponentProps<"textarea">) => (
  <Field label={label} hint={hint} className={className}>
    <textarea className="field" rows={3} {...props} />
  </Field>
);

/** A text area that is always as tall as its text. */
export const GrowingTextArea = ({ className, ...props }: ComponentProps<"textarea">) => (
  <div className="growing">
    <textarea className={className} rows={1} {...props} />
    <div aria-hidden className={className}>{props.value || props.placeholder}{" "}</div>
  </div>
);

export function ErrorMessage({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  );
}
