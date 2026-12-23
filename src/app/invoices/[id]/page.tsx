import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { StatusActions } from "@/components/StatusActions";
import { PageHeader, StatusBadge } from "@/components/ui";
import { cloneInvoice, deleteInvoice } from "@/lib/actions";
import { getStore } from "@/lib/db";
import { formatMoney, formatNumber, formatQuantity, lineTotal } from "@/lib/money";
import { parseId } from "@/lib/params";

type Props = { params: Promise<{ id: string }> };

const find = async ({ params }: Props) => getStore().invoice(parseId((await params).id) ?? 0);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const invoice = await find(props);
  return { title: invoice ? `Invoice ${formatNumber(invoice.number)}` : "Invoice" };
}

function Party({ title, values }: { title: string; values: string[] }) {
  return (
    <div>
      <h2 className="text-base">{title}</h2>
      {values.filter(Boolean).map((value, index) => <p key={index} className="text-sm whitespace-pre-line">{value}</p>)}
    </div>
  );
}

export default async function InvoicePage(props: Props) {
  const invoice = await find(props);
  if (!invoice) notFound();
  const { id, sender, recipient, currency } = invoice;
  const money = (cents: number) => formatMoney(cents, currency);
  return (
    <>
      <PageHeader title={<>Invoice {formatNumber(invoice.number)} <StatusBadge status={invoice.displayStatus} /></>}>
        {invoice.status === "draft" && <Link className="btn" href={`/invoices/${id}/edit`}>Edit</Link>}
        <ActionButton action={cloneInvoice.bind(null, id)}>Clone invoice</ActionButton>
        <a className="btn" href={`/invoices/${id}/pdf`}>Download PDF</a>
      </PageHeader>

      <section className="card mb-5 flex flex-wrap items-center gap-2" aria-label="Status">
        <StatusActions id={id} status={invoice.status} />
        {invoice.status === "draft" && (
          <ActionButton className="btn btn-danger" confirm="Delete this draft?" action={deleteInvoice.bind(null, id)}>Delete draft</ActionButton>
        )}
        <p className="w-full text-sm text-muted">
          {invoice.status === "draft"
            ? "A draft uses the current company, client and bank details. They are fixed when you mark it as issued."
            : invoice.paidDate
              ? `Paid on ${invoice.paidDate}.`
              : invoice.status === "issued" && "To change this invoice, move it back to draft. It keeps its number."}
        </p>
      </section>

      <section className="card space-y-6">
        <dl className="flex flex-wrap gap-x-10 gap-y-2 text-sm">
          <div><dt className="text-muted">Issued on</dt><dd>{invoice.issueDate}</dd></div>
          <div><dt className="text-muted">Due by</dt><dd>{invoice.dueDate}</dd></div>
        </dl>
        <div className="grid gap-6 sm:grid-cols-2">
          <Party title="From" values={[sender.name, sender.address, sender.country, sender.email, sender.website]} />
          <Party title="To" values={[recipient.name, recipient.contact, recipient.address, recipient.city, recipient.country, recipient.email, recipient.phone, recipient.additionalInfo]} />
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr><th>Product</th><th className="text-right">Quantity</th><th className="text-right">Unit Price</th><th className="text-right">Total</th></tr>
            </thead>
            <tbody>
              {invoice.lines.map((line, index) => (
                <tr key={index}>
                  <td><p className="font-bold">{line.name}</p><p className="whitespace-pre-line text-muted">{line.description}</p></td>
                  <td className="text-right">{formatQuantity(line.quantityMilli)}</td>
                  <td className="text-right whitespace-nowrap">{money(line.unitPriceCents)}</td>
                  <td className="text-right whitespace-nowrap">{money(lineTotal(line.quantityMilli, line.unitPriceCents))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto grid w-64 grid-cols-2 gap-y-1 text-sm tabular-nums">
          <dt>Subtotal</dt><dd className="text-right">{money(invoice.subtotalCents)}</dd>
          <dt>Tax</dt><dd className="text-right">{money(invoice.taxCents)}</dd>
          <dt className="font-bold">Total</dt><dd className="text-right font-bold">{money(invoice.totalCents)}</dd>
        </dl>
        {invoice.banks.map((bank, index) => (
          <Party key={index} title={bank.heading} values={bank.fields.map((field) => `${field.label}: ${field.value}`)} />
        ))}
        {invoice.terms && <Party title="Terms" values={[invoice.terms]} />}
      </section>
    </>
  );
}
