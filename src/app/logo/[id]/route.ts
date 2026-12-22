import { getStore } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const logo = getStore().logo((await params).id);
  if (!logo) return new Response("Logo not found", { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: { "Content-Type": logo.mime, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
