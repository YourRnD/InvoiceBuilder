import { today } from "@/lib/dates";
import { getStore } from "@/lib/db";

export async function GET() {
  return new Response(JSON.stringify(getStore().exportAll(), null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="invoice-builder-${today()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
