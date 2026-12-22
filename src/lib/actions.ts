"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getStore } from "./db";
import { isDate } from "./dates";
import { UserError } from "./store";
import type { InvoiceInput, Status } from "./types";
import { bankAccountSchema, clientSchema, companySchema, invoiceSchema } from "./validation";

export type FormState = { error?: string; saved?: boolean };

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** Runs a change and turns expected problems into a message for the form. */
function attempt<T>(change: () => T): { value: T; error?: undefined } | { error: string } {
  try {
    const value = change();
    revalidatePath("/", "layout");
    return { value };
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}

const id = z.coerce.number().int().positive();
const values = (form: FormData) => Object.fromEntries(form);

export async function saveCompany(_: FormState, form: FormData): Promise<FormState> {
  const result = attempt(() => getStore().saveCompany(companySchema.parse(values(form))));
  return result.error === undefined ? { saved: true } : { error: result.error };
}

export async function uploadLogo(_: FormState, form: FormData): Promise<FormState> {
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image file." };
  if (file.size > MAX_LOGO_BYTES) return { error: "The logo must be smaller than 2 MB." };
  const data = Buffer.from(await file.arrayBuffer());
  const mime = data.subarray(0, 4).toString("hex") === "89504e47" ? "image/png" : data.subarray(0, 3).toString("hex") === "ffd8ff" ? "image/jpeg" : null;
  if (!mime) return { error: "The logo must be a PNG or JPEG image." };
  attempt(() => getStore().setLogo(mime, data));
  return { saved: true };
}

export async function removeLogo() {
  attempt(() => getStore().removeLogo());
}

export async function saveBankAccount(accountId: number | null, input: unknown): Promise<FormState> {
  const result = attempt(() => getStore().saveBankAccount(id.nullable().parse(accountId), bankAccountSchema.parse(input)));
  return result.error === undefined ? { saved: true } : { error: result.error };
}

export async function deleteBankAccount(accountId: number): Promise<FormState> {
  const result = attempt(() => getStore().deleteBankAccount(id.parse(accountId)));
  return { error: result.error };
}

export async function saveClient(clientId: number | null, _: FormState, form: FormData): Promise<FormState> {
  const result = attempt(() => getStore().saveClient(id.nullable().parse(clientId), clientSchema.parse(values(form))));
  if (result.error !== undefined) return { error: result.error };
  redirect("/clients");
}

export async function setClientArchived(clientId: number, archived: boolean): Promise<FormState> {
  return { error: attempt(() => getStore().setClientArchived(id.parse(clientId), archived === true)).error };
}

export async function deleteClient(clientId: number): Promise<FormState> {
  const result = attempt(() => getStore().deleteClient(id.parse(clientId)));
  if (result.error !== undefined) return { error: result.error };
  redirect("/clients");
}

export async function saveInvoice(invoiceId: number | null, input: InvoiceInput): Promise<FormState> {
  const result = attempt(() => {
    const data = invoiceSchema.parse(input);
    if (invoiceId === null) return getStore().createInvoice(data);
    getStore().updateInvoice(id.parse(invoiceId), data);
    return invoiceId;
  });
  if (result.error !== undefined) return { error: result.error };
  redirect(`/invoices/${result.value}`);
}

export async function cloneInvoice(invoiceId: number): Promise<FormState> {
  const result = attempt(() => getStore().cloneInvoice(id.parse(invoiceId)));
  if (result.error !== undefined) return { error: result.error };
  redirect(`/invoices/${result.value}/edit`);
}

export async function setInvoiceStatus(invoiceId: number, status: Status, paidDate: string | null): Promise<FormState> {
  const result = attempt(() => {
    const target = z.enum(["draft", "issued", "paid", "cancelled"]).parse(status);
    const date = z.string().refine(isDate, "Enter a valid payment date.").nullable().parse(paidDate);
    getStore().setStatus(id.parse(invoiceId), target, date);
  });
  return { error: result.error };
}

export async function deleteInvoice(invoiceId: number): Promise<FormState> {
  const result = attempt(() => getStore().deleteInvoice(id.parse(invoiceId)));
  if (result.error !== undefined) return { error: result.error };
  redirect("/invoices");
}
