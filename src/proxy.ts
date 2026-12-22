import { NextResponse, type NextRequest } from "next/server";

// The app has no login. Accepting only local host names stops other websites from reaching it
// through a domain that points at 127.0.0.1 (DNS rebinding).
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!LOCAL_HOSTS.has(host)) return new NextResponse("This app is available on this computer only.", { status: 403 });
  return NextResponse.next();
}
