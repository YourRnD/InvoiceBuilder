/** Money is stored as integer cents and quantities as integer thousandths, so sums never drift. */

export const CURRENCIES = ["USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

const SYMBOLS: Record<Currency, string> = { USD: "$", EUR: "€" };

function parseFixed(text: string, decimals: number): number | null {
  const clean = text.trim().replace(/\s/g, "");
  // "1,234.50" uses commas for thousands; a lone comma ("7,5") is a decimal separator.
  const normal = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(clean) ? clean.replaceAll(",", "") : clean.replace(",", ".");
  const match = /^(\d{1,9})(?:\.(\d*))?$/.exec(normal);
  if (!match) return null;
  const fraction = match[2] ?? "";
  if (fraction.length > decimals) return null;
  return Number(match[1]) * 10 ** decimals + Number(fraction.padEnd(decimals, "0") || 0);
}

export const parseMoney = (text: string) => parseFixed(text, 2);
export const parseQuantity = (text: string) => parseFixed(text, 3);

export function lineTotal(quantityMilli: number, unitPriceCents: number): number {
  const product = BigInt(quantityMilli) * BigInt(unitPriceCents);
  return Number((product + 500n) / 1000n);
}

export function invoiceTotals(lineTotals: number[], taxRateBp: number) {
  const subtotal = lineTotals.reduce((sum, value) => sum + value, 0);
  const tax = Number((BigInt(subtotal) * BigInt(taxRateBp) + 5000n) / 10000n);
  return { subtotal, tax, total: subtotal + tax };
}

/** "2,100.00" */
export function formatAmount(cents: number): string {
  const digits = String(Math.abs(cents)).padStart(3, "0");
  const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ",");
  return `${cents < 0 ? "-" : ""}${whole}.${digits.slice(-2)}`;
}

/** "$ 2,100.00" */
export const formatMoney = (cents: number, currency: Currency) => `${SYMBOLS[currency]} ${formatAmount(cents)}`;

/** Trailing zeros are dropped: 7500 -> "7.5", 50000 -> "50". */
export const formatQuantity = (milli: number) => String(milli / 1000);

export const formatNumber = (number: number) => String(number).padStart(4, "0");
