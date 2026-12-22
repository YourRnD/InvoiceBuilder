import { z } from "zod";
import { isDate } from "./dates";
import { CURRENCIES } from "./money";

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const required = (label: string, max = 200) => text(max).min(1, `${label} is required.`);
const date = (label: string) => z.string().refine(isDate, `${label} is not a valid date.`);
const email = text(200).refine((value) => value === "" || /^\S+@\S+$/.test(value), "The email address is not valid.");
const currency = z.enum(CURRENCIES, "Choose a currency.");

export const companySchema = z.object({
  name: required("Name"),
  address: text(500),
  country: text(100),
  email,
  website: text(200),
  terms: text(2000),
  termDays: z.coerce.number("Payment term must be a number of days.").int().min(0).max(365),
  nextNumber: z.coerce.number("Next invoice number must be a number.").int().min(1).max(999_999),
});

export const bankAccountSchema = z.object({
  name: required("Account name", 100),
  currency,
  heading: required("Heading", 100),
  fields: z
    .array(z.object({ label: required("Field label", 100), value: required("Field value", 300) }))
    .min(1, "Add at least one field.")
    .max(20),
});

export const clientSchema = z.object({
  name: required("Company name"),
  contact: text(200),
  address: text(500),
  city: text(200),
  country: text(100),
  email,
  phone: text(50),
  additionalInfo: text(1000),
  currency,
});

export const lineSchema = z.object({
  name: required("Product or service name", 300),
  description: text(2000),
  quantityMilli: z.number("Enter a quantity, for example 7.5.").int().positive("Quantity must be more than 0."),
  unitPriceCents: z.number("Enter a unit price, for example 35.00.").int().min(0),
});

export const invoiceSchema = z.object({
  clientId: z.number("Choose a client.").int().positive("Choose a client."),
  number: z.number("Enter an invoice number.").int().min(1, "Enter an invoice number.").max(999_999),
  currency,
  issueDate: date("Issue date"),
  dueDate: date("Due date"),
  terms: text(2000),
  additionalInfo: text(1000).nullable(),
  bankAccountIds: z.array(z.number().int()),
  lines: z.array(lineSchema).max(200),
});
