import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { Store } from "./store";

/** Each entry upgrades the database by one version. Append new entries; never edit released ones. */
const MIGRATIONS = [
  `
  CREATE TABLE logos (
    id TEXT PRIMARY KEY,
    mime TEXT NOT NULL,
    data BLOB NOT NULL
  );
  CREATE TABLE companies (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    logo_id TEXT REFERENCES logos(id),
    terms TEXT NOT NULL DEFAULT 'Please pay the invoice before the Due date',
    term_days INTEGER NOT NULL DEFAULT 7,
    next_number INTEGER NOT NULL DEFAULT 1
  );
  INSERT INTO companies (id, name) VALUES (1, '');
  CREATE TABLE bank_accounts (
    id INTEGER PRIMARY KEY,
    company_id INTEGER NOT NULL DEFAULT 1 REFERENCES companies(id),
    name TEXT NOT NULL,
    currency TEXT NOT NULL CHECK (currency IN ('USD', 'EUR')),
    heading TEXT NOT NULL,
    fields TEXT NOT NULL
  );
  CREATE TABLE clients (
    id INTEGER PRIMARY KEY,
    company_id INTEGER NOT NULL DEFAULT 1 REFERENCES companies(id),
    name TEXT NOT NULL,
    contact TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    additional_info TEXT NOT NULL DEFAULT '',
    currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'EUR')),
    archived INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE invoices (
    id INTEGER PRIMARY KEY,
    company_id INTEGER NOT NULL DEFAULT 1 REFERENCES companies(id),
    client_id INTEGER NOT NULL REFERENCES clients(id),
    number INTEGER NOT NULL CHECK (number > 0),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'paid', 'cancelled')),
    currency TEXT NOT NULL CHECK (currency IN ('USD', 'EUR')),
    issue_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    paid_date TEXT,
    terms TEXT NOT NULL DEFAULT '',
    additional_info TEXT,
    bank_account_ids TEXT NOT NULL DEFAULT '[]',
    tax_rate_bp INTEGER NOT NULL DEFAULT 0,
    subtotal_cents INTEGER NOT NULL,
    tax_cents INTEGER NOT NULL,
    total_cents INTEGER NOT NULL,
    snapshot TEXT,
    UNIQUE (company_id, number),
    CHECK ((status = 'draft') = (snapshot IS NULL))
  );
  CREATE INDEX invoices_client ON invoices(client_id);
  CREATE TABLE invoice_lines (
    invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    quantity_milli INTEGER NOT NULL,
    unit_price_cents INTEGER NOT NULL,
    PRIMARY KEY (invoice_id, position)
  );
  `,
];

export function openDatabase(file: string): Database.Database {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.transaction(() => {
    const version = db.pragma("user_version", { simple: true }) as number;
    if (version > MIGRATIONS.length) throw new Error("This database was created by a newer version of the app.");
    for (const sql of MIGRATIONS.slice(version)) db.exec(sql);
    db.pragma(`user_version = ${MIGRATIONS.length}`);
  }).immediate();
  return db;
}

export const databasePath = () => path.resolve(/* turbopackIgnore: true */ process.env.DATABASE_PATH ?? "data/invoices.sqlite");

// Kept on globalThis so hot reloads in development reuse one connection.
const shared = globalThis as unknown as { invoiceStore?: Store };

export function getStore(): Store {
  shared.invoiceStore ??= new Store(openDatabase(databasePath()));
  return shared.invoiceStore;
}
