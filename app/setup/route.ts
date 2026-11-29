import {handleDiniyah} from "@/lib/server-api";
import type {NextRequest} from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handler(request: NextRequest): Promise<Response> {
  // Normalize to the known public origin behind Caddy/Cloudflare.
  const publicOrigin = process.env.APP_ORIGIN || "https://diniyah.banihusen.web.id";
  const source = new URL(request.url);
  const publicUrl = new URL(source.pathname + source.search, publicOrigin);
  return handleDiniyah(new Request(publicUrl, request));
}
export {handler as GET,handler as POST,handler as PATCH,handler as DELETE};
