// Chain access for Squatter: the one file that knows how the site talks to the register. Reads go through
// readContract (gen_call) with the retry policy in lib/rpc.ts: Studio answers "Contract not found" for a
// healthy contract for about a minute after a deploy, and a failed read is never "no data". Studio allows 30
// gen_call a minute from one browser, so every view answer is cached for 20 s in the browser and
// invalidateReads() drops the cache once a transaction is final. Every write carries the fee quoted by
// lib/fees.ts.

import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { getAddress, type Address } from "viem";

import { notify } from "./browser-store";
import { contractAddress } from "./config";
import { quoteFees } from "./fees";
import { sentence, idNumber } from "./format";
import { asObj, mapComplaint, mapCredit, mapDomain, mapPage, mapStats, num, parseView, str } from "./parse";
import { RATE_LIMITED, createReadCache, decodeTx, isMissingMethodError, noteFailure, rpc, sleep, waitForCooldown, withRetry, type RawTx } from "./rpc";
import type { Arg, Call, Complaint, DomainView, Page, Stats, TxStatus } from "./types";
import { chainName, getChainId, getSigner } from "./wallet";
import type { DemoName, Kind } from "./demo-names";

export { RATE_LIMITED };
export { contractAddress };

export const CHAIN_ID = 61999;
export const RPC_URL = "https://studio.genlayer.com/api";
export const EXPLORER_URL = "https://explorer-studio.genlayer.com";

export const NETWORK_ERROR = "could not reach the network";
export const FAUCET_REFUSED = "Studio refused the faucet request (it allows 30 requests a minute from one browser). Try again in a minute.";

export const studio = {
  ...studionet,
  rpcUrls: { ...studionet.rpcUrls, default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: "GenLayer Studio Explorer", url: EXPLORER_URL } },
};

const reader = () => createClient({ chain: studio });

const onServer = typeof window === "undefined";
const views = createReadCache<unknown>(onServer ? 0 : 20_000);

let moved = 0;
export const chainVersion = (): number => moved;
export const invalidateReads = () => {
  views.clear();
  moved++;
  notify();
};

type Fresh = { fresh?: boolean };

async function view(fn: string, args: Arg[] = [], opts: Fresh = {}): Promise<unknown> {
  const address = contractAddress();
  const key = `${address.toLowerCase()}|${fn}|${JSON.stringify(args, (_, v) => (typeof v === "bigint" ? v.toString() : v))}`;
  if (opts.fresh) views.forget(key);
  try {
    const raw = await views.get(key, () =>
      withRetry(() => reader().readContract({ address: address as Address, functionName: fn, args: args as never }), { bucket: "gen", giveUp: isMissingMethodError }),
    );
    return parseView(raw);
  } catch (e) {
    if (e instanceof Error && e.message === RATE_LIMITED) throw e;
    throw new Error(NETWORK_ERROR);
  }
}

export const PAGE = 20;

export async function readComplaint(id: string, opts: Fresh = {}): Promise<Complaint | null> {
  return mapComplaint(await view("complaint", [id], opts));
}

/** Newest first: the last `maxPages` pages of a numbered list. */
async function newest(read: (offset: number) => Promise<Page<Complaint>>, maxPages: number): Promise<Page<Complaint> & { partial: boolean }> {
  const first = await read(0);
  const pages = Math.ceil(first.total / PAGE);
  const rows = [...first.rows];
  for (let p = pages - 1, k = 1; p >= 1 && k < maxPages; p--, k++) rows.push(...(await read(p * PAGE)).rows);
  const unique = new Map(rows.map((r) => [r.id, r]));
  return { total: first.total, now: first.now, rows: [...unique.values()].sort((a, b) => idNumber(b.id) - idNumber(a.id)), partial: pages > maxPages };
}

export const readComplaints = (maxPages = 3, opts: Fresh = {}) => newest(async (o) => mapPage(await view("complaints", [o, PAGE], opts)), maxPages);

/** Every complaint, oldest first, up to `maxPages` pages: what the demo bot counts names from. */
export async function readAllComplaints(maxPages = 10, opts: Fresh = {}): Promise<Complaint[]> {
  const first = mapPage(await view("complaints", [0, PAGE], opts));
  const rows = [...first.rows];
  for (let p = 1; p * PAGE < first.total && p < maxPages; p++) rows.push(...mapPage(await view("complaints", [p * PAGE, PAGE], opts)).rows);
  return rows;
}

export const readFiledBy = (address: string, maxPages = 2, opts: Fresh = {}) =>
  newest(async (o) => mapPage(await view("complaints_by", [address.toLowerCase(), o, PAGE], opts)), maxPages);
export const readFiledAgainst = (address: string, maxPages = 2, opts: Fresh = {}) =>
  newest(async (o) => mapPage(await view("complaints_against", [address.toLowerCase(), o, PAGE], opts)), maxPages);

export async function readDomain(name: string, opts: Fresh = {}): Promise<DomainView> {
  return mapDomain(await view("domain", [name], opts));
}
export async function readCredit(address: string, opts: Fresh = {}): Promise<string> {
  return mapCredit(await view("credit", [address.toLowerCase()], opts));
}
export async function readStats(opts: Fresh = {}): Promise<Stats> {
  return mapStats(await view("stats", [], opts));
}
export async function readRules(): Promise<Record<string, unknown>> {
  return asObj(await view("rules", []));
}

// ---- writes ----------------------------------------------------------------------------------------

export async function write(call: Call): Promise<string> {
  const signer = getSigner();
  if (!signer) throw new Error("Connect a wallet first.");
  const chainId = await getChainId(signer.provider);
  if (chainId !== CHAIN_ID) throw new Error(`Your wallet is on ${chainName(chainId)}. Switch it to GenLayer Studio (chain 61999) before signing.`);
  const client = createClient({ chain: studio, account: signer.address as Address, provider: signer.provider });
  let fees;
  try {
    fees = await quoteFees(client);
  } catch {
    throw new Error("Studio did not quote the network fee for this call, so nothing was sent. Try again in a minute.");
  }
  const hash = await client.writeContract({ address: contractAddress() as Address, functionName: call.fn, args: call.args as never, value: call.value ?? 0n, fees } as never);
  if (typeof hash !== "string" || !hash.startsWith("0x")) throw new Error("The wallet returned no transaction hash.");
  return hash;
}

// ---- outcomes ------------------------------------------------------------------------------------

export { isDone, succeeded } from "./tx";

export function failureOf(s: TxStatus | null): string {
  if (!s) return "";
  if (s.undetermined) return "The validators did not reach a majority, so nothing was stored and no money moved. Sending the same call again is safe.";
  if (s.status === "CANCELED") return "The network cancelled the transaction. Nothing was stored.";
  const r = s.result;
  if (r && r.ok === false) return sentence(str(r.reason)) + (str(r.returned, "0") !== "0" ? " Everything sent came back in the same transaction." : "");
  if (s.exec === "ERROR") {
    const m = /\[(?:EXPECTED|TRANSIENT|LLM_ERROR|EXTERNAL)\]\s*([^"}\n]+)/.exec(s.message || "");
    return m ? sentence(m[1]) : sentence(s.message || "The call was refused");
  }
  return "";
}


export async function txStatus(hash: string): Promise<TxStatus> {
  const tx = await withRetry(() => rpc<RawTx | null>("eth_getTransactionByHash", [hash]), { tries: 2, bucket: "eth", ownBudget: true });
  return decodeTx(tx);
}

export async function balanceOf(address: string): Promise<bigint> {
  const hex = await withRetry(() => rpc<string>("eth_getBalance", [address, "latest"]), { tries: 3, bucket: "eth", ownBudget: true });
  return BigInt(hex || "0x0");
}

export async function faucet(address: string, opts: { stillWanted?: () => boolean } = {}): Promise<bigint> {
  const account = getAddress(address);
  const before = await balanceOf(account).catch(() => {
    throw new Error("Could not read this wallet's balance from Studio, so the faucet was not asked. Try again in a few seconds.");
  });
  let sent = false;
  for (let i = 0; i < 3 && !sent; i++) {
    await waitForCooldown("gen");
    try {
      await rpc("sim_fundAccount", { account_address: account, amount: 10e18 });
      sent = true;
    } catch (e) {
      noteFailure(e, Date.now(), "gen");
      if (i === 2) throw new Error(FAUCET_REFUSED);
      await sleep(10_000);
    }
  }
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    await sleep(2000);
    if (opts.stillWanted && !opts.stillWanted()) throw new Error("The faucet wait ended: the wallet switched accounts.");
    try {
      const now = await balanceOf(account);
      if (now !== before) return now;
    } catch {
      /* a dropped poll is not a failed faucet */
    }
  }
  throw new Error("The faucet did not credit the account within 60 s. Try again.");
}

export const txUrl = (hash: string) => `${EXPLORER_URL}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER_URL}/address/${address}`;

// ---- the demo bot -----------------------------------------------------------------------------------

export type DemoStatus = {
  online: boolean;
  reason: string;
  holder: string;
  squatter: string;
  critic: string;
  family: string;
  left: number;
  byKind: Record<Kind, number>;
  next: Record<Kind, Pick<DemoName, "name" | "shows" | "mask" | "says">[]>;
};

export const EMPTY_KINDS = { bad_faith: 0, legitimate: 0, unclear: 0 };

export async function readDemoStatus(): Promise<DemoStatus> {
  const off = (reason: string): DemoStatus => ({ online: false, reason, holder: "", squatter: "", critic: "", family: "", left: 0, byKind: EMPTY_KINDS, next: { bad_faith: [], legitimate: [], unclear: [] } });
  try {
    const res = await fetch("/api/demo/status", { cache: "no-store" });
    const b = asObj(await res.json());
    const a = (v: unknown) => (/^0x[0-9a-f]{40}$/.test(str(v)) ? str(v) : "");
    const k = asObj(b.byKind);
    const n = asObj(b.next);
    const list = (v: unknown) => (Array.isArray(v) ? v.map(asObj).map((d) => ({ name: str(d.name), shows: str(d.shows), mask: str(d.mask), says: str(d.says) })) : []);
    return {
      online: b.online === true,
      reason: str(b.reason),
      holder: a(b.holder),
      squatter: a(b.squatter),
      critic: a(b.critic),
      family: a(b.family),
      left: num(b.left),
      byKind: { bad_faith: num(k.bad_faith), legitimate: num(k.legitimate), unclear: num(k.unclear) },
      next: { bad_faith: list(n.bad_faith), legitimate: list(n.legitimate), unclear: list(n.unclear) },
    };
  } catch {
    return off("the site's server did not answer");
  }
}

export type DemoMove = "respond" | "appeal" | "file_against";
export type DemoAnswer = { ok: true; hash: string; note: string; step?: string } | { ok: false; reason: string; retryAfter?: number };

export async function askDemo(move: DemoMove, target: { complaint?: string; address?: string; kind?: Kind }): Promise<DemoAnswer> {
  try {
    const res = await fetch("/api/demo/move", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ move, ...target }) });
    const ans = asObj(await res.json());
    if (ans.ok === true && /^0x[0-9a-fA-F]{64}$/.test(str(ans.hash))) return { ok: true, hash: str(ans.hash), note: str(ans.note), step: str(ans.step) };
    return { ok: false, reason: sentence(str(ans.reason, "the demo bot did not answer")), retryAfter: num(ans.retryAfter) || undefined };
  } catch {
    return { ok: false, reason: "The site's server did not answer. Try again in a minute." };
  }
}
