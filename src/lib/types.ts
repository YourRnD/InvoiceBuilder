import type { Currency } from "./money";

export type Status = "draft" | "issued" | "paid" | "cancelled";
/** Overdue is derived from the due date and never stored. */
export type DisplayStatus = Status | "overdue";

export interface Sender {
  name: string;
  address: string;
  country: string;
  email: string;
  website: string;
  logoId: string | null;
}

export interface Company extends Sender {
  id: number;
  terms: string;
  termDays: number;
  nextNumber: number;
}

export interface BankField {
  label: string;
  value: string;
}

export interface BankDetails {
  heading: string;
  fields: BankField[];
}

export interface BankAccount extends BankDetails {
  id: number;
  name: string;
  currency: Currency;
}

/** The client details printed on an invoice. */
export interface Recipient {
  name: string;
  contact: string;
  address: string;
  city: string;
  country: string;
  email: string;
  phone: string;
  additionalInfo: string;
}

export interface Client extends Recipient {
  id: number;
  currency: Currency;
  archived: boolean;
}

export interface ClientSummary extends Client {
  invoiceCount: number;
  lastInvoiceDate: string | null;
}

export interface Line {
  name: string;
  description: string;
  quantityMilli: number;
  unitPriceCents: number;
}

export interface InvoiceInput {
  clientId: number;
  number: number;
  currency: Currency;
  issueDate: string;
  dueDate: string;
  terms: string;
  /** null follows the client record; text overrides it for this invoice only. */
  additionalInfo: string | null;
  bankAccountIds: number[];
  lines: Line[];
}

export interface Invoice extends InvoiceInput {
  id: number;
  status: Status;
  displayStatus: DisplayStatus;
  paidDate: string | null;
  taxRateBp: number;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  /** Live details while the invoice is a draft, frozen copies after it is issued. */
  sender: Sender;
  recipient: Recipient;
  banks: BankDetails[];
}

export interface InvoiceRow {
  id: number;
  number: number;
  clientId: number;
  clientName: string;
  issueDate: string;
  dueDate: string;
  currency: Currency;
  totalCents: number;
  displayStatus: DisplayStatus;
}
