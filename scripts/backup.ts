import fs from "node:fs";
import path from "node:path";
import { databasePath, getStore } from "../src/lib/db";

// SQLite's own backup is safe while the app is running; copying the file by hand is not.
const directory = process.argv[2] ?? "data/backups";
fs.mkdirSync(directory, { recursive: true });
const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
const target = path.join(directory, `invoices-${stamp}.sqlite`);
await getStore().db.backup(target);
console.log(`Backed up ${databasePath()} to ${target}`);
