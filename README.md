# Invoice Builder

A small app for creating invoices and exporting them to PDF. It runs on your own computer and keeps everything in one SQLite file. There is no account, no server and no login.

- Clients, company details, logo and several bank accounts
- Invoices in USD and EUR with automatic totals and numbering
- Statuses: Draft, Issued, Paid, Cancelled, and Overdue, which is set automatically
- Filters by client, date, amount, status and currency
- Clone, PDF export, and export of all data as JSON

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm start
```

Open http://localhost:3000. The first start builds the app; later starts take a moment. To use another port, run `PORT=4000 npm start`.

To update, run `git pull && npm install`, then `npm start` again. Your data is not touched.

## Your data

The database is `data/invoices.sqlite`. The whole `data` folder is ignored by git, so your clients and invoices never reach the repository. Set `DATABASE_PATH` to keep the file elsewhere.

| Task | How |
| --- | --- |
| Back up | `npm run backup`, or `npm run backup -- /path/to/folder`. Safe while the app is running |
| Restore | Stop the app, delete `data/invoices.sqlite*`, and copy a backup to `data/invoices.sqlite` |
| Export as JSON | Company page, **Export all data** |
| Import existing invoices | `npm run import`, see [docs/import.md](docs/import.md) |

## How invoices behave

- A draft always shows the current company, client and bank details. Marking it as issued stores a copy of them, so later edits do not change invoices you already sent.
- Issued invoices are locked. Move one back to Draft to correct it; it keeps its number and picks up the current details. Paid and cancelled invoices must go back to Issued first.
- The next number is the highest existing number plus one. Gaps are not filled.
- Tax is 0%. The rate is stored on each invoice, but there is no screen to change it yet.

## Security

The app listens on `127.0.0.1` only and rejects requests for other host names. **It has no login, so do not put it on a public server as it is.**

## Development

```bash
npm run dev        # development server
npm test           # unit tests
npm run typecheck
```

| Path | Contents |
| --- | --- |
| `src/lib/store.ts` | All reads and writes, and the invoice rules |
| `src/lib/db.ts` | Connection and migrations |
| `src/lib/actions.ts` | Server actions called by the forms |
| `src/pdf/InvoicePdf.tsx` | The PDF layout |
| `src/app`, `src/components` | Screens |

Money is stored in cents and quantities in thousandths, both as integers. This repository is public: use invented names in tests, issues and screenshots.

## License

MIT. The Lato font in `assets/fonts` is under the SIL Open Font License.
