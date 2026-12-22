"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveClient } from "@/lib/actions";
import { CURRENCIES } from "@/lib/money";
import type { Client } from "@/lib/types";
import { ErrorMessage, Field, TextArea, TextField } from "./ui";
import { keepValues } from "./keepValues";

export function ClientForm({ client }: { client?: Client }) {
  const [state, action, pending] = useActionState(saveClient.bind(null, client?.id ?? null), {});
  return (
    <form onSubmit={keepValues(action)} className="card grid gap-4 md:grid-cols-2">
      <TextField label="Company name" name="name" required defaultValue={client?.name} />
      <TextField label="Contact person" name="contact" defaultValue={client?.contact} />
      <TextField label="Address" name="address" defaultValue={client?.address} />
      <TextField label="Postcode and city" name="city" defaultValue={client?.city} />
      <TextField label="Country" name="country" defaultValue={client?.country} />
      <TextField label="Email" name="email" type="email" defaultValue={client?.email} />
      <TextField label="Phone" name="phone" type="tel" defaultValue={client?.phone} />
      <Field label="Default currency">
        <select className="field" name="currency" defaultValue={client?.currency ?? "USD"}>
          {CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
        </select>
      </Field>
      <TextArea
        className="md:col-span-2"
        label="Additional info"
        name="additionalInfo"
        hint="A few lines printed under the client's details, such as a registration or VAT number."
        defaultValue={client?.additionalInfo}
      />
      <div className="space-y-3 md:col-span-2">
        <ErrorMessage>{state.error}</ErrorMessage>
        <div className="flex gap-2">
          <button className="btn btn-primary" disabled={pending}>Save client</button>
          <Link className="btn" href="/clients">Cancel</Link>
        </div>
      </div>
    </form>
  );
}
