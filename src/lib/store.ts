import { createHash } from "node:crypto";
import type Database from "better-sqlite3";
import { addDays, daysBetween, today } from "./dates";
import { formatNumber, invoiceTotals, lineTotal, type Currency } from "./money";
import { displayStatus, STATUS_LABELS, TRANSITIONS } from "./status";
import type {
  BankAccount,
  BankDetails,
  Client,
  ClientSummary,
  Company,
  DisplayStatus,
  Invoice,
  InvoiceInput,
  InvoiceRow,
  Line,
  Recipient,
  Sender,
  Status,
} from "./types";

/** An error whose message is safe and useful to show to the person using the app. */
export class UserError extends Error {}

export interface Snapshot {
  sender: Sender;
  recipient: Recipient;
  banks: BankDetails[];
}

export interface InvoiceFilter {
  clientId?: number;
  from?: string;
  to?: string;
  minCents?: number;
  maxCents?: number;
  status?: DisplayStatus;
  currency?: Currency;
  sort?: "number" | "date" | "amount";
  direction?: "asc" | "desc";
}

export type ClientInput = Omit<Client, "id" | "archived">;
export type CompanyInput = Omit<Company, "id" | "logoId">;
export type BankAccountInput = Omit<BankAccount, "id">;

type Row = Record<string, unknown>;

const COMPANY_ID = 1;

const CLIENT_COLUMNS = `id, name, contact, address, city, country, email, phone,
  additional_info AS additionalInfo, currency, archived`;

const toClient = (row: Row) => ({ ...row, archived: Boolean(row.archived) }) as unknown as Client;
const toBankAccount = (row: Row) => ({ ...row, fields: JSON.parse(row.fields as string) }) as unknown as BankAccount;

const toRecipient = (client: Client, additionalInfo: string | null): Recipient => ({
  name: client.name,
  contact: client.contact,
  address: client.address,
  city: client.city,
  country: client.country,
  email: client.email,
  phone: client.phone,
  additionalInfo: additionalInfo ?? client.additionalInfo,
});

export class Store {
  constructor(readonly db: Database.Database) {}

  // Company

  company(): Company {
    return this.db
      .prepare(
        `SELECT id, name, address, country, email, website, logo_id AS logoId, terms,
                term_days AS termDays, next_number AS nextNumber
         FROM companies WHERE id = ?`,
      )
      .get(COMPANY_ID) as Company;
  }

  saveCompany(input: CompanyInput) {
    this.db
      .prepare(
        `UPDATE companies SET name = @name, address = @address, country = @country, email = @email,
           website = @website, terms = @terms, term_days = @termDays, next_number = @nextNumber
         WHERE id = ${COMPANY_ID}`,
      )
      .run(input);
  }

  /** Logos are kept by content hash, because issued invoices keep pointing at the one they were issued with. */
  setLogo(mime: string, data: Buffer) {
    const id = createHash("sha256").update(data).digest("hex");
    this.db.transaction(() => {
      this.db.prepare("INSERT OR IGNORE INTO logos (id, mime, data) VALUES (?, ?, ?)").run(id, mime, data);
      this.db.prepare("UPDATE companies SET logo_id = ? WHERE id = ?").run(id, COMPANY_ID);
    })();
  }

  removeLogo() {
    this.db.prepare("UPDATE companies SET logo_id = NULL WHERE id = ?").run(COMPANY_ID);
  }

  logo(id: string) {
    return this.db.prepare("SELECT mime, data FROM logos WHERE id = ?").get(id) as
      | { mime: string; data: Buffer }
      | undefined;
  }

  // Bank accounts

  bankAccounts(): BankAccount[] {
    const rows = this.db.prepare("SELECT id, name, currency, heading, fields FROM bank_accounts ORDER BY id").all();
    return (rows as Row[]).map(toBankAccount);
  }

  saveBankAccount(id: number | null, input: BankAccountInput): number {
    const row = { ...input, fields: JSON.stringify(input.fields) };
    if (id === null) {
      const result = this.db
        .prepare("INSERT INTO bank_accounts (name, currency, heading, fields) VALUES (@name, @currency, @heading, @fields)")
        .run(row);
      return Number(result.lastInsertRowid);
    }
    const current = this.bankAccounts().find((account) => account.id === id);
    if (!current) throw new UserError("This bank account no longer exists.");
    if (current.currency !== input.currency) this.assertBankUnusedByDrafts(id, "change its currency");
    this.db
      .prepare(
        "UPDATE bank_accounts SET name = @name, currency = @currency, heading = @heading, fields = @fields WHERE id = @id",
      )
      .run({ ...row, id });
    return id;
  }

  deleteBankAccount(id: number) {
    this.assertBankUnusedByDrafts(id, "delete it");
    this.db.prepare("DELETE FROM bank_accounts WHERE id = ?").run(id);
  }

  private assertBankUnusedByDrafts(id: number, action: string) {
    const numbers = this.db
      .prepare(
        `SELECT number FROM invoices, json_each(bank_account_ids) AS bank
         WHERE status = 'draft' AND bank.value = ? ORDER BY number`,
      )
      .pluck()
      .all(id) as number[];
    if (numbers.length > 0) {
      const list = numbers.map(formatNumber).join(", ");
      throw new UserError(`Draft ${list} uses this bank account. Remove it there before you ${action}.`);
    }
  }

  // Clients

  clients(): ClientSummary[] {
    const rows = this.db
      .prepare(
        `SELECT ${CLIENT_COLUMNS},
           (SELECT count(*) FROM invoices WHERE client_id = clients.id) AS invoiceCount,
           (SELECT max(issue_date) FROM invoices WHERE client_id = clients.id) AS lastInvoiceDate
         FROM clients ORDER BY archived, name COLLATE NOCASE`,
      )
      .all() as Row[];
    return rows.map((row) => toClient(row) as ClientSummary);
  }

  client(id: number): Client | undefined {
    const row = this.db.prepare(`SELECT ${CLIENT_COLUMNS} FROM clients WHERE id = ?`).get(id);
    return row ? toClient(row as Row) : undefined;
  }

  saveClient(id: number | null, input: ClientInput): number {
    if (id === null) {
      const result = this.db
        .prepare(
          `INSERT INTO clients (name, contact, address, city, country, email, phone, additional_info, currency)
           VALUES (@name, @contact, @address, @city, @country, @email, @phone, @additionalInfo, @currency)`,
        )
        .run(input);
      return Number(result.lastInsertRowid);
    }
    const result = this.db
      .prepare(
        `UPDATE clients SET name = @name, contact = @contact, address = @address, city = @city, country = @country,
           email = @email, phone = @phone, additional_info = @additionalInfo, currency = @currency
         WHERE id = @id`,
      )
      .run({ ...input, id });
    if (result.changes === 0) throw new UserError("This client no longer exists.");
    return id;
  }

  setClientArchived(id: number, archived: boolean) {
    this.db.prepare("UPDATE clients SET archived = ? WHERE id = ?").run(archived ? 1 : 0, id);
  }

  deleteClient(id: number) {
    const used = this.db.prepare("SELECT 1 FROM invoices WHERE client_id = ? LIMIT 1").get(id);
    if (used) throw new UserError("This client has invoices, so it can be archived but not deleted.");
    this.db.prepare("DELETE FROM clients WHERE id = ?").run(id);
  }

  // Invoices

  /** The highest number plus one, or the company's configured minimum. Gaps are not filled. */
  nextNumber(): number {
    const highest = this.db
      .prepare("SELECT coalesce(max(number), 0) FROM invoices WHERE company_id = ?")
      .pluck()
      .get(COMPANY_ID) as number;
    return Math.max(highest + 1, this.company().nextNumber);
  }

  invoices(filter: InvoiceFilter = {}, now = today()): InvoiceRow[] {
    const where: string[] = [];
    const params: Row = { now };
    const add = (condition: string, name: string, value: unknown) => {
      if (value === undefined) return;
      where.push(condition);
      params[name] = value;
    };
    const status = "CASE WHEN i.status = 'issued' AND i.due_date < @now THEN 'overdue' ELSE i.status END";
    add("i.client_id = @clientId", "clientId", filter.clientId);
    add("i.issue_date >= @from", "from", filter.from);
    add("i.issue_date <= @to", "to", filter.to);
    add("i.total_cents >= @minCents", "minCents", filter.minCents);
    add("i.total_cents <= @maxCents", "maxCents", filter.maxCents);
    add("i.currency = @currency", "currency", filter.currency);
    add(`${status} = @status`, "status", filter.status);

    const column = { number: "i.number", date: "i.issue_date", amount: "i.total_cents" }[filter.sort ?? "date"];
    const direction = filter.direction === "asc" ? "ASC" : "DESC";
    return this.db
      .prepare(
        `SELECT i.id, i.number, i.client_id AS clientId, i.issue_date AS issueDate, i.due_date AS dueDate, i.currency,
           i.total_cents AS totalCents, ${status} AS displayStatus,
           coalesce(json_extract(i.snapshot, '$.recipient.name'), c.name) AS clientName
         FROM invoices i JOIN clients c ON c.id = i.client_id
         ${where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""}
         ORDER BY ${column} ${direction}, i.number ${direction}`,
      )
      .all(params) as InvoiceRow[];
  }

  invoice(id: number, now = today()): Invoice | undefined {
    const row = this.db.prepare("SELECT * FROM invoices WHERE id = ?").get(id) as Row | undefined;
    if (!row) return undefined;
    const status = row.status as Status;
    const clientId = row.client_id as number;
    const additionalInfo = row.additional_info as string | null;
    const bankAccountIds = JSON.parse(row.bank_account_ids as string) as number[];
    const snapshot = row.snapshot
      ? (JSON.parse(row.snapshot as string) as Snapshot)
      : this.liveDetails(clientId, additionalInfo, bankAccountIds);
    return {
      id,
      number: row.number as number,
      clientId,
      status,
      displayStatus: displayStatus(status, row.due_date as string, now),
      currency: row.currency as Currency,
      issueDate: row.issue_date as string,
      dueDate: row.due_date as string,
      paidDate: row.paid_date as string | null,
      terms: row.terms as string,
      additionalInfo,
      bankAccountIds,
      taxRateBp: row.tax_rate_bp as number,
      subtotalCents: row.subtotal_cents as number,
      taxCents: row.tax_cents as number,
      totalCents: row.total_cents as number,
      lines: this.lines(id),
      ...snapshot,
    };
  }

  private lines(invoiceId: number): Line[] {
    return this.db
      .prepare(
        `SELECT name, description, quantity_milli AS quantityMilli, unit_price_cents AS unitPriceCents
         FROM invoice_lines WHERE invoice_id = ? ORDER BY position`,
      )
      .all(invoiceId) as Line[];
  }

  private liveDetails(clientId: number, additionalInfo: string | null, bankAccountIds: number[]): Snapshot {
    const { name, address, country, email, website, logoId } = this.company();
    const client = this.client(clientId);
    if (!client) throw new UserError("Choose a client.");
    return {
      sender: { name, address, country, email, website, logoId },
      recipient: toRecipient(client, additionalInfo),
      banks: this.bankAccounts()
        .filter((account) => bankAccountIds.includes(account.id))
        .map(({ heading, fields }) => ({ heading, fields })),
    };
  }

  createInvoice(input: InvoiceInput): number {
    return this.db.transaction(() => this.insertInvoice(input, "draft", null)).immediate();
  }

  /** Also used by the import, which adds invoices that were already issued and carry their own printed details. */
  insertInvoice(input: InvoiceInput, status: Status, snapshot: Snapshot | null): number {
    this.checkInvoice(input, null);
    const { subtotal, tax, total } = invoiceTotals(
      input.lines.map((line) => lineTotal(line.quantityMilli, line.unitPriceCents)),
      0,
    );
    const result = this.db
      .prepare(
        `INSERT INTO invoices (client_id, number, status, currency, issue_date, due_date, terms, additional_info,
           bank_account_ids, subtotal_cents, tax_cents, total_cents, snapshot)
         VALUES (@clientId, @number, @status, @currency, @issueDate, @dueDate, @terms, @additionalInfo,
           @bankAccountIds, @subtotal, @tax, @total, @snapshot)`,
      )
      .run({
        ...input,
        bankAccountIds: JSON.stringify(input.bankAccountIds),
        status,
        subtotal,
        tax,
        total,
        snapshot: snapshot ? JSON.stringify(snapshot) : null,
      });
    const id = Number(result.lastInsertRowid);
    this.writeLines(id, input.lines);
    return id;
  }

  updateInvoice(id: number, input: InvoiceInput) {
    this.db
      .transaction(() => {
        const current = this.invoice(id);
        if (!current) throw new UserError("This invoice no longer exists.");
        if (current.status !== "draft") throw new UserError("Only drafts can be edited. Move the invoice back to Draft first.");
        this.checkInvoice(input, id);
        const { subtotal, tax, total } = invoiceTotals(
          input.lines.map((line) => lineTotal(line.quantityMilli, line.unitPriceCents)),
          current.taxRateBp,
        );
        this.db
          .prepare(
            `UPDATE invoices SET client_id = @clientId, number = @number, currency = @currency, issue_date = @issueDate,
               due_date = @dueDate, terms = @terms, additional_info = @additionalInfo, bank_account_ids = @bankAccountIds,
               subtotal_cents = @subtotal, tax_cents = @tax, total_cents = @total
             WHERE id = @id`,
          )
          .run({ ...input, bankAccountIds: JSON.stringify(input.bankAccountIds), subtotal, tax, total, id });
        this.db.prepare("DELETE FROM invoice_lines WHERE invoice_id = ?").run(id);
        this.writeLines(id, input.lines);
      })
      .immediate();
  }

  private checkInvoice(input: InvoiceInput, id: number | null) {
    if (!this.client(input.clientId)) throw new UserError("Choose a client.");
    if (input.dueDate < input.issueDate) throw new UserError("The due date is before the issue date.");
    const taken = this.db
      .prepare("SELECT 1 FROM invoices WHERE company_id = ? AND number = ? AND id IS NOT ?")
      .get(COMPANY_ID, input.number, id);
    if (taken) throw new UserError(`Invoice number ${formatNumber(input.number)} is already used.`);
    const accounts = this.bankAccounts();
    for (const bankId of input.bankAccountIds) {
      if (accounts.find((account) => account.id === bankId)?.currency !== input.currency) {
        throw new UserError("Choose bank accounts in the invoice currency.");
      }
    }
  }

  private writeLines(invoiceId: number, lines: Line[]) {
    const insert = this.db.prepare(
      `INSERT INTO invoice_lines (invoice_id, position, name, description, quantity_milli, unit_price_cents)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    lines.forEach((line, position) =>
      insert.run(invoiceId, position, line.name, line.description, line.quantityMilli, line.unitPriceCents),
    );
  }

  setStatus(id: number, status: Status, paidDate: string | null = null) {
    this.db
      .transaction(() => {
        const invoice = this.invoice(id);
        if (!invoice) throw new UserError("This invoice no longer exists.");
        if (!TRANSITIONS[invoice.status].includes(status)) {
          throw new UserError(`An invoice cannot go from ${STATUS_LABELS[invoice.status]} to ${STATUS_LABELS[status]}.`);
        }
        if (status === "issued" && invoice.status === "draft") {
          if (invoice.lines.length === 0) throw new UserError("Add at least one line before issuing the invoice.");
          if (!invoice.sender.name) throw new UserError("Fill in your company details before issuing the invoice.");
        }
        if (status === "paid" && !paidDate) throw new UserError("Enter the payment date.");
        const { sender, recipient, banks } = invoice;
        const snapshot = status === "draft" ? null : JSON.stringify({ sender, recipient, banks });
        this.db
          .prepare("UPDATE invoices SET status = ?, paid_date = ?, snapshot = ?, bank_account_ids = ? WHERE id = ?")
          .run(
            status,
            status === "paid" ? paidDate : null,
            snapshot,
            JSON.stringify(status === "draft" ? this.usableBankIds(invoice) : invoice.bankAccountIds),
            id,
          );
      })
      .immediate();
  }

  /** Accounts may have been deleted or moved to another currency since the invoice was issued. */
  private usableBankIds(invoice: Invoice): number[] {
    return this.bankAccounts()
      .filter((account) => account.currency === invoice.currency && invoice.bankAccountIds.includes(account.id))
      .map((account) => account.id);
  }

  /** Same content as a new draft: next number, today's date, the same payment term, and the client's current details. */
  cloneInvoice(id: number, now = today()): number {
    return this.db
      .transaction(() => {
        const source = this.invoice(id);
        if (!source) throw new UserError("This invoice no longer exists.");
        return this.insertInvoice(
          {
            clientId: source.clientId,
            number: this.nextNumber(),
            currency: source.currency,
            issueDate: now,
            dueDate: addDays(now, daysBetween(source.issueDate, source.dueDate)),
            terms: source.terms,
            additionalInfo: source.additionalInfo,
            bankAccountIds: this.usableBankIds(source),
            lines: source.lines,
          },
          "draft",
          null,
        );
      })
      .immediate();
  }

  deleteInvoice(id: number) {
    const result = this.db.prepare("DELETE FROM invoices WHERE id = ? AND status = 'draft'").run(id);
    if (result.changes === 0) throw new UserError("Only drafts can be deleted.");
  }

  // Export

  exportAll() {
    return {
      exportedAt: new Date().toISOString(),
      company: this.company(),
      logos: (this.db.prepare("SELECT id, mime, data FROM logos").all() as { id: string; mime: string; data: Buffer }[]).map(
        (logo) => ({ ...logo, data: logo.data.toString("base64") }),
      ),
      bankAccounts: this.bankAccounts(),
      clients: this.clients(),
      invoices: this.invoices({ sort: "number", direction: "asc" }).map(({ id }) => this.invoice(id)),
    };
  }
}
