"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveInvoice } from "@/lib/actions";
import { addDays, daysBetween, isDate } from "@/lib/dates";
import {
  CURRENCIES, formatAmount, formatMoney, formatNumber, formatQuantity, invoiceTotals, lineTotal, parseMoney, parseQuantity, type Currency,
} from "@/lib/money";
import type { BankAccount, Client, InvoiceInput } from "@/lib/types";
import { ErrorMessage, Field, TextArea, TextField } from "./ui";

interface DraftLine {
  key: number;
  name: string;
  description: string;
  quantity: string;
  price: string;
}

interface Props {
  id: number | null;
  clients: Client[];
  bankAccounts: BankAccount[];
  initial: InvoiceInput;
}

let lastKey = 0;
const emptyLine = (): DraftLine => ({ key: ++lastKey, name: "", description: "", quantity: "1", price: "" });

const isBlank = (line: DraftLine) => !line.name.trim() && !line.description.trim() && !line.price.trim();

function totalOf(line: DraftLine): number | null {
  const quantity = parseQuantity(line.quantity);
  const price = parseMoney(line.price);
  return quantity === null || price === null ? null : lineTotal(quantity, price);
}

export function InvoiceEditor({ id, clients, bankAccounts, initial }: Props) {
  const [form, setForm] = useState(initial);
  const [number, setNumber] = useState(formatNumber(initial.number));
  const [lines, setLines] = useState<DraftLine[]>(() =>
    initial.lines.length === 0
      ? [emptyLine()]
      : initial.lines.map((line) => ({
          key: ++lastKey,
          name: line.name,
          description: line.description,
          quantity: formatQuantity(line.quantityMilli),
          price: formatAmount(line.unitPriceCents),
        })),
  );
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const update = (change: Partial<InvoiceInput>) => setForm((current) => ({ ...current, ...change }));
  const updateLine = (key: number, change: Partial<DraftLine>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...change } : line)));
  const moveLine = (index: number, by: number) =>
    setLines((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  // Bank accounts belong to one currency, so changing the currency clears the selection.
  const setCurrency = (currency: Currency) => update({ currency, bankAccountIds: currency === form.currency ? form.bankAccountIds : [] });
  const setClient = (clientId: number) => {
    update({ clientId, additionalInfo: null });
    const client = clients.find((item) => item.id === clientId);
    if (client) setCurrency(client.currency);
  };
  // The due date moves with the issue date, so the payment term stays the same.
  const setIssueDate = (issueDate: string) =>
    update({
      issueDate,
      dueDate:
        isDate(issueDate) && isDate(form.issueDate) && isDate(form.dueDate)
          ? addDays(issueDate, daysBetween(form.issueDate, form.dueDate))
          : form.dueDate,
    });

  const client = clients.find((item) => item.id === form.clientId);
  const accounts = bankAccounts.filter((account) => account.currency === form.currency);
  const totals = invoiceTotals(lines.map((line) => totalOf(line) ?? 0), 0);
  const money = (cents: number) => formatMoney(cents, form.currency);

  const save = () => {
    const filled = lines.filter((line) => !isBlank(line));
    const invalid = filled.findIndex((line) => !line.name.trim() || !parseQuantity(line.quantity) || parseMoney(line.price) === null);
    if (invalid >= 0) {
      setError(`Line ${invalid + 1} needs a name, a quantity above 0 (up to 3 decimals) and a unit price (up to 2 decimals).`);
      return;
    }
    if (!/^\d{1,6}$/.test(number.trim())) {
      setError("The invoice number must contain digits only.");
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await saveInvoice(id, {
        ...form,
        number: Number(number),
        lines: filled.map((line) => ({
          name: line.name,
          description: line.description,
          quantityMilli: parseQuantity(line.quantity)!,
          unitPriceCents: parseMoney(line.price)!,
        })),
      });
      setError(result?.error);
    });
  };

  return (
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <section className="card grid gap-4 md:grid-cols-6">
        <Field label="Client" className="md:col-span-4">
          <select className="field" required value={form.clientId || ""} onChange={(event) => setClient(Number(event.target.value))}>
            <option value="" disabled>Choose a client</option>
            {clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Currency" className="md:col-span-2">
          <select className="field" value={form.currency} onChange={(event) => setCurrency(event.target.value as Currency)}>
            {CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
          </select>
        </Field>
        <TextField className="md:col-span-2" label="Invoice number" inputMode="numeric" required value={number} onChange={(event) => setNumber(event.target.value)} />
        <TextField className="md:col-span-2" label="Issue date" type="date" required value={form.issueDate} onChange={(event) => setIssueDate(event.target.value)} />
        <TextField className="md:col-span-2" label="Due date" type="date" required value={form.dueDate} onChange={(event) => update({ dueDate: event.target.value })} />
      </section>

      <section className="card">
        <h2 className="mb-3">Products and services</h2>
        <div aria-hidden className="mb-2 hidden gap-3 text-xs font-bold text-muted md:grid md:grid-cols-[1fr_6rem_8rem_8rem_7.75rem]">
          <span>Name and description</span>
          <span className="text-right">Quantity</span>
          <span className="text-right">Unit price</span>
          <span className="text-right">Total</span>
        </div>
        <div className="space-y-4">
          {lines.map((line, index) => {
            const total = totalOf(line);
            const label = (text: string) => `${text}, line ${index + 1}`;
            return (
              <div key={line.key} className="grid items-start gap-3 border-b border-line pb-4 md:grid-cols-[1fr_6rem_8rem_8rem_7.75rem]">
                <div className="space-y-2">
                  <input className="field font-bold" placeholder="Product or service name" aria-label={label("Name")} value={line.name} onChange={(event) => updateLine(line.key, { name: event.target.value })} />
                  <textarea className="field" rows={1} placeholder="Description (optional)" aria-label={label("Description")} value={line.description} onChange={(event) => updateLine(line.key, { description: event.target.value })} />
                </div>
                <input className="field text-right" inputMode="decimal" placeholder="Quantity" aria-label={label("Quantity")} value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} />
                <input className="field text-right" inputMode="decimal" placeholder="Unit price" aria-label={label("Unit price")} value={line.price} onChange={(event) => updateLine(line.key, { price: event.target.value })} />
                <output className="py-2 text-right text-sm tabular-nums" aria-label={label("Total")}>{total === null ? "–" : money(total)}</output>
                <div className="flex gap-1">
                  <button type="button" className="btn px-2.5" aria-label={label("Move up")} disabled={index === 0} onClick={() => moveLine(index, -1)}>↑</button>
                  <button type="button" className="btn px-2.5" aria-label={label("Move down")} disabled={index === lines.length - 1} onClick={() => moveLine(index, 1)}>↓</button>
                  <button type="button" className="btn btn-danger px-2.5" aria-label={label("Remove")} onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}>✕</button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <button type="button" className="btn" onClick={() => setLines((current) => [...current, emptyLine()])}>Add line</button>
          <dl className="grid w-64 grid-cols-2 gap-y-1 text-sm tabular-nums">
            <dt>Subtotal</dt><dd className="text-right">{money(totals.subtotal)}</dd>
            <dt>Tax (0%)</dt><dd className="text-right">{money(totals.tax)}</dd>
            <dt className="font-bold">Total</dt><dd className="text-right font-bold">{money(totals.total)}</dd>
          </dl>
        </div>
      </section>

      <section className="card grid gap-5 md:grid-cols-2">
        <fieldset>
          <legend className="label">Bank details on the invoice (optional)</legend>
          {accounts.map((account) => (
            <label key={account.id} className="flex items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                checked={form.bankAccountIds.includes(account.id)}
                onChange={(event) =>
                  update({
                    bankAccountIds: event.target.checked
                      ? [...form.bankAccountIds, account.id]
                      : form.bankAccountIds.filter((item) => item !== account.id),
                  })
                }
              />
              {account.name}
            </label>
          ))}
          {accounts.length === 0 && (
            <p className="text-sm text-muted">No {form.currency} accounts. Add one on the <Link className="link" href="/company">Company</Link> page.</p>
          )}
        </fieldset>
        <TextArea label="Terms" value={form.terms} onChange={(event) => update({ terms: event.target.value })} />
        <TextArea
          label="Additional info"
          hint="Printed under the client's details. Starts with the text saved on the client; a change here affects this invoice only."
          value={form.additionalInfo ?? client?.additionalInfo ?? ""}
          onChange={(event) => update({ additionalInfo: event.target.value === client?.additionalInfo ? null : event.target.value })}
        />
      </section>

      <ErrorMessage>{error}</ErrorMessage>
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save draft"}</button>
        <Link className="btn" href={id === null ? "/invoices" : `/invoices/${id}`}>Cancel</Link>
      </div>
    </form>
  );
}
