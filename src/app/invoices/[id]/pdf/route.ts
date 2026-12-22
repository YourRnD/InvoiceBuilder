import { getStore } from "@/lib/db";
import { formatNumber } from "@/lib/money";
import { parseId } from "@/lib/params";
import { renderInvoicePdf } from "@/pdf/InvoicePdf";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const store = getStore();
  const invoice = store.invoice(parseId((await params).id) ?? 0);
  if (!invoice) return new Response("Invoice not found", { status: 404 });
  const { logoId } = invoice.sender;
  const pdf = await renderInvoicePdf(invoice, logoId ? store.logo(logoId) : undefined);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Invoice - ${formatNumber(invoice.number)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
