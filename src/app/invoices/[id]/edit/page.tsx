import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InvoiceEditor } from "@/components/InvoiceEditor";
import { PageHeader, StatusBadge } from "@/components/ui";
import { getStore } from "@/lib/db";
import { formatNumber } from "@/lib/money";
import { parseId } from "@/lib/params";

export const metadata: Metadata = { title: "Edit invoice" };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const store = getStore();
  const invoice = store.invoice(parseId((await params).id) ?? 0);
  if (!invoice) notFound();
  if (invoice.status !== "draft") redirect(`/invoices/${invoice.id}`);
  const { clientId, number, currency, issueDate, dueDate, terms, additionalInfo, bankAccountIds, lines } = invoice;
  return (
    <>
      <PageHeader title={<>Edit invoice {formatNumber(number)} <StatusBadge status="draft" /></>} />
      <InvoiceEditor
        id={invoice.id}
        sender={store.company()}
        clients={store.clients().filter((client) => !client.archived || client.id === clientId)}
        bankAccounts={store.bankAccounts()}
        initial={{ clientId, number, currency, issueDate, dueDate, terms, additionalInfo, bankAccountIds, lines }}
      />
    </>
  );
}
