"use client";

import { useActionState } from "react";
import { saveCompany, uploadLogo } from "@/lib/actions";
import type { Company } from "@/lib/types";
import { keepValues } from "./keepValues";
import { ErrorMessage, TextArea, TextField } from "./ui";

const Saved = ({ show }: { show?: boolean }) => (show ? <span role="status" className="text-sm font-bold text-accent">Saved</span> : null);

export function CompanyForm({ company }: { company: Company }) {
  const [state, action, pending] = useActionState(saveCompany, {});
  return (
    <form onSubmit={keepValues(action)} className="card grid gap-4 md:grid-cols-2">
      <h2 className="md:col-span-2">Details printed on invoices</h2>
      <TextField label="Name" name="name" required defaultValue={company.name} />
      <TextField label="Country" name="country" defaultValue={company.country} />
      <TextField label="Email" name="email" type="email" defaultValue={company.email} />
      <TextField label="Website" name="website" defaultValue={company.website} />
      <TextArea className="md:col-span-2" label="Address" name="address" rows={2} defaultValue={company.address} />
      <h2 className="mt-2 md:col-span-2">Defaults for new invoices</h2>
      <TextField label="Payment term, days" name="termDays" type="number" min={0} max={365} required defaultValue={company.termDays} />
      <TextField
        label="Lowest next invoice number"
        name="nextNumber"
        type="number"
        min={1}
        required
        hint="New invoices continue from the highest number. Set this only to skip ahead."
        defaultValue={company.nextNumber}
      />
      <TextArea className="md:col-span-2" label="Terms" name="terms" defaultValue={company.terms} />
      <div className="space-y-3 md:col-span-2">
        <ErrorMessage>{state.error}</ErrorMessage>
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" disabled={pending}>Save company</button>
          <Saved show={state.saved && !pending} />
        </div>
      </div>
    </form>
  );
}

export function LogoForm() {
  const [state, action, pending] = useActionState(uploadLogo, {});
  return (
    <form action={action} className="space-y-3">
      <input className="field" type="file" name="logo" accept="image/png,image/jpeg" required aria-label="Logo file" />
      <ErrorMessage>{state.error}</ErrorMessage>
      <button className="btn" disabled={pending}>Upload logo</button>
    </form>
  );
}
