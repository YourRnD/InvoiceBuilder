# Importing existing invoices

`npm run import` reads `data/import.json` and loads it into an empty database. To use another file, run `npm run import -- path/to/file.json`.

The import loads everything or nothing. It stops if the app already has clients or invoices, or if a calculated total differs from the printed one.

```json
{
  "company": {
    "name": "Example Studio", "address": "", "country": "Poland", "email": "me@example.com", "website": "example.com",
    "terms": "Please pay the invoice before the Due date", "termDays": 7, "nextNumber": 1
  },
  "logo": { "mime": "image/png", "base64": "..." },
  "bankAccounts": [
    {
      "key": "eur", "name": "Main EUR", "currency": "EUR", "heading": "Bank details",
      "fields": [{ "label": "IBAN", "value": "XX00 0000" }]
    }
  ],
  "clients": [
    {
      "key": "acme", "name": "Acme Ltd", "contact": "", "address": "", "city": "", "country": "Poland",
      "email": "", "phone": "", "additionalInfo": "", "currency": "EUR"
    }
  ],
  "invoices": [
    {
      "number": 1, "client": "acme", "status": "paid", "currency": "EUR",
      "issueDate": "2026-01-10", "dueDate": "2026-01-17", "terms": "",
      "bankAccounts": ["eur"], "expectedTotalCents": 23250,
      "sender": { "name": "Example Studio", "address": "", "country": "Poland", "email": "", "website": "" },
      "recipient": {
        "name": "Acme Ltd", "contact": "", "address": "", "city": "", "country": "Poland",
        "email": "", "phone": "", "additionalInfo": ""
      },
      "lines": [{ "name": "Development", "description": "", "quantityMilli": 7500, "unitPriceCents": 3100 }]
    }
  ]
}
```

- `key` values only connect the parts of this file.
- `status` is `issued`, `paid` or `cancelled`.
- `quantityMilli` is the quantity times 1,000, and `unitPriceCents` is the price times 100.
- `sender` and `recipient` are the details printed on that invoice. They can differ from the current ones.
- `company`, `logo`, `bankAccounts`, `clients` and `invoices` are all optional.
