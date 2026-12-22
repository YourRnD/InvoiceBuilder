import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isDate, today } from "@/lib/dates";
import { formatMoney, formatQuantity, invoiceTotals, lineTotal, parseMoney, parseQuantity } from "@/lib/money";

describe("money", () => {
  it.each([["35", 3500], ["35.5", 3550], ["1,234.50", 123450], ["1,234", 123400], ["7,5", 750], [" 0.07 ", 7]])("parses %s", (text, cents) => {
    expect(parseMoney(text)).toBe(cents);
  });
  it.each(["", "abc", "-5", "1.234", "1e3", ".5"])("rejects %j", (text) => expect(parseMoney(text)).toBeNull());
  it("parses fractional quantities", () => {
    expect(parseQuantity("7.5")).toBe(7500);
    expect(parseQuantity("0.125")).toBe(125);
  });
  it("rounds half a cent up", () => {
    expect(lineTotal(500, 1)).toBe(1);
    expect(lineTotal(499, 1)).toBe(0);
    expect(lineTotal(333, 1000)).toBe(333);
  });
  it("adds tax from a rate in hundredths of a percent", () => {
    expect(invoiceTotals([1000, 2000], 0)).toEqual({ subtotal: 3000, tax: 0, total: 3000 });
    expect(invoiceTotals([1000], 2300)).toEqual({ subtotal: 1000, tax: 230, total: 1230 });
  });
  it("formats like the original invoices", () => {
    expect(formatMoney(210_000, "USD")).toBe("$ 2,100.00");
    expect(formatMoney(5, "EUR")).toBe("€ 0.05");
    expect(formatMoney(123_456_789, "EUR")).toBe("€ 1,234,567.89");
    expect(formatQuantity(50_000)).toBe("50");
    expect(formatQuantity(7_500)).toBe("7.5");
  });
});

describe("dates", () => {
  it("uses the local calendar day", () => expect(today(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05"));
  it("counts and adds days across a clock change", () => {
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });
  it("rejects impossible dates", () => {
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("2026-02-28")).toBe(true);
  });
});
