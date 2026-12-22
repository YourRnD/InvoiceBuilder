import fs from "node:fs";
import { databasePath, getStore } from "../src/lib/db";
import { importData } from "../src/lib/import";

const file = process.argv[2] ?? "data/import.json";
const result = importData(getStore(), JSON.parse(fs.readFileSync(file, "utf8")));
console.log(`Imported ${result.clients} clients, ${result.bankAccounts} bank accounts and ${result.invoices} invoices into ${databasePath()}`);
