"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveInvoice } from "@/lib/actions";
import { addDays, daysBetween, isDate } from "@/lib/dates";
import {
  CURRENCIES, formatAmount, formatMoney, formatNumber, formatQuantity, invoiceTotals, lineTotal, parseMoney, parseQuantity, type Currency,
} from "@/lib/money";
import type { BankAccount, Client, InvoiceInput, Sender } from "@/lib/types";
import { ErrorMessage, GrowingTextArea } from "./ui";

interface DraftLine {
  key: number;
  name: string;
  description: string;
  quantity: string;
  price: string;
}

interface Props {
  id: number | null;
  sender: Sender;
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

/** Printed text the form shows but does not edit. */
function Printed({ values }: { values: string[] }) {
  return values.filter((value) => value.trim() !== "").map((value, index) => <p key={index} className="whitespace-pre-line">{value}</p>);
}

/** The form follows the PDF layout in src/pdf/InvoicePdf.tsx at 96 dpi, so 1 pt there is 1.33 px here. */
export function InvoiceEditor({ id, sender, clients, bankAccounts, initial }: Props) {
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

  const symbol = formatMoney(0, form.currency).split(" ")[0];
  const banks = form.bankAccountIds.flatMap((bankId) => accounts.find((account) => account.id === bankId) ?? []);

  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }}>
      <div className="card z-10 mx-auto mb-5 max-w-[794px] space-y-3 py-3 shadow-sm md:sticky md:top-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex items-center gap-2 text-sm font-bold">
            Currency
            <select className="field w-auto font-normal" value={form.currency} onChange={(event) => setCurrency(event.target.value as Currency)}>
              {CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
            </select>
          </label>
          <fieldset className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <legend className="float-left font-bold">Bank details</legend>
            {accounts.map((account) => (
              <label key={account.id} className="flex items-center gap-1.5">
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
              <span className="text-muted">No {form.currency} accounts. Add one on the <Link className="link" href="/company">Company</Link> page.</span>
            )}
          </fieldset>
          <div className="flex gap-2">
            <Link className="btn" href={id === null ? "/invoices" : `/invoices/${id}`}>Cancel</Link>
            <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save draft"}</button>
          </div>
        </div>
        <ErrorMessage>{error}</ErrorMessage>
      </div>

      <div className="paper">
        <header className="flex flex-wrap items-start justify-between gap-4 md:min-h-[83px]">
          <div className="flex h-20 items-center gap-2 text-[20px]">
            {/* eslint-disable-next-line @next/next/no-img-element -- served from the local database */}
            {sender.logoId && <img src={`/logo/${sender.logoId}`} alt="" className="h-[60px] w-[54px] object-contain" />}
            {sender.name}
          </div>
          <div className="ml-auto flex flex-col items-end gap-1 text-xs text-[#4f575e]">
            <label className="flex items-center gap-2 text-[32px] leading-tight text-ink">
              Invoice:
              <input className="paper-field text-right" style={{ width: `calc(${Math.max(4, number.length)}ch + 12px)` }} aria-label="Invoice number" inputMode="numeric" required value={number} onChange={(event) => setNumber(event.target.value)} />
            </label>
            <label className="flex items-center gap-1">
              Issued on:
              <input className="paper-field w-32" aria-label="Issue date" type="date" required value={form.issueDate} onChange={(event) => setIssueDate(event.target.value)} />
            </label>
            <label className="flex items-center gap-1">
              Due by:
              <input className="paper-field w-32" aria-label="Due date" type="date" required value={form.dueDate} onChange={(event) => update({ dueDate: event.target.value })} />
            </label>
          </div>
        </header>

        <div className="mt-6 mb-10 grid gap-6 leading-[21px] md:grid-cols-[376px_1fr] md:gap-0">
          <div>
            <p className="font-bold">From</p>
            <Printed values={[sender.name, sender.address, sender.country]} />
            <div className="mt-1"><Printed values={[sender.email, sender.website]} /></div>
          </div>
          <div>
            <p className="font-bold">To</p>
            <select className="paper-field paper-flush" aria-label="Client" required value={form.clientId || ""} onChange={(event) => setClient(Number(event.target.value))}>
              <option value="" disabled>Choose a client</option>
              {clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            {client && (
              <>
                <Printed values={[client.contact, client.address, client.city, client.country]} />
                <div className="mt-1"><Printed values={[client.email, client.phone]} /></div>
              </>
            )}
            <GrowingTextArea
              className="paper-field paper-flush"
              aria-label="Additional info"
              title="Starts with the text saved on the client. A change here affects this invoice only."
              placeholder="Additional info (optional)"
              value={form.additionalInfo ?? client?.additionalInfo ?? ""}
              onChange={(event) => update({ additionalInfo: event.target.value === client?.additionalInfo ? null : event.target.value })}
            />
          </div>
        </div>

        <div aria-hidden className="paper-row h-12 items-center rounded-t bg-line text-xs font-bold text-[#4f575e] max-md:hidden">
          <span className="pl-1">Product</span>
          <span className="pr-1.5 text-right">Quantity</span>
          <span className="pr-1.5 text-right">Unit Price</span>
          <span className="text-right">Tax</span>
          <span className="text-right">Total</span>
        </div>
        {lines.map((line, index) => {
          const total = totalOf(line);
          const label = (text: string) => `${text}, line ${index + 1}`;
          return (
            <div key={line.key} className="paper-row relative items-center border-b border-line py-3">
              <div className="space-y-0.5 max-md:col-span-3 md:pr-3">
                <input className="paper-field font-bold" placeholder="Product or service name" aria-label={label("Name")} value={line.name} onChange={(event) => updateLine(line.key, { name: event.target.value })} />
                <GrowingTextArea className="paper-field text-xs text-[#4f575e]" placeholder="Description (optional)" aria-label={label("Description")} value={line.description} onChange={(event) => updateLine(line.key, { description: event.target.value })} />
              </div>
              <input className="paper-field text-right" inputMode="decimal" placeholder="Qty" aria-label={label("Quantity")} value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} />
              <div className="flex items-center gap-1 md:pl-3">
                <span aria-hidden>{symbol}</span>
                <input className="paper-field text-right" inputMode="decimal" placeholder="0.00" aria-label={label("Unit price")} value={line.price} onChange={(event) => updateLine(line.key, { price: event.target.value })} />
              </div>
              <span className="max-md:hidden" />
              <output className="text-right whitespace-nowrap tabular-nums" aria-label={label("Total")}>{total === null ? "–" : money(total)}</output>
              <div className="paper-tools">
                <button type="button" aria-label={label("Move up")} title="Move up" disabled={index === 0} onClick={() => moveLine(index, -1)}>↑</button>
                <button type="button" aria-label={label("Move down")} title="Move down" disabled={index === lines.length - 1} onClick={() => moveLine(index, 1)}>↓</button>
                <button type="button" className="text-red-700" aria-label={label("Remove")} title="Remove line" onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}>✕</button>
              </div>
            </div>
          );
        })}

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <button type="button" className="btn" onClick={() => setLines((current) => [...current, emptyLine()])}>Add line</button>
          <div className="ml-auto w-[235px]">
            <p className="mb-1 flex h-[46px] items-center justify-between rounded bg-line px-2 text-base font-bold text-[#4f575e]">
              <svg aria-hidden width="32" height="24" viewBox="0 0 24 18" fill="currentColor">
                <path d="M0 0h1.5v16.5H24V18H0zM4.5 9h3v6h-3zM9 3h3v12H9zM13.5 6h3v9h-3zM18 1.5h3V15h-3z" />
              </svg>
              Invoice Summary
            </p>
            <dl className="grid grid-cols-2 leading-[25px] tabular-nums">
              <dt>Subtotal</dt><dd className="text-right">{money(totals.subtotal)}</dd>
              <dt>Tax</dt><dd className="text-right">{money(totals.tax)}</dd>
              <dt>Total</dt><dd className="text-right">{money(totals.total)}</dd>
            </dl>
          </div>
        </div>

        {banks.map((bank) => (
          <section key={bank.id} className="mt-4 border-t border-line pt-4 leading-[21px]" aria-label={bank.name}>
            <p className="mb-2 text-base font-bold">{bank.heading}</p>
            <Printed values={bank.fields.map((field) => `${field.label}: ${field.value}`)} />
          </section>
        ))}

        <div className="mt-auto pt-7 leading-[21px]">
          <p className="font-bold text-[#4f575e]">Terms</p>
          <GrowingTextArea className="paper-field paper-flush" aria-label="Terms" placeholder="Terms (optional)" value={form.terms} onChange={(event) => update({ terms: event.target.value })} />
        </div>
      </div>
      <p className="mx-auto mt-3 max-w-[794px] text-sm text-muted">
        Shaded fields can be edited here. The other details come from the Company and Clients pages.
      </p>
    </form>
  );
}
