import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { ClientForm } from "@/components/ClientForm";
import { PageHeader } from "@/components/ui";
import { deleteClient, setClientArchived } from "@/lib/actions";
import { getStore } from "@/lib/db";
import { parseId } from "@/lib/params";

export const metadata: Metadata = { title: "Edit client" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  const client = getStore().clients().find((item) => item.id === id);
  if (!client) notFound();
  return (
    <>
      <PageHeader title={<>{client.name}{client.archived && <span className="text-sm text-muted">Archived</span>}</>}>
        {client.invoiceCount > 0 && <Link className="btn" href={`/invoices?client=${client.id}`}>View invoices</Link>}
        {client.invoiceCount > 0 || client.archived ? (
          <ActionButton action={setClientArchived.bind(null, client.id, !client.archived)}>{client.archived ? "Restore" : "Archive"}</ActionButton>
        ) : (
          <ActionButton className="btn btn-danger" confirm="Delete this client?" action={deleteClient.bind(null, client.id)}>Delete</ActionButton>
        )}
      </PageHeader>
      <ClientForm client={client} />
      <p className="mt-3 text-sm text-muted">Changes appear on drafts and new invoices. Issued invoices keep the details they were issued with.</p>
    </>
  );
}
