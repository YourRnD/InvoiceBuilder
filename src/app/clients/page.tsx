import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { getStore } from "@/lib/db";
import type { SearchParams } from "@/lib/params";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { q } = await searchParams;
  const search = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";
  const needle = search.toLowerCase();
  const clients = getStore()
    .clients()
    .filter((client) => [client.name, client.contact, client.email, client.country].some((text) => text.toLowerCase().includes(needle)));
  return (
    <>
      <PageHeader title="Clients">
        <Link className="btn btn-primary" href="/clients/new">Add client</Link>
      </PageHeader>
      <Form action="/clients" className="mb-5 flex max-w-md gap-2">
        <input className="field" type="search" name="q" aria-label="Search clients" placeholder="Search by name, contact, email or country" defaultValue={search} />
        <button className="btn">Search</button>
      </Form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr><th>Client</th><th>Contact</th><th>Country</th><th>Currency</th><th className="text-right">Invoices</th><th>Last invoice</th><th><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {clients.map((client) => (
              <tr key={client.id} className={client.archived ? "text-muted" : "hover:bg-panel"}>
                <td>
                  <Link className="link" href={`/clients/${client.id}`}>{client.name}</Link>
                  {client.archived && <span className="ml-2 text-xs">Archived</span>}
                </td>
                <td>{client.contact && <p>{client.contact}</p>}<p className="text-muted">{client.email}</p></td>
                <td>{client.country}</td>
                <td>{client.currency}</td>
                <td className="text-right">
                  {client.invoiceCount > 0 ? <Link className="link" href={`/invoices?client=${client.id}`} aria-label={`${client.invoiceCount} invoices for ${client.name}`}>{client.invoiceCount}</Link> : 0}
                </td>
                <td className="whitespace-nowrap">{client.lastInvoiceDate}</td>
                <td className="text-right whitespace-nowrap">
                  {!client.archived && <Link className="link" href={`/invoices/new?client=${client.id}`}>New invoice</Link>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {clients.length === 0 && <p className="p-6 text-center text-muted">{search ? "No clients match this search." : "No clients yet."}</p>}
      </div>
    </>
  );
}
