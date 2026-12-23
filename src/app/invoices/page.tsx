import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { Field, PageHeader, StatusBadge, TextField } from "@/components/ui";
import { cloneInvoice } from "@/lib/actions";
import { getStore } from "@/lib/db";
import { CURRENCIES, formatAmount, formatMoney, formatNumber } from "@/lib/money";
import { parseFilter, type SearchParams } from "@/lib/params";
import { DISPLAY_STATUSES, STATUS_LABELS } from "@/lib/status";

export const metadata: Metadata = { title: "Invoices" };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filter = parseFilter(await searchParams);
  const store = getStore();
  const invoices = store.invoices(filter);
  const clients = store.clients();
  const amount = (cents?: number) => (cents === undefined ? "" : formatAmount(cents));

  const query = {
    client: filter.clientId?.toString() ?? "",
    from: filter.from ?? "",
    to: filter.to ?? "",
    min: amount(filter.minCents),
    max: amount(filter.maxCents),
    status: filter.status ?? "",
    currency: filter.currency ?? "",
  };
  const active = Object.entries(query).filter(([, value]) => value !== "");

  const SortHeader = ({ by, children }: { by: "number" | "date" | "amount"; children: string }) => {
    const current = filter.sort === by;
    const next = current && filter.direction === "desc" ? "asc" : "desc";
    return (
      <Link className="hover:underline" href={`/invoices?${new URLSearchParams([...active, ["sort", by], ["dir", next]])}`}>
        {children} {current && (filter.direction === "desc" ? "↓" : "↑")}
      </Link>
    );
  };
  const ariaSort = (by: string) => (filter.sort !== by ? undefined : filter.direction === "desc" ? "descending" : "ascending");

  return (
    <>
      <PageHeader title="Invoices">
        <Link className="btn btn-primary" href="/invoices/new">
          New invoice
        </Link>
      </PageHeader>

      {/* The key resets the inputs when the filter is cleared. */}
      <Form key={JSON.stringify(query)} action="/invoices" className="card mb-5 grid grid-cols-2 items-end gap-3 md:grid-cols-4 lg:grid-cols-8">
        <Field label="Client" className="col-span-2">
          <select className="field" name="client" defaultValue={query.client}>
            <option value="">All clients</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </Field>
        <TextField className="lg:col-span-2" label="Issued from" type="date" name="from" defaultValue={query.from} />
        <TextField className="lg:col-span-2" label="Issued to" type="date" name="to" defaultValue={query.to} />
        <TextField label="Amount from" name="min" inputMode="decimal" defaultValue={query.min} />
        <TextField label="Amount to" name="max" inputMode="decimal" defaultValue={query.max} />
        <Field label="Status" className="lg:col-span-2">
          <select className="field" name="status" defaultValue={query.status}>
            <option value="">All statuses</option>
            {DISPLAY_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Currency" className="lg:col-span-2">
          <select className="field" name="currency" defaultValue={query.currency}>
            <option value="">All currencies</option>
            {CURRENCIES.map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </select>
        </Field>
        <input type="hidden" name="sort" value={filter.sort} />
        <input type="hidden" name="dir" value={filter.direction} />
        <div className="col-span-2 flex gap-2 lg:col-span-4">
          <button className="btn">Apply filters</button>
          {active.length > 0 && (
            <Link className="btn" href="/invoices">
              Clear
            </Link>
          )}
        </div>
      </Form>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th aria-sort={ariaSort("number")}><SortHeader by="number">Number</SortHeader></th>
              <th>Client</th>
              <th aria-sort={ariaSort("date")}><SortHeader by="date">Issued</SortHeader></th>
              <th>Due</th>
              <th className="text-right" aria-sort={ariaSort("amount")}><SortHeader by="amount">Total</SortHeader></th>
              <th>Status</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} className="hover:bg-panel">
                <td>
                  <Link className="link" href={`/invoices/${invoice.id}`}>
                    {formatNumber(invoice.number)}
                  </Link>
                </td>
                <td>{invoice.clientName}</td>
                <td className="whitespace-nowrap">{invoice.issueDate}</td>
                <td className="whitespace-nowrap">{invoice.dueDate}</td>
                <td className="text-right whitespace-nowrap tabular-nums">{formatMoney(invoice.totalCents, invoice.currency)}</td>
                <td><StatusBadge status={invoice.displayStatus} /></td>
                <td className="space-x-4 text-right whitespace-nowrap">
                  <ActionButton className="link" label={`Clone invoice ${formatNumber(invoice.number)}`} action={cloneInvoice.bind(null, invoice.id)}>
                    Clone
                  </ActionButton>
                  <a className="link" href={`/invoices/${invoice.id}/pdf`} aria-label={`Download PDF of invoice ${formatNumber(invoice.number)}`}>
                    PDF
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {invoices.length === 0 && (
          <p className="p-6 text-center text-muted">{active.length > 0 ? "No invoices match these filters." : "No invoices yet."}</p>
        )}
      </div>
      <p className="mt-3 text-sm text-muted">{invoices.length === 1 ? "1 invoice" : `${invoices.length} invoices`}</p>
    </>
  );
}
