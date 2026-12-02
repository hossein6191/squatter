// Everything the demo bot may sign, and when. The bot holds four accounts derived from DEMO_KEY: the Lumarro
// mark holder and three registrants. It makes three kinds of move, each only on a demo name and only with
// words fixed in lib/demo-names.ts, never with anything a visitor typed:
//
//   respond       a bot registrant named by a visitor's complaint answers it, staking the same bond
//   appeal        a bot registrant appeals a bad-faith reading against it (depositing 2 x bond first)
//   file_against  the holder files on the next unused demo name, naming the visitor's address as registrant
//
// botMove() is the whole rulebook: the complaint as the chain shows it, the four addresses and the chain's
// clock in, one allowed move or the reason it is not allowed out. Pure, so node runs it in tests/unit.

import { DEMO_BUSINESS, DEMO_MARK, demoName, namesLeft, pageUrlOf, BOT_APPEAL, type DemoName, type Kind } from "./demo-names.ts";
import type { Complaint } from "./types.ts";

export type BotAddrs = { holder: string; squatter: string; critic: string; family: string };
export type BotRole = "squatter" | "critic" | "family";

const G = 10n ** 18n;
/** The bot answers bonds up to this size: it is the visitor's money that sets the stake. */
export const MAX_BOT_BOND = G;
/** The bond and window of a complaint the holder files against a visitor. */
export const AGAINST_BOND = G / 10n;
export const AGAINST_WINDOW = 720;
/** A move needs this much of its window left: the transaction needs time to land. */
export const MARGIN = 45;

export type Move =
  | { move: "respond"; signer: BotRole; complaint: string; text: string; value: bigint }
  | { move: "appeal"; signer: BotRole; complaint: string; text: string; stake: bigint }
  | { move: "file_against"; signer: "holder"; args: (string | number)[]; value: bigint; name: DemoName };

export function botOf(addrs: BotAddrs, address: string): BotRole | null {
  const a = address.toLowerCase();
  if (a === addrs.squatter) return "squatter";
  if (a === addrs.critic) return "critic";
  if (a === addrs.family) return "family";
  return null;
}

/** Is this complaint on a demo name, read from the demo page for that name? */
export const onDemoName = (c: Complaint) => !!demoName(c.domain) && c.url === pageUrlOf(c.domain);

export function respondMove(c: Complaint | null, addrs: BotAddrs, now: number): Move | string {
  if (!c) return "no such complaint on the register";
  const bot = botOf(addrs, c.registrant);
  if (!bot) return `${c.id} does not name a demo registrant; only its own registrant can answer it`;
  if (!onDemoName(c)) return `${c.id} is not on a demo name, so the demo registrant does not answer it`;
  if (c.status !== "filed") return `${c.id} is ${c.status}; a response is taken only while it is filed`;
  if (now >= c.respondBy - MARGIN) return `the response window of ${c.id} is closed or about to close`;
  if (BigInt(c.bond) > MAX_BOT_BOND) return "the demo registrant answers bonds of up to 1 GEN";
  return { move: "respond", signer: bot, complaint: c.id, text: demoName(c.domain)!.reply, value: BigInt(c.bond) };
}

export function appealMove(c: Complaint | null, addrs: BotAddrs, now: number): Move | string {
  if (!c) return "no such complaint on the register";
  const bot = botOf(addrs, c.registrant);
  if (!bot) return `${c.id} does not name a demo registrant`;
  if (!onDemoName(c)) return `${c.id} is not on a demo name`;
  if (c.status !== "decided" || c.outcome !== "bad_faith") return `the demo registrant appeals only a bad-faith reading inside its appeal window; ${c.id} is ${c.status}${c.outcome ? " (" + c.outcome + ")" : ""}`;
  if (now >= c.appealBy - MARGIN) return `the appeal window of ${c.id} is closed or about to close`;
  if (BigInt(c.bond) > MAX_BOT_BOND) return "the demo registrant appeals bonds of up to 1 GEN";
  return { move: "appeal", signer: bot, complaint: c.id, text: BOT_APPEAL, stake: 2n * BigInt(c.bond) };
}

export function fileAgainstMove(visitor: string, kind: Kind, used: Set<string>, addrs: BotAddrs): Move | string {
  const v = visitor.toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(v)) return "connect a wallet first: the complaint names your address";
  if (v === addrs.holder || botOf(addrs, v)) return "that is one of the demo bot's own addresses";
  const name = namesLeft(used, 1).next[kind][0];
  if (!name) return `no unused ${kind.replace("_", "-")} demo name is left`;
  return {
    move: "file_against",
    signer: "holder",
    name,
    value: AGAINST_BOND,
    args: [name.name, DEMO_MARK, DEMO_BUSINESS, pageUrlOf(name.name), v, AGAINST_WINDOW, name.says],
  };
}
