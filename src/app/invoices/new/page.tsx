import type { Metadata } from "next";
import Link from "next/link";
import { InvoiceEditor } from "@/components/InvoiceEditor";
import { PageHeader } from "@/components/ui";
import { addDays, today } from "@/lib/dates";
import { getStore } from "@/lib/db";
import { parseId, type SearchParams } from "@/lib/params";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { client } = await searchParams;
  const store = getStore();
  const clients = store.clients().filter((item) => !item.archived);
  const selected = clients.find((item) => item.id === parseId(String(client)));
  const company = store.company();
  const issueDate = today();

  if (clients.length === 0) {
    return (
      <div className="card">
        <h1>New invoice</h1>
        <p className="mt-2 text-muted">
          Add a client first. <Link className="link" href="/clients/new">Add client</Link>
        </p>
      </div>
    );
  }
  return (
    <>
      <PageHeader title="New invoice" />
      <InvoiceEditor
        id={null}
        sender={store.company()}
        clients={clients}
        bankAccounts={store.bankAccounts()}
        initial={{
          clientId: selected?.id ?? 0,
          number: store.nextNumber(),
          currency: selected?.currency ?? "USD",
          issueDate,
          dueDate: addDays(issueDate, company.termDays),
          terms: company.terms,
          additionalInfo: null,
          bankAccountIds: [],
          lines: [],
        }}
      />
    </>
  );
}
