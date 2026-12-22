import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "@/lib/db";
import { importData, type ImportFile } from "@/lib/import";
import { Store } from "@/lib/store";
import type { InvoiceInput } from "@/lib/types";

const company = {
  name: "Example Studio", address: "", country: "Poland", email: "me@example.com", website: "example.com",
  terms: "Pay on time", termDays: 7, nextNumber: 1,
};
const acme = {
  name: "Acme Ltd", contact: "Ann", address: "1 High St", city: "00-001 Warsaw", country: "Poland",
  email: "ann@example.com", phone: "", additionalInfo: "VAT no: 123", currency: "EUR" as const,
};
const euroBank = { name: "Euro", currency: "EUR" as const, heading: "Bank details", fields: [{ label: "IBAN", value: "XX00" }] };

let store: Store;
let clientId: number;
let bankId: number;

const draft = (over: Partial<InvoiceInput> = {}): InvoiceInput => ({
  clientId, number: store.nextNumber(), currency: "EUR", issueDate: "2026-01-10", dueDate: "2026-01-15",
  terms: "Pay on time", additionalInfo: null, bankAccountIds: [bankId],
  lines: [{ name: "Development", description: "", quantityMilli: 7_500, unitPriceCents: 3_100 }],
  ...over,
});

beforeEach(() => {
  store = new Store(openDatabase(":memory:"));
  store.saveCompany(company);
  clientId = store.saveClient(null, acme);
  bankId = store.saveBankAccount(null, euroBank);
});

describe("invoice numbers", () => {
  it("continues after the highest number and leaves gaps", () => {
    store.createInvoice(draft({ number: 5 }));
    store.createInvoice(draft({ number: 2 }));
    expect(store.nextNumber()).toBe(6);
  });
  it("respects a higher configured number", () => {
    store.saveCompany({ ...company, nextNumber: 53 });
    expect(store.nextNumber()).toBe(53);
  });
  it("rejects a duplicate on create and on edit", () => {
    store.createInvoice(draft({ number: 5 }));
    expect(() => store.createInvoice(draft({ number: 5 }))).toThrow("0005 is already used");
    const other = store.createInvoice(draft());
    expect(() => store.updateInvoice(other, draft({ number: 5 }))).toThrow("0005 is already used");
    store.updateInvoice(other, draft({ number: 6 }));
  });
});

describe("statuses", () => {
  it("locks issued and paid invoices and unlocks them as drafts", () => {
    const id = store.createInvoice(draft());
    store.setStatus(id, "issued");
    expect(() => store.updateInvoice(id, draft())).toThrow("Only drafts can be edited");
    expect(() => store.deleteInvoice(id)).toThrow("Only drafts can be deleted");
    store.setStatus(id, "paid", "2026-01-14");
    expect(store.invoice(id)?.paidDate).toBe("2026-01-14");
    expect(() => store.setStatus(id, "draft")).toThrow("cannot go from Paid to Draft");
    store.setStatus(id, "issued");
    expect(store.invoice(id)?.paidDate).toBeNull();
    store.setStatus(id, "draft");
    store.updateInvoice(id, draft({ number: 1, terms: "Changed" }));
    expect(store.invoice(id)?.terms).toBe("Changed");
  });
  it("shows an issued invoice as overdue from the day after the due date", () => {
    const id = store.createInvoice(draft());
    expect(store.invoice(id, "2026-02-01")?.displayStatus).toBe("draft");
    store.setStatus(id, "issued");
    expect(store.invoice(id, "2026-01-15")?.displayStatus).toBe("issued");
    expect(store.invoice(id, "2026-01-16")?.displayStatus).toBe("overdue");
    expect(store.invoices({ status: "overdue" }, "2026-01-16")).toHaveLength(1);
    expect(store.invoices({ status: "issued" }, "2026-01-16")).toHaveLength(0);
  });
  it("does not issue an invoice without lines", () => {
    const id = store.createInvoice(draft({ lines: [] }));
    expect(() => store.setStatus(id, "issued")).toThrow("Add at least one line");
  });
});

describe("printed details", () => {
  it("follow the live records in drafts and stay fixed once issued", () => {
    const issued = store.createInvoice(draft());
    store.setStatus(issued, "issued");
    const open = store.createInvoice(draft());
    store.saveClient(clientId, { ...acme, address: "2 New St" });
    store.saveCompany({ ...company, name: "New Name" });
    store.saveBankAccount(bankId, { ...euroBank, fields: [{ label: "IBAN", value: "YY11" }] });

    expect(store.invoice(issued)).toMatchObject({
      sender: { name: "Example Studio" }, recipient: { address: "1 High St" }, banks: [{ fields: [{ value: "XX00" }] }],
    });
    expect(store.invoice(open)).toMatchObject({
      sender: { name: "New Name" }, recipient: { address: "2 New St" }, banks: [{ fields: [{ value: "YY11" }] }],
    });
    store.setStatus(issued, "draft");
    expect(store.invoice(issued)?.recipient.address).toBe("2 New St");
  });
  it("lets one invoice override the additional info", () => {
    const id = store.createInvoice(draft({ additionalInfo: "PO 77" }));
    expect(store.invoice(id)?.recipient.additionalInfo).toBe("PO 77");
    expect(store.client(clientId)?.additionalInfo).toBe("VAT no: 123");
  });
});

describe("cloning", () => {
  it("copies the content with a new number, today's date and the same term", () => {
    const id = store.createInvoice(draft());
    store.setStatus(id, "issued");
    store.setStatus(id, "paid", "2026-01-12");
    store.saveClient(clientId, { ...acme, address: "2 New St" });
    const clone = store.invoice(store.cloneInvoice(id, "2026-12-30"))!;
    expect(clone).toMatchObject({
      number: 2, status: "draft", issueDate: "2026-12-30", dueDate: "2027-01-04", paidDate: null,
      totalCents: 23_250, bankAccountIds: [bankId], recipient: { address: "2 New St" },
    });
  });
  it("drops bank accounts that were deleted", () => {
    const id = store.createInvoice(draft());
    store.setStatus(id, "issued");
    store.deleteBankAccount(bankId);
    expect(store.invoice(store.cloneInvoice(id))?.bankAccountIds).toEqual([]);
    expect(store.invoice(id)?.banks).toHaveLength(1);
  });
});

describe("deleting", () => {
  it("keeps clients with invoices and banks used by drafts", () => {
    const id = store.createInvoice(draft());
    expect(() => store.deleteClient(clientId)).toThrow("archived but not deleted");
    expect(() => store.deleteBankAccount(bankId)).toThrow("Draft 0001 uses this bank account");
    store.deleteInvoice(id);
    store.deleteClient(clientId);
    expect(store.clients()).toHaveLength(0);
  });
});

describe("filters", () => {
  it("combines client, date, amount, currency and sorting", () => {
    const other = store.saveClient(null, { ...acme, name: "Beta", currency: "USD" });
    const line = (unitPriceCents: number) => [{ name: "Work", description: "", quantityMilli: 1_000, unitPriceCents }];
    store.createInvoice(draft({ issueDate: "2026-01-01", lines: line(10_000) }));
    store.createInvoice(draft({ issueDate: "2026-01-05", lines: line(30_000) }));
    store.createInvoice(draft({ clientId: other, currency: "USD", bankAccountIds: [], issueDate: "2026-01-03", lines: line(20_000) }));
    const numbers = (filter: Parameters<Store["invoices"]>[0]) => store.invoices(filter).map((row) => row.number);
    expect(numbers({})).toEqual([2, 3, 1]);
    expect(numbers({ sort: "amount", direction: "asc" })).toEqual([1, 3, 2]);
    expect(numbers({ clientId })).toEqual([2, 1]);
    expect(numbers({ currency: "USD" })).toEqual([3]);
    expect(numbers({ from: "2026-01-03", to: "2026-01-05" })).toEqual([2, 3]);
    expect(numbers({ minCents: 10_000, maxCents: 20_000 })).toEqual([3, 1]);
  });
  it("rejects a bank account in another currency", () => {
    expect(() => store.createInvoice(draft({ currency: "USD" }))).toThrow("in the invoice currency");
  });
});

describe("import", () => {
  const { currency: _, ...recipient } = acme;
  const file = (): ImportFile => ({
    company, clients: [{ key: "acme", ...acme }], bankAccounts: [{ key: "eur", ...euroBank }],
    invoices: [{
      number: 7, client: "acme", status: "paid", currency: "EUR", issueDate: "2025-01-01", dueDate: "2025-01-08",
      terms: "", bankAccounts: ["eur"], expectedTotalCents: 10_000,
      sender: { name: "Old Name", address: "", country: "", email: "", website: "" }, recipient: { ...recipient, address: "Old St" },
      lines: [{ name: "Work", description: "", quantityMilli: 1_000, unitPriceCents: 10_000 }],
    }],
  });
  beforeEach(() => { store = new Store(openDatabase(":memory:")); });

  it("keeps the details printed on each invoice", () => {
    expect(importData(store, file())).toEqual({ clients: 1, bankAccounts: 1, invoices: 1 });
    const [row] = store.invoices();
    expect(store.invoice(row.id)).toMatchObject({
      status: "paid", paidDate: null, sender: { name: "Old Name" }, recipient: { address: "Old St" }, banks: [{ heading: "Bank details" }],
    });
    expect(store.nextNumber()).toBe(8);
    expect(() => importData(store, file())).toThrow("only on an empty database");
  });
  it("loads nothing when a printed total does not match", () => {
    const bad = file();
    bad.invoices![0].expectedTotalCents = 9_999;
    expect(() => importData(store, bad)).toThrow("differs from the printed total");
    expect(store.clients()).toHaveLength(0);
  });
});
