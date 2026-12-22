import { z } from "zod";
import { formatNumber, invoiceTotals, lineTotal } from "./money";
import type { Store } from "./store";
import { bankAccountSchema, clientSchema, companySchema, invoiceSchema } from "./validation";

/** Format of the file read by `npm run import`. See docs/import.md. */
const importSchema = z.object({
  company: companySchema.optional(),
  logo: z.object({ mime: z.enum(["image/png", "image/jpeg"]), base64: z.string() }).optional(),
  bankAccounts: z.array(bankAccountSchema.extend({ key: z.string() })).default([]),
  clients: z.array(clientSchema.extend({ key: z.string() })).default([]),
  invoices: z
    .array(
      invoiceSchema.omit({ clientId: true, additionalInfo: true, bankAccountIds: true }).extend({
        client: z.string(),
        status: z.enum(["issued", "paid", "cancelled"]),
        bankAccounts: z.array(z.string()).default([]),
        /** The printed total. The import stops if the calculated total differs. */
        expectedTotalCents: z.number().int(),
        /** Details exactly as printed on the original invoice. */
        sender: z.object({ name: z.string(), address: z.string(), country: z.string(), email: z.string(), website: z.string() }),
        recipient: clientSchema.omit({ currency: true }),
      }),
    )
    .default([]),
});

export type ImportFile = z.input<typeof importSchema>;

/** Loads everything or nothing. Runs only on an app without clients and invoices, so it cannot create duplicates. */
export function importData(store: Store, json: unknown) {
  const data = importSchema.parse(json);
  return store.db
    .transaction(() => {
      if (store.clients().length > 0 || store.invoices().length > 0) {
        throw new Error("The app already has clients or invoices. Import works only on an empty database.");
      }
      if (data.company) store.saveCompany(data.company);
      if (data.logo) store.setLogo(data.logo.mime, Buffer.from(data.logo.base64, "base64"));
      const { logoId } = store.company();

      const banks = new Map(data.bankAccounts.map(({ key, ...input }) => [key, { id: store.saveBankAccount(null, input), input }]));
      const clients = new Map(data.clients.map(({ key, ...input }) => [key, store.saveClient(null, input)]));

      for (const invoice of data.invoices) {
        const label = `Invoice ${formatNumber(invoice.number)}`;
        const clientId = clients.get(invoice.client);
        if (clientId === undefined) throw new Error(`${label}: unknown client "${invoice.client}".`);
        const used = invoice.bankAccounts.map((key) => {
          const bank = banks.get(key);
          if (!bank) throw new Error(`${label}: unknown bank account "${key}".`);
          return bank;
        });
        const { total } = invoiceTotals(invoice.lines.map((line) => lineTotal(line.quantityMilli, line.unitPriceCents)), 0);
        if (total !== invoice.expectedTotalCents) {
          throw new Error(`${label}: calculated total ${total} differs from the printed total ${invoice.expectedTotalCents}.`);
        }
        store.insertInvoice(
          { ...invoice, clientId, additionalInfo: null, bankAccountIds: used.map((bank) => bank.id) },
          invoice.status,
          {
            sender: { ...invoice.sender, logoId },
            recipient: invoice.recipient,
            banks: used.map(({ input }) => ({ heading: input.heading, fields: input.fields })),
          },
        );
      }
      return { clients: data.clients.length, bankAccounts: data.bankAccounts.length, invoices: data.invoices.length };
    })
    .immediate();
}
