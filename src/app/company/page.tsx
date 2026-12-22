import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { BankAccounts } from "@/components/BankAccounts";
import { CompanyForm, LogoForm } from "@/components/CompanyForm";
import { PageHeader } from "@/components/ui";
import { removeLogo } from "@/lib/actions";
import { getStore } from "@/lib/db";

export const metadata: Metadata = { title: "Company" };

export default function CompanyPage() {
  const store = getStore();
  const company = store.company();
  return (
    <>
      <PageHeader title="Company" />
      <div className="space-y-5">
        <p className="text-sm text-muted">Changes appear on drafts and new invoices. Issued invoices keep the details they were issued with.</p>
        <CompanyForm company={company} />
        <section className="card space-y-4">
          <h2>Logo</h2>
          {company.logoId && (
            <div className="flex items-center gap-4">
              <img src={`/logo/${company.logoId}`} alt="Current logo" className="h-16 w-auto" />
              <ActionButton className="btn btn-danger" action={removeLogo}>Remove</ActionButton>
            </div>
          )}
          <LogoForm />
        </section>
        <BankAccounts accounts={store.bankAccounts()} />
        <section className="card space-y-3">
          <h2>Your data</h2>
          <p className="text-sm text-muted">Download everything in the app as one JSON file: company, bank accounts, clients and invoices.</p>
          <a className="btn" href="/export">Export all data</a>
        </section>
      </div>
    </>
  );
}
