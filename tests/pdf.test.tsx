import { describe, expect, it } from "vitest";
import { renderInvoicePdf } from "@/pdf/InvoicePdf";
import type { Invoice } from "@/lib/types";

const invoice = (lines: number): Invoice => ({
  id: 1, number: 53, clientId: 1, status: "draft", displayStatus: "draft", currency: "EUR",
  issueDate: "2026-01-10", dueDate: "2026-01-17", paidDate: null, terms: "Please pay the invoice before the Due date",
  additionalInfo: null, bankAccountIds: [], taxRateBp: 0, subtotalCents: 1000 * lines, taxCents: 0, totalCents: 1000 * lines,
  sender: { name: "Example Studio", address: "", country: "Україна", email: "me@example.com", website: "example.com", logoId: null },
  recipient: {
    name: "Żółta Łódź Sp. z o.o.", contact: "Ґанна Їжак", address: "Nagevičiaus g. 3", city: "Vilnius", country: "Lithuania",
    email: "a@example.com", phone: "", additionalInfo: "Reg no: 1\nVAT no: 2",
  },
  banks: [{ heading: "Bank details", fields: [{ label: "IBAN", value: "XX00" }] }],
  lines: Array.from({ length: lines }, (_, i) => ({
    name: `Item ${i + 1}`, description: i % 3 ? "" : "Longer description of the work", quantityMilli: 1000, unitPriceCents: 1000,
  })),
});

const pageCount = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g)?.length;

describe("PDF", () => {
  it("fits a normal invoice on one page", async () => {
    expect(pageCount(await renderInvoicePdf(invoice(3)))).toBe(1);
  });
  it("continues a long invoice on more pages", async () => {
    const pdf = await renderInvoicePdf(invoice(30));
    if (process.env.PDF_OUT) (await import("node:fs")).writeFileSync(process.env.PDF_OUT, pdf);
    expect(pageCount(pdf)).toBe(3);
  });
});
