// The demo bot, server side only (imported by app/api/demo/*). It holds one throwaway Studio secret, DEMO_KEY,
// and derives four accounts from it (lib/demo-key.ts). It signs only what lib/demo-script.ts allows now, with
// the fixed words in lib/demo-names.ts: a demo registrant's response, a demo registrant's appeal of a
// bad-faith reading (with the deposit it needs), and the holder's complaint against a visitor's address on the
// next unused demo name. Nothing a visitor types is ever signed: a visitor names a move, a complaint, a kind
// and their own address at most. The key is never logged, never returned and never written anywhere.

import { createAccount, createClient } from "genlayer-js";
import { getAddress, type Address } from "viem";

import { balanceOf, contractAddress, readAllComplaints, readComplaint, readCredit, studio, type DemoAnswer, type DemoStatus } from "./chain";
import { deriveAll, keyProblem, type DemoAccounts } from "./demo-key";
import { DEMO_LIMITS, createLimiter } from "./demo-limit";
import { DEMO_NAMES, namesLeft, usedNames, type Kind } from "./demo-names";
import { appealMove, fileAgainstMove, respondMove, type BotAddrs } from "./demo-script";
import { quoteFees } from "./fees";
import { FINAL_STATUSES, decodeTx, rpc, sleep, statusName, type RawTx } from "./rpc";

const G = 10n ** 18n;
export const RPC_DOWN = "Studio's RPC did not answer; try again in a minute";
const noBalance = (who: string) => `the demo ${who} account holds too little GEN and Studio's faucet did not top it up`;

let derived: { raw: string; value: DemoAccounts | null } | null = null;
function accounts(): DemoAccounts | null {
  const raw = process.env.DEMO_KEY ?? "";
  if (!derived || derived.raw !== raw) derived = { raw, value: deriveAll(raw) };
  return derived.value;
}
const addrsOf = (a: DemoAccounts): BotAddrs => ({ holder: a.holder.address, squatter: a.squatter.address, critic: a.critic.address, family: a.family.address });

/** Each account signs from its own balance; Studio's faucet refills one that holds less than it needs. */
async function ensureBalance(address: string, need: bigint): Promise<boolean> {
  if ((await balanceOf(address)) >= need) return true;
  try {
    await rpc("sim_fundAccount", { account_address: getAddress(address), amount: 20e18 });
  } catch {
    return false;
  }
  for (let i = 0; i < 6; i++) {
    await sleep(2000);
    try {
      if ((await balanceOf(address)) >= need) return true;
    } catch {
      /* one dropped read */
    }
  }
  return false;
}

let usedCache: { at: number; value: Set<string> } | null = null;
async function used(fresh = false): Promise<Set<string>> {
  if (!fresh && usedCache && Date.now() - usedCache.at < 20_000) return usedCache.value;
  const value = usedNames(await readAllComplaints(10, { fresh: true }));
  usedCache = { at: Date.now(), value };
  return value;
}

const off = (reason: string, extra: Partial<DemoStatus> = {}): DemoStatus => ({
  online: false,
  reason,
  holder: "",
  squatter: "",
  critic: "",
  family: "",
  left: 0,
  byKind: { bad_faith: 0, legitimate: 0, unclear: 0 },
  next: { bad_faith: [], legitimate: [], unclear: [] },
  ...extra,
});

let cached: { at: number; value: DemoStatus } | null = null;

/** Whether the demo bot can act now, how many demo names are left, and exactly why not when it cannot. */
export async function demoStatusNow(opts: { fresh?: boolean } = {}): Promise<DemoStatus> {
  const problem = keyProblem(process.env.DEMO_KEY);
  if (problem) return off(problem);
  const a = accounts();
  if (!a) return off("the key set does not derive four usable accounts; set another DEMO_KEY");
  const base = addrsOf(a);
  if (!opts.fresh && cached && Date.now() - cached.at < 15_000) return cached.value;
  try {
    if (!(await ensureBalance(a.holder.address, 2n * G))) return off(noBalance("holder"), base);
    for (const r of ["squatter", "critic", "family"] as const) if (!(await ensureBalance(a[r].address, 2n * G))) return off(noBalance(r), base);
    const left = namesLeft(await used(opts.fresh));
    const slim = (k: Kind) => left.next[k].map((d) => ({ name: d.name, shows: d.shows, mask: d.mask, says: d.says }));
    const value: DemoStatus = {
      online: left.left > 0,
      reason: left.left > 0 ? "" : `all ${DEMO_NAMES.length} demo names on this register are used`,
      ...base,
      left: left.left,
      byKind: left.byKind,
      next: { bad_faith: slim("bad_faith"), legitimate: slim("legitimate"), unclear: slim("unclear") },
    };
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return off(RPC_DOWN, base);
  }
}

const limiter = createLimiter(DEMO_LIMITS);
/** Complaints the holder files against visitors, per connection and per address, per day: each one uses a name. */
const AGAINST_PER_DAY = 3;
const againstBy = new Map<string, number[]>();
const recent = (key: string) => (againstBy.get(key) ?? []).filter((t) => t > Date.now() - 86_400_000);

const inflight = new Map<string, { hash: string; at: number }>();
async function stillMoving(address: string): Promise<boolean> {
  const last = inflight.get(address);
  if (!last) return false;
  if (Date.now() - last.at > DEMO_LIMITS.sentHoldMs) {
    inflight.delete(address);
    return false;
  }
  try {
    const tx = await rpc<RawTx | null>("eth_getTransactionByHash", [last.hash]);
    if (tx && FINAL_STATUSES.has(statusName(tx.status))) {
      inflight.delete(address);
      return false;
    }
  } catch {
    /* not readable now: still moving, as far as anyone can tell */
  }
  return true;
}

// One signature at a time: the demo accounts never race each other.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

async function sign(key: `0x${string}`, address: string, functionName: string, args: (string | number)[], value: bigint): Promise<string> {
  const hash = await serial(async () => {
    const client = createClient({ chain: studio, account: createAccount(key) });
    const fees = await quoteFees(client);
    return client.writeContract({ address: contractAddress() as Address, functionName, args, value, fees } as never);
  });
  if (typeof hash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error("no hash");
  inflight.set(address, { hash, at: Date.now() });
  return hash;
}

async function follow(hash: string, ms: number) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    await sleep(3000);
    try {
      const tx = await rpc<RawTx | null>("eth_getTransactionByHash", [hash]);
      if (tx && FINAL_STATUSES.has(statusName(tx.status))) return decodeTx(tx);
    } catch {
      /* a dropped poll */
    }
  }
  return null;
}

export type ServerAnswer = { status: number; body: DemoAnswer };
const no = (status: number, reason: string, retryAfter?: number): ServerAnswer => ({ status, body: retryAfter ? { ok: false, reason, retryAfter } : { ok: false, reason } });
const yes = (hash: string, note = "", step = ""): ServerAnswer => ({ status: 200, body: { ok: true, hash, note, step } });

export type Want = { move: "respond" | "appeal" | "file_against"; complaint: string; address: string; kind: Kind };

/** POST /api/demo/move: one move of the demo bot, if lib/demo-script.ts allows it now. */
export async function sendMove(want: Want, client: string): Promise<ServerAnswer> {
  const s = await demoStatusNow();
  if (!s.online && !(want.move !== "file_against" && s.holder)) return no(503, "the demo bot is offline: " + s.reason);
  const a = accounts()!;
  const addrs = addrsOf(a);
  const lim = limiter.attempt(`${want.move}:${want.complaint}:${want.address}`, Date.now());
  if (!lim.ok) return no(429, `the demo bot was asked that a moment ago; try again in ${lim.retryAfter} s`, lim.retryAfter);
  try {
    const now = Math.floor(Date.now() / 1000);
    if (want.move === "file_against") {
      const byClient = recent("c:" + client);
      const byAddress = recent("a:" + want.address);
      if (byClient.length >= AGAINST_PER_DAY || byAddress.length >= AGAINST_PER_DAY)
        return no(429, `the demo holder files at most ${AGAINST_PER_DAY} complaints a day against one visitor; every one uses up a demo name`);
      const m = fileAgainstMove(want.address, want.kind, await used(true), addrs);
      if (typeof m === "string") return no(409, m);
      if (m.move !== "file_against") return no(409, "not a filing");
      if (await stillMoving(addrs.holder)) return no(409, "the demo holder's last transaction is not final yet; try again in a minute", 30);
      againstBy.set("c:" + client, [...byClient, Date.now()]);
      againstBy.set("a:" + want.address, [...byAddress, Date.now()]);
      const hash = await sign(a.holder.key, addrs.holder, "file_complaint", m.args, m.value);
      usedCache = null;
      cached = null;
      return yes(hash, `The Lumarro holder is filing a complaint against ${m.name.name}, naming your address as its registrant`);
    }
    const c = await readComplaint(want.complaint, { fresh: true });
    if (want.move === "respond") {
      const m = respondMove(c, addrs, now);
      if (typeof m === "string") return no(409, m);
      if (m.move !== "respond") return no(409, "not a response");
      if (await stillMoving(addrs[m.signer])) return no(409, "the demo registrant's last transaction is not final yet; try again in a minute", 30);
      return yes(await sign(a[m.signer].key, addrs[m.signer], "respond", [m.complaint, m.text], m.value), "The demo registrant is answering and staking the same bond");
    }
    const m = appealMove(c, addrs, now);
    if (typeof m === "string") return no(409, m);
    if (m.move !== "appeal") return no(409, "not an appeal");
    if (await stillMoving(addrs[m.signer])) return no(409, "the demo registrant's last transaction is not final yet; try again in a minute", 30);
    const credit = BigInt(await readCredit(addrs[m.signer], { fresh: true }));
    if (credit < m.stake) {
      // Step one of two: the appeal is staked from credit, so the registrant deposits first. The page asks again
      // once this deposit is final.
      const hash = await sign(a[m.signer].key, addrs[m.signer], "deposit", [], m.stake - credit);
      const done = await follow(hash, 45_000);
      if (!done) return yes(hash, "The demo registrant is depositing the appeal stake first; press Appeal again once it is final", "deposit");
      const fresh = BigInt(await readCredit(addrs[m.signer], { fresh: true }));
      if (fresh < m.stake) return yes(hash, "The deposit is final; press Appeal again and the registrant appeals", "deposit");
      inflight.delete(addrs[m.signer]);
    }
    return yes(await sign(a[m.signer].key, addrs[m.signer], "appeal", [m.complaint, m.text], 0n), "The demo registrant is appealing: a second, final reading");
  } catch {
    // Nothing of the error goes out: it is the network's, and it is not the visitor's business.
    return no(502, "Studio did not take the demo bot's transaction; try again in a minute");
  }
}
