// GET /api/demo/status: whether the demo bot can act now, the four public addresses it derives from DEMO_KEY
// (the Lumarro holder and three registrants), how many demo names are left on the demo register and the next
// ones in hand-out order, and exactly why not when it cannot ("no key set", a key that is not a private key,
// Studio not answering, a demo account the faucet did not top up, every name used). The key is never echoed.

import { demoStatusNow } from "@/lib/demo-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return Response.json(await demoStatusNow(), { headers: { "cache-control": "no-store" } });
}
