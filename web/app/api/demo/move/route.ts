// POST /api/demo/move {"move": "respond" | "appeal" | "file_against", "complaint": "D3", "address": "0x…",
// "kind": "bad_faith" | "legitimate" | "unclear"}: one move of the demo bot, signed only when
// lib/demo-script.ts allows it now. Answers {ok, hash, note, step} or {ok: false, reason}.

import { sendMove, type Want } from "@/lib/demo-server";
import { isAddress, parseComplaintId } from "@/lib/format";
import { KINDS, type Kind } from "@/lib/demo-names";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// An appeal may wait up to 45 seconds for its deposit to be final.
export const maxDuration = 60;

const MOVES: Want["move"][] = ["respond", "appeal", "file_against"];
const noStore = { "cache-control": "no-store" };

export async function POST(request: Request) {
  let want: Want | null = null;
  try {
    const text = await request.text();
    if (text.length > 300) throw new Error("too long");
    const b = JSON.parse(text) as Record<string, unknown>;
    const move = String(b.move ?? "") as Want["move"];
    const kind = (KINDS.includes(String(b.kind) as Kind) ? String(b.kind) : "legitimate") as Kind;
    const address = String(b.address ?? "").trim().toLowerCase();
    if (MOVES.includes(move)) want = { move, complaint: parseComplaintId(String(b.complaint ?? "")), address: isAddress(address) ? address : "", kind };
  } catch {
    want = null;
  }
  if (!want || (want.move === "file_against" ? !want.address : !want.complaint))
    return Response.json({ ok: false, reason: 'send {"move": "respond", "complaint": "D1"} or {"move": "file_against", "address": "0x…", "kind": "legitimate"}' }, { status: 400, headers: noStore });
  const client = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const answer = await sendMove(want, client);
  return Response.json(answer.body, { status: answer.status, headers: noStore });
}
