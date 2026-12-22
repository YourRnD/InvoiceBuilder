import { isDate } from "./dates";
import { CURRENCIES, parseMoney } from "./money";
import { DISPLAY_STATUSES } from "./status";
import type { InvoiceFilter } from "./store";

export type SearchParams = Record<string, string | string[] | undefined>;

const oneOf = <T extends string>(allowed: readonly T[], value: string) => allowed.find((item) => item === value);

export function parseId(text: string | undefined): number | undefined {
  return text && /^[1-9]\d{0,14}$/.test(text) ? Number(text) : undefined;
}

/** Invalid values are ignored, so an edited address never breaks the page. */
export function parseFilter(params: SearchParams): InvoiceFilter {
  const get = (name: string) => {
    const value = params[name];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const date = (name: string) => (isDate(get(name)) ? get(name) : undefined);
  return {
    clientId: parseId(get("client")),
    from: date("from"),
    to: date("to"),
    minCents: parseMoney(get("min")) ?? undefined,
    maxCents: parseMoney(get("max")) ?? undefined,
    status: oneOf(DISPLAY_STATUSES, get("status")),
    currency: oneOf(CURRENCIES, get("currency")),
    sort: oneOf(["number", "date", "amount"] as const, get("sort")) ?? "date",
    direction: oneOf(["asc", "desc"] as const, get("dir")) ?? "desc",
  };
}
