"use client";

import { useState, useTransition } from "react";
import { deleteBankAccount, saveBankAccount } from "@/lib/actions";
import { CURRENCIES, type Currency } from "@/lib/money";
import type { BankAccount, BankField } from "@/lib/types";
import { ActionButton } from "./ActionButton";
import { ErrorMessage, Field, TextField } from "./ui";

type Draft = Omit<BankAccount, "id"> & { id: number | null };

const COMMON_FIELDS: Record<Currency, string[]> = {
  USD: ["Bank name", "Bank address", "Routing (ABA)", "Account number", "Account type", "Beneficiary name"],
  EUR: ["Bank name", "Bank address", "IBAN", "BIC", "Beneficiary name"],
};

const blank = (currency: Currency): Draft => ({
  id: null,
  name: "",
  currency,
  heading: `Bank credentials for ${currency}`,
  fields: COMMON_FIELDS[currency].map((label) => ({ label, value: "" })),
});

function Editor({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const setField = (index: number, change: Partial<BankField>) =>
    setDraft({ ...draft, fields: draft.fields.map((field, i) => (i === index ? { ...field, ...change } : field)) });
  const setCurrency = (currency: Currency) => {
    const untouched = draft.id === null && draft.fields.every((field) => field.value === "");
    setDraft(untouched ? { ...blank(currency), name: draft.name } : { ...draft, currency });
  };
  const save = () =>
    startTransition(async () => {
      const { id, ...input } = draft;
      const result = await saveBankAccount(id, { ...input, fields: input.fields.filter((field) => field.value.trim() !== "") });
      if (result.error) setError(result.error);
      else onClose();
    });

  return (
    <form className="space-y-4 rounded-md bg-panel p-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextField label="Account name" hint="Shown only in this app." required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        <Field label="Currency">
          <select className="field" value={draft.currency} onChange={(event) => setCurrency(event.target.value as Currency)}>
            {CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
          </select>
        </Field>
        <TextField label="Heading on the invoice" required value={draft.heading} onChange={(event) => setDraft({ ...draft, heading: event.target.value })} />
      </div>
      <div className="space-y-2">
        <p className="label">Fields</p>
        {draft.fields.map((field, index) => (
          <div key={index} className="grid grid-cols-[1fr_2fr_auto] gap-2">
            <input className="field" aria-label={`Label of field ${index + 1}`} placeholder="Label" value={field.label} onChange={(event) => setField(index, { label: event.target.value })} />
            <input className="field" aria-label={field.label || `Value of field ${index + 1}`} placeholder="Value" value={field.value} onChange={(event) => setField(index, { value: event.target.value })} />
            <button type="button" className="btn btn-danger px-2.5" aria-label={`Remove field ${index + 1}`} onClick={() => setDraft({ ...draft, fields: draft.fields.filter((_, i) => i !== index) })}>✕</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setDraft({ ...draft, fields: [...draft.fields, { label: "", value: "" }] })}>Add field</button>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={pending}>Save account</button>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

export function BankAccounts({ accounts }: { accounts: BankAccount[] }) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  return (
    <section className="card space-y-4">
      <div className="flex items-center justify-between">
        <h2>Bank accounts</h2>
        {editing === null && <button type="button" className="btn" onClick={() => setEditing("new")}>Add account</button>}
      </div>
      {editing === "new" && <Editor initial={blank("USD")} onClose={() => setEditing(null)} />}
      {accounts.map((account) =>
        editing === account.id ? (
          <Editor key={account.id} initial={account} onClose={() => setEditing(null)} />
        ) : (
          <div key={account.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-line pt-4">
            <div className="text-sm">
              <p className="font-bold">{account.name} <span className="font-normal text-muted">{account.currency}</span></p>
              {account.fields.map((field, index) => <p key={index} className="text-muted">{field.label}: {field.value}</p>)}
            </div>
            {editing === null && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn" onClick={() => setEditing(account.id)}>Edit</button>
                <ActionButton className="btn btn-danger" confirm="Delete this account?" action={deleteBankAccount.bind(null, account.id)}>Delete</ActionButton>
              </div>
            )}
          </div>
        ),
      )}
      {accounts.length === 0 && editing === null && <p className="text-sm text-muted">No bank accounts yet.</p>}
    </section>
  );
}
