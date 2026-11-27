/* Squatter against GenLayer Studio (chain 61999, Studio v0.123, GenVM v0.4), with throwaway accounts.
 *
 *   npm ci                                                          # genlayer-js 2.0.0 and viem 2.56.8, pinned
 *   node tests/on_chain/smoke.mjs <owner>/<repo> <commit>           # the whole run, about an hour
 *   RESUME=1 node tests/on_chain/smoke.mjs <owner>/<repo> <commit>  # continue a run that was cut off
 *   STATE=/some/dir/run.json ...                                    # the state file: keys, address, every step
 *
 * The validators read the demo sites from raw.githubusercontent.com, pinned to one commit, so the page every node
 * fetches is the same bytes. The register is deployed with the archive prefix
 * https://raw.githubusercontent.com/<owner>/<repo>/<commit>/pages/, and each complaint's page is that prefix, the
 * disputed name, then /index.html. The script fetches every page itself before it deploys anything, and stops if
 * one is not served exactly as it is in this checkout (and if the missing snapshot does not answer 404).
 *
 * Every deploy and write carries the fee distribution and deposit quoted by estimateTransactionFees, and every
 * transaction is checked for its status (FINALIZED) and its execution result (FINISHED_WITH_RETURN, or
 * FINISHED_WITH_ERROR where a refusal is the point). Accounts the script generates and funds with sim_fundAccount;
 * no key is ever printed:
 *   HOLDER    the Lumarro mark holder (a fictional maker of bicycle lights): files every complaint, deploys
 *   OUTLET    holds lumarro-outlet.example, a page posing as Lumarro's customer centre: responds, appeals, loses
 *   CRITIC    holds honest-lumarro.example, a rider's review site: responds, wins, flagged reverse hijacking
 *   FAMILY    holds lu-marro.example, a garden diary that also offers the name for sale: responds, unclear
 *   STRANGER  has no part in any complaint and tries what only the parties may do
 *   SELLER    holds lumarro-store.example (for sale), lumarro-gone.example (no page) and lumarro-lights.example;
 *             a real address that is never funded and never answers
 *
 *   A  deploy; two refused filings (a 0.001 GEN bond, a mark the name does not carry), every atto back; six
 *      complaints at 0.2 GEN each (store and gone with 15-minute windows, the rest 25 minutes).
 *   B  HOLDER withdraws the lights complaint before any response. STRANGER responds, OUTLET responds with half the
 *      bond: refused, the value back. OUTLET, CRITIC and FAMILY respond. HOLDER asks for the store reading while
 *      its window runs, STRANGER asks for one: refused before any fetch.
 *   C  outlet: bad faith APAAAAA (waits for an appeal); honest: denied AAAAPAA, reverse hijacking; lu: unclear
 *      PAAAAAP, final. HOLDER appeals its own win: refused. OUTLET deposits 0.4 GEN and appeals: the second
 *      reading agrees, the appeal bond to HOLDER, transfer ordered. A new complaint against that name: refused.
 *   D  after its window, the silent store: bad faith PAAAAAA; the missing snapshot: unreadable (404). The honest
 *      complaint finalized early: refused; after its appeal window: denied, both bonds to CRITIC. The store
 *      finalized: transfer ordered. HOLDER complains about honest-lumarro.example again: repeat, bonds back.
 *   E  the views, the deployed code against contracts/squatter.py byte for byte, the contract's balance against
 *      what it owes, every credit withdrawn, the contract left holding nothing, and the money table per account,
 *      less the fees its own transactions were charged.
 *
 * A round no majority carried stores nothing and takes nothing (decide and appeal carry no value): the call is
 * sent again and both transactions are kept. Every step is saved as it is made, so RESUME=1 continues without
 * sending anything twice.
 */
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { generatePrivateKey } from "viem/accounts";
import { getAddress } from "viem";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RPC = "https://studio.genlayer.com/api";
const EXPLORER = "https://explorer-studio.genlayer.com";
const STATE = process.env.STATE || join(tmpdir(), "squatter-smoke-state.json");
const RECORD = process.env.RECORD || STATE.replace(/\.json$/, "") + "-record.json";
const FILE = new URL("../../contracts/squatter.py", import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toISOString().slice(11, 19);
const rpc = async (m, p) => {
  let last;
  for (let i = 0; i < 90; i++) {
    try {
      const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) });
      const j = await r.json();
      if (j.error && (j.error.code === -32029 || j.error.code === -32429 || r.status === 429)) { await sleep(((j.error.data?.retry_after_seconds) || 20) * 1000); continue; }
      if (j.error) { last = new Error(m + ": " + JSON.stringify(j.error).slice(0, 200)); await sleep(6000); continue; }
      return j.result;
    } catch (e) { last = e; await sleep(4000); }
  }
  throw last;
};
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${d ? "  - " + d : ""}`); return !!c; };
const GEN = 10n ** 18n;
const gen = (v) => (Number(v) / 1e18).toString();
const tally = (v) => `${v.agree} agree, ${v.disagree} disagree, ${v.idle} idle`;
const sha = (b) => createHash("sha256").update(b).digest("hex");
const big = (k, v) => (typeof v === "bigint" ? v.toString() : v);

// ---------- where the validators will read the pages ----------
const REPO = String(process.argv[2] || process.env.REPO || "").trim();
const COMMIT = String(process.argv[3] || process.env.COMMIT || "").trim();
if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(REPO) || !/^[0-9a-f]{40}$/.test(COMMIT)) {
  console.log("usage: node tests/on_chain/smoke.mjs <owner>/<repo> <commit>   (the commit the pages/ folder was pushed in, 40 hex)");
  process.exit(2);
}
const PREFIX = `https://raw.githubusercontent.com/${REPO}/${COMMIT}/pages/`;
if (PREFIX.length > 120) { console.log(`${PREFIX} is longer than the contract's 120-character archive prefix; use a shorter repository name.`); process.exit(2); }
const D = { outlet: "lumarro-outlet.example", honest: "honest-lumarro.example", store: "lumarro-store.example", lu: "lu-marro.example", gone: "lumarro-gone.example", lights: "lumarro-lights.example" };
const PAGE = Object.fromEntries(Object.entries(D).map(([k, d]) => [k, PREFIX + d + "/index.html"]));
for (const name of ["outlet", "honest", "store", "lu"]) {
  const local = readFileSync(new URL(`../../pages/${D[name]}/index.html`, import.meta.url), "utf8");
  let there = "";
  try { const r = await fetch(PAGE[name]); there = r.ok ? await r.text() : ""; } catch (e) { there = ""; }
  if (there !== local) { console.log(`${PAGE[name]}\ndoes not serve pages/${D[name]}/index.html as it is in this checkout. Push the repository and pass that commit.`); process.exit(2); }
}
{ const r = await fetch(PAGE.gone); if (r.status !== 404) { console.log(`${PAGE.gone} must answer 404 (the missing snapshot); it answered ${r.status}`); process.exit(2); } }
// what every validator should fingerprint: the contract's _visible and _collapsed, judged whole
const visible = (text) => {
  const pieces = text.slice(0, 32000).split("<");
  let out = pieces[0];
  for (const piece of pieces.slice(1)) {
    const close = piece.indexOf(">");
    if (close === -1) out += "<" + piece;
    else if (/^(script|style)/.test(piece.slice(0, 6).toLowerCase())) out += " ";
    else out += " " + piece.slice(close + 1);
  }
  return out;
};
const fpOf = (name) => sha(visible(readFileSync(new URL(`../../pages/${D[name]}/index.html`, import.meta.url), "utf8")).slice(0, 32000).split(/\s+/).filter(Boolean).join(" ")).slice(0, 16);

// ---------- state ----------
const st = existsSync(STATE) && process.env.RESUME ? JSON.parse(readFileSync(STATE, "utf8")) : {};
st.keys = st.keys || {}; st.steps = st.steps || {}; st.views = st.views || {}; st.order = st.order || []; st.ids = st.ids || {};
const SOURCE_SHA = sha(readFileSync(FILE));
if (st.source_sha256 && st.source_sha256 !== SOURCE_SHA) { console.log(`the state file ${STATE} belongs to a run of another contract file; start without RESUME, or name another STATE`); process.exit(2); }
if (st.commit && st.commit !== COMMIT) { console.log(`This saved run used commit ${st.commit}; continue it with that commit, or start without RESUME.`); process.exit(2); }
st.source_sha256 = SOURCE_SHA; st.commit = COMMIT; st.repo = REPO; st.prefix = PREFIX;
const save = () => {
  writeFileSync(STATE, JSON.stringify(st, big, 1));
  const { keys, ...shown } = st;       // the record carries no key
  writeFileSync(RECORD, JSON.stringify(shown, big, 1));
};
const ROLES = {
  holder: "HOLDER, the Lumarro mark holder, who files every complaint and deploys the contract",
  outlet: "OUTLET, who holds lumarro-outlet.example, responds, appeals and loses",
  critic: "CRITIC, who holds honest-lumarro.example and responds",
  family: "FAMILY, who holds lu-marro.example and responds",
  stranger: "STRANGER, who has no part in any complaint",
};
for (const k of Object.keys(ROLES)) st.keys[k] = st.keys[k] || generatePrivateKey();
const acct = {}, client = {};
for (const k of Object.keys(ROLES)) { acct[k] = createAccount(st.keys[k]); client[k] = createClient({ chain: studionet, account: acct[k] }); }
const rd = createClient({ chain: studionet });
st.accounts = Object.fromEntries(Object.keys(ROLES).map((k) => [k, getAddress(acct[k].address)]));
save();

const need = (value, what) => {
  if (value === undefined || value === null || value === "") {
    ok(`the receipt carries ${what}`, false, "stopping: nothing after this step can be sent without it");
    st.checks = { pass, fail }; save();
    process.exit(1);
  }
  return value;
};

const balance = async (a) => BigInt(await rpc("eth_getBalance", [a, "latest"]) || "0x0");
const nonceOf = async (a) => Number(BigInt(await rpc("eth_getTransactionCount", [a, "latest"]) || "0x0"));
const fundOnce = async (k, whole) => {
  st.funded = st.funded || {};
  if (st.funded[k]) return;
  await rpc("sim_fundAccount", { account_address: getAddress(acct[k].address), amount: whole * 1e18 });
  for (let i = 0; i < 20 && (await balance(acct[k].address)) === 0n; i++) await sleep(3000);
  st.funded[k] = String(await balance(acct[k].address)); save();
};

// ---------- fees: quoted by the network for every transaction ----------
const feesFor = async (who) => {
  const q = await client[who].estimateTransactionFees();
  if (!q?.distribution || q.feeValue === undefined) throw new Error("the network gave no fee quote");
  return { distribution: q.distribution, ...(q.messageAllocations ? { messageAllocations: q.messageAllocations } : {}), feeValue: q.feeValue };
};

// ---------- transactions ----------
const errText = (e) => String(e?.details || e?.shortMessage || e?.cause?.message || e?.message || e);
const sendRaw = async (who, what, make) => {
  const addr = acct[who].address;
  for (let i = 0; ; i++) {
    const n0 = await nonceOf(addr);
    try { return await make(); } catch (e) {
      const text = errText(e);
      if (i >= 8) throw e;
      console.log(`      ${what} was not taken (${text.slice(0, 90)}); looking again in 20s`);
      await sleep(20000);
      if ((await nonceOf(addr)) > n0) {
        const list = await rpc("sim_getTransactionsForAddress", [addr]);
        const hit = (list || []).find((t) => String(t.from_address).toLowerCase() === addr.toLowerCase() && Number(t.nonce) === n0);
        if (hit?.hash) return hit.hash;
        throw new Error(what + " landed but its hash could not be read back");
      }
    }
  }
};
const countVotes = (t) => { let a = 0, d = 0, idl = 0; for (const k in (t.consensus_data?.votes || {})) { const v = t.consensus_data.votes[k]; if (v === "agree") a++; else if (v === "disagree") d++; else idl++; } return { agree: a, disagree: d, idle: idl }; };
const wait = async (tx) => {
  let stuck = 0;
  for (let i = 0; i < 900; i++) {
    await sleep(4000);
    const t = await rpc("eth_getTransactionByHash", [tx]);
    if (t?.status === "FINALIZED") {
      const lr = t.consensus_data?.leader_receipt, one = Array.isArray(lr) ? lr[0] : lr;
      let msg = "";
      try { msg = Buffer.from(one.result, "base64").toString("utf8").replace(/[^\x20-\x7e]/g, " ").trim(); } catch (e) {}
      const v = countVotes(t);
      return { tx, status: t.status, result: t.result_name || "", exec: t.txExecutionResultName || "", msg, votes: v, applied: v.agree * 2 > v.agree + v.disagree + v.idle, address: t.data?.contract_address || t.to_address || "", fee_deposit: String(t.fees?.deposit || "0") };
    }
    if (t?.status === "UNDETERMINED" && (stuck = stuck + 1) > 150) return { tx, status: "UNDETERMINED", result: t.result_name || "", exec: "", msg: "UNDETERMINED", votes: countVotes(t), applied: false, address: "", fee_deposit: "0" };
    if (t?.status === "CANCELED") return { tx, status: "CANCELED", result: "", exec: "", msg: "CANCELED", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
    if (i > 0 && i % 75 === 0) console.log(`      [${stamp()}] still ${t?.status || "unknown"} after ${Math.round(i * 4 / 60)} minutes: ${tx}`);
  }
  return { tx, status: "TIMEOUT", result: "", exec: "", msg: "TIMEOUT", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
};
const jsonOf = (msg) => { const b = String(msg).indexOf("{"); if (b === -1) return null; try { return JSON.parse(String(msg).slice(b)); } catch (e) { return null; } };

// What a step moved for its sender, fees aside, read off its own receipt: value it kept, value it returned, value
// a withdrawal paid out. Every payout of this contract goes to credit, so nobody but the sender moves in a step.
const contractDelta = (fn, value, j, exec) => {
  if (exec !== "FINISHED_WITH_RETURN") return 0n;   // a raised call takes nothing
  if (fn === "withdraw") return BigInt(j?.withdrawn || 0);
  if (j && j.ok === false) return -value + BigInt(j.returned || 0);
  return -value;
};

// One step: a signed transaction with fees, its status and execution result, its tally, what it returned, and the
// sender's balance before and after. The fee is what the balance moved beyond the receipt's own movement; it must
// be at least zero and at most the deposit the transaction carried. A balance that does not fit is read once more
// a few seconds later before it is failed: an emitted transfer can land a moment after the receipt.
const call = async (id, who, fn, args = [], opt = {}) => {
  const value = opt.value || 0n;
  if (!st.steps[id]) { st.steps[id] = { id, who, fn, args: args.map(String), value: String(value), tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    let r;
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, fn, () => client[who].writeContract({ address: st.contract, functionName: fn, args, ...(value ? { value } : {}), fees }));
        save();
      }
      r = await wait(rec.pending);
      const j = jsonOf(r.msg);
      const want = contractDelta(fn, value, j, r.exec);
      let after = await balance(acct[who].address);
      let charged = want - (after - BigInt(rec.before));
      if (charged < 0n || charged > BigInt(rec.fee_quote)) { await sleep(8000); after = await balance(acct[who].address); charged = want - (after - BigInt(rec.before)); }
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg, moved: String(want), fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} ${fn}(${args.map((x) => String(x).slice(-32)).join(", ")})${value ? " +" + gen(value) + " GEN" : ""}  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  fee ${gen(charged)}`);
      if (r.msg === "TIMEOUT" || rec.tries.length >= 4) break;
      if (!r.applied && (fn === "decide" || fn === "appeal")) { console.log("      the validators did not carry that round (" + tally(r.votes) + "), so nothing was stored; sending it again"); continue; }
      break;
    }
    rec.done = true; save();
  }
  const last = rec.tries[rec.tries.length - 1];
  return { ...last, j: jsonOf(last.msg), tries: rec.tries };
};
const done = (r) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_RETURN";
const feeOk = (r) => BigInt(r.fee) >= 0n && BigInt(r.fee) <= BigInt(r.fee_quote);
const refused = (r, words) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_ERROR" && r.msg.includes(words) && feeOk(r);
const votes = (r) => r.tries.map((t) => tally(t.votes)).join(", then ");

const deploy = async (id, who) => {
  if (!st.steps[id]) { st.steps[id] = { id, who, fn: "deploy squatter.py", args: [], value: "0", tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    const code = readFileSync(FILE, "utf8");
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, "deploy", () => client[who].deployContract({ code, args: [PREFIX], leaderOnly: false, fees }));
        save();
      }
      const r = await wait(rec.pending);
      const charged = BigInt(rec.before) - (await balance(acct[who].address));
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg.slice(0, 300), moved: "0", fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.address = r.address; rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} deploy squatter.py  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  ${r.address}`);
      if (r.applied || r.msg === "TIMEOUT" || rec.tries.length >= 3) break;
    }
    rec.done = true; save();
  }
  return { address: rec.address, ...rec.tries[rec.tries.length - 1] };
};

// ---------- reads: paced, and made again on a 429 or on "Contract not found" ----------
let lastRead = 0;
const read = async (fn, args = []) => {
  for (let i = 0; i < 30; i++) {
    const gap = 3500 - (Date.now() - lastRead);
    if (gap > 0) await sleep(gap);
    lastRead = Date.now();
    try { return JSON.parse(String(await rd.readContract({ address: st.contract, functionName: fn, args }))); } catch (e) {
      if (i === 29) return { error: "VIEW ERROR " + fn + ": " + errText(e).slice(0, 100) };
      await sleep(/rate|429|limit/i.test(errText(e)) ? 25000 : 10000);
    }
  }
};
const seen = async (id, fn, args = []) => { if (!st.views[id]) { st.views[id] = { fn, args, at: stamp(), out: await read(fn, args) }; save(); } return st.views[id].out; };
const untilPast = async (cid, instant, what) => {
  for (;;) {
    const row = await read("complaint", [cid]);
    const now = Number(row.now > 0 ? row.now : Math.floor(Date.now() / 1000));
    const left = Number(instant) - now;
    if (left <= -5) return;
    console.log(`      [${stamp()}] waiting ${left + 20} s, by the chain clock, for ${what}`);
    await sleep((left + 20) * 1000);
  }
};

// SELLER holds lumarro-store.example, lumarro-gone.example and lumarro-lights.example and never sends anything:
// only its address is used, so the never-answering registrant is a real account that is never funded.
st.keys.seller = st.keys.seller || generatePrivateKey();
const SELLER = getAddress(createAccount(st.keys.seller).address);
st.accounts.seller = SELLER; save();

// ---------- the demonstration: the same complaints and pages as tests/test_pure.py ----------
const MARK = "Lumarro", BUSINESS = "bicycle lights and lamps";
const BOND = GEN / 5n, LOW = GEN / 1000n;
const W_LONG = 1500, W_SHORT = 900;
const SAYS = {
  outlet: "The page poses as our own customer centre and asks our customers for their passwords.",
  honest: "The name carries our mark and the page talks about nothing but our products.",
  store: "The name is offered for sale to us and to our competitors.",
  lu: "The name carries our mark and is offered for sale.",
  gone: "The name carries our mark.",
  lights: "The name carries our mark.",
};
const REPLY = {
  outlet: "We are an independent support service for Lumarro owners and we have never claimed to be Lumarro.",
  honest: "This is my own review site. It is not Lumarro, it sells nothing and it says so on the page.",
  lu: "This is my personal garden diary; Lu Marro is my own name and I have used it for years.",
};
const APPEAL = "Read the page again: it is an independent support service and never says it is Lumarro.";

await fundOnce("holder", 5); await fundOnce("outlet", 2); await fundOnce("critic", 2); await fundOnce("family", 2); await fundOnce("stranger", 1);
if (!st.start) { st.start = {}; for (const k of Object.keys(ROLES)) st.start[k] = String(await balance(acct[k].address)); st.started = new Date().toISOString(); save(); }
console.log(`[${stamp()}] ${Object.keys(ROLES).map((k) => k.toUpperCase().padEnd(9) + st.accounts[k] + "  " + ROLES[k]).join("\n           ")}\n           SELLER    ${SELLER}  holds three names and never answers\n           archive prefix ${PREFIX}`);
const policy = await client.holder.estimateTransactionFees();
ok("the network charges fees (Studio v0.123), and quotes a deposit for every transaction", policy?.policy?.enabled === true && BigInt(policy.feeValue) > 0n, `fee deposit quoted ${gen(policy.feeValue)} GEN`);

const fileArgs = (k, reg, w, mark = MARK) => [D[k], mark, BUSINESS, PAGE[k], reg, w, SAYS[k]];
const okRow = (r) => done(r) && r.j?.ok === true && feeOk(r);
const back = (r, words, value) => done(r) && r.j?.ok === false && String(r.j?.reason).includes(words) && r.j?.returned === String(value) && r.moved === "0" && feeOk(r);

// ================================================================ A
console.log(`\n[${stamp()}] ---- A: deploy, and the complaints filed`);
const dep = await deploy("deploy", "holder");
st.contract = need(dep.address, "the contract address"); save();
ok(`HOLDER deploys squatter.py with the archive prefix, with fees: FINALIZED and FINISHED_WITH_RETURN`, dep.status === "FINALIZED" && dep.exec === "FINISHED_WITH_RETURN", `${dep.tx}  ${tally(dep.votes)}  ${st.contract}`);
{
  const low = await call("fileLow", "holder", "file_complaint", fileArgs("outlet", st.accounts.outlet, W_LONG), { value: LOW });
  ok("HOLDER files with a 0.001 GEN bond: refused, every atto back in the same transaction", back(low, "the bond, sent with the call", LOW), `${votes(low)}  ${low.j?.reason}`);
  const nomark = await call("fileNoMark", "holder", "file_complaint", fileArgs("outlet", st.accounts.outlet, W_LONG, "Corvane"), { value: BOND });
  ok("HOLDER files under a mark the name does not carry: refused, the bond back", back(nomark, "must appear in the disputed name", BOND), `${votes(nomark)}  ${nomark.j?.reason}`);
  const plan = [["D_store", "store", SELLER, W_SHORT], ["D_gone", "gone", SELLER, W_SHORT], ["D_outlet", "outlet", st.accounts.outlet, W_LONG],
    ["D_honest", "honest", st.accounts.critic, W_LONG], ["D_lu", "lu", st.accounts.family, W_LONG], ["D_lights", "lights", SELLER, W_SHORT]];
  for (const [id, k, reg, w] of plan) {
    const r = await call(id, "holder", "file_complaint", fileArgs(k, reg, w), { value: BOND });
    st.ids[k] = need(r.j?.complaint, "the id of the complaint on " + D[k]); st.ids[k + "_by"] = r.j?.respond_by; save();
    ok(`HOLDER files ${st.ids[k]} against ${D[k]}: 0.2 GEN bond, ${w / 60}-minute window, read from the archive`, okRow(r) && r.j?.source === "archive" && r.j?.registrant === reg.toLowerCase(), `${votes(r)}  ${r.msg.slice(0, 150)}`);
  }
}
const I = st.ids;

// ================================================================ B
console.log(`\n[${stamp()}] ---- B: responses, a withdrawal and refusals`);
{
  const early = await call("decideStoreEarly", "holder", "decide", [I.store]);
  ok(`HOLDER asks for the reading of ${I.store} while its registrant may still respond: refused before any fetch`, refused(early, "may respond to " + I.store + " until"), `${votes(early)}  ${early.msg.slice(0, 120)}`);
  const wd = await call("withdrawLights", "holder", "withdraw_complaint", [I.lights]);
  ok(`HOLDER withdraws ${I.lights} before any response: the 0.2 GEN bond back to its credit`, okRow(wd) && wd.j?.status === "withdrawn" && wd.j?.returned === String(BOND), `${votes(wd)}  ${wd.msg.slice(0, 120)}`);
  const sr = await call("strangerResponds", "stranger", "respond", [I.outlet, REPLY.outlet], { value: BOND });
  ok(`STRANGER responds to ${I.outlet}: refused, the value back`, back(sr, "only the registrant named", BOND), `${votes(sr)}  ${sr.j?.reason}`);
  const half = await call("outletHalf", "outlet", "respond", [I.outlet, REPLY.outlet], { value: BOND / 2n });
  ok(`OUTLET responds with half the bond: refused, the value back`, back(half, "stakes the complaint's bond", BOND / 2n), `${votes(half)}  ${half.j?.reason}`);
  for (const [id, who, k] of [["outletResponds", "outlet", "outlet"], ["criticResponds", "critic", "honest"], ["familyResponds", "family", "lu"]]) {
    const r = await call(id, who, "respond", [I[k], REPLY[k]], { value: BOND });
    ok(`${who.toUpperCase()} responds to ${I[k]} with the 0.2 GEN bond`, okRow(r) && r.j?.status === "answered", `${votes(r)}  fee ${gen(r.fee)}`);
  }
  const sd = await call("strangerDecides", "stranger", "decide", [I.outlet]);
  ok(`STRANGER asks for the reading of ${I.outlet}: refused`, refused(sd, "only the complainant or the registrant"), `${votes(sd)}  ${sd.msg.slice(0, 120)}`);
}

// ================================================================ C
console.log(`\n[${stamp()}] ---- C: one consensus round per complaint, every validator fetching the page itself`);
const reading = async (id, who, k, outcome, mask, extra = () => true, words = "") => {
  const r = await call(id, who, "decide", [I[k]]);
  ok(`${who.toUpperCase()} asks for the reading of ${I[k]} (${D[k]}): ${outcome} ${mask}${words}`, done(r) && r.applied && r.j?.outcome === outcome && r.j?.mask === mask && feeOk(r) && extra(r.j), `${votes(r)}  ${JSON.stringify({ outcome: r.j?.outcome, mask: r.j?.mask, fp: r.j?.fp, why: r.j?.why, reverse_hijack: r.j?.reverse_hijack, status: r.j?.status, repeat_of: r.j?.repeat_of })}`);
  return r;
};
{
  await reading("readOutlet", "holder", "outlet", "bad_faith", "APAAAAA", (j) => j.fp === fpOf("outlet") && j.status === "decided", ": it poses as the mark holder; waits for an appeal");
  await reading("readHonest", "critic", "honest", "denied", "AAAAPAA", (j) => j.fp === fpOf("honest") && j.reverse_hijack === true && j.status === "decided", ": a review site, reverse hijacking flagged");
  await reading("readLu", "holder", "lu", "unclear", "PAAAAAP", (j) => j.fp === fpOf("lu") && j.status === "final", ": for sale and a personal site at once; both bonds back at once");
  const wrong = await call("holderAppeals", "holder", "appeal", [I.outlet, APPEAL]);
  ok(`HOLDER, who won ${I.outlet}, appeals it: refused`, refused(wrong, "only the respondent of " + I.outlet), `${votes(wrong)}  ${wrong.msg.slice(0, 120)}`);
  const dep2 = await call("outletDeposits", "outlet", "deposit", [], { value: 2n * BOND });
  ok("OUTLET deposits 0.4 GEN of credit for the appeal bond", okRow(dep2) && dep2.j?.credit === String(2n * BOND), `${votes(dep2)}`);
  const ap = await call("outletAppeals", "outlet", "appeal", [I.outlet, APPEAL]);
  ok(`OUTLET appeals ${I.outlet}: the second reading agrees, bad faith is final, the 0.4 GEN appeal bond to HOLDER, transfer ordered`, done(ap) && ap.applied && ap.j?.second === "bad_faith" && ap.j?.final === "bad_faith" && ap.j?.upheld === true && ap.j?.mask === "APAAAAA" && ap.j?.transfer_ordered === true && ap.j?.appeal_bond_to === st.accounts.holder.toLowerCase() && feeOk(ap), `${votes(ap)}  ${JSON.stringify({ second: ap.j?.second, mask: ap.j?.mask, upheld: ap.j?.upheld })}`);
  const again = await call("fileOrdered", "stranger", "file_complaint", [D.outlet, MARK, BUSINESS, PAGE.outlet, st.accounts.outlet, W_SHORT, ""], { value: BOND });
  ok(`STRANGER files again against ${D.outlet}: refused, it was already ordered transferred`, back(again, "already ordered transferred in " + I.outlet, BOND), `${votes(again)}  ${again.j?.reason}`);
}

// ================================================================ D
console.log(`\n[${stamp()}] ---- D: the silent registrant, the missing page, the appeal windows, a repeat`);
{
  if (!st.steps.readStore?.done) await untilPast(I.store, Number(I.store_by || 0), `${I.store}'s response window to close`);
  await reading("readStore", "holder", "store", "bad_faith", "PAAAAAA", (j) => j.fp === fpOf("store") && j.status === "decided", ": the registrant never answered; the name is offered for sale");
  if (!st.steps.readGone?.done) await untilPast(I.gone, Number(I.gone_by || 0), `${I.gone}'s response window to close`);
  await reading("readGone", "holder", "gone", "unreadable", "-------", (j) => j.why === "status" && j.fp === "" && j.status === "final", ": the snapshot answers 404; recorded, both bonds back");
  const early = await call("finalizeHonestEarly", "critic", "finalize", [I.honest]);
  ok(`CRITIC finalizes ${I.honest} inside its appeal window: refused`, refused(early, "runs until"), `${votes(early)}  ${early.msg.slice(0, 120)}`);
  const hon = await read("complaint", [I.honest]);
  if (!st.steps.finalizeHonest?.done) await untilPast(I.honest, Number(hon.appeal_by || 0), `${I.honest}'s appeal window to close`);
  const fh = await call("finalizeHonest", "critic", "finalize", [I.honest]);
  ok(`CRITIC finalizes ${I.honest}: denied, reverse hijacking, both bonds to CRITIC`, okRow(fh) && fh.j?.final === "denied" && fh.j?.reverse_hijack === true && fh.j?.to_respondent === String(2n * BOND), `${votes(fh)}  ${fh.msg.slice(0, 160)}`);
  const sto = await read("complaint", [I.store]);
  if (!st.steps.finalizeStore?.done) await untilPast(I.store, Number(sto.appeal_by || 0), `${I.store}'s appeal window to close`);
  const fs = await call("finalizeStore", "holder", "finalize", [I.store]);
  ok(`HOLDER finalizes ${I.store}: bad faith by default, transfer ordered, its own bond back`, okRow(fs) && fs.j?.final === "bad_faith" && fs.j?.transfer_ordered === true && fs.j?.to_complainant === String(BOND), `${votes(fs)}  ${fs.msg.slice(0, 160)}`);
  const re = await call("D_repeat", "holder", "file_complaint", fileArgs("honest", st.accounts.critic, W_LONG), { value: BOND });
  st.ids.repeat = need(re.j?.complaint, "the id of the repeat complaint"); save();
  ok(`HOLDER files ${st.ids.repeat} against ${D.honest} again, the same page`, okRow(re), `${votes(re)}`);
  const rr = await call("criticRespondsAgain", "critic", "respond", [I.repeat, REPLY.honest], { value: BOND });
  ok(`CRITIC responds to ${I.repeat}`, okRow(rr), `${votes(rr)}`);
  const r = await call("readRepeat", "holder", "decide", [I.repeat]);
  ok(`HOLDER asks for the reading of ${I.repeat}: repeat of ${I.honest}, the same page text already decided; both bonds back`, done(r) && r.applied && r.j?.outcome === "repeat" && r.j?.repeat_of === I.honest && r.j?.mask === "AAAAPAA" && r.j?.fp === fpOf("honest") && r.j?.status === "final" && feeOk(r), `${votes(r)}  ${JSON.stringify({ outcome: r.j?.outcome, repeat_of: r.j?.repeat_of })}`);
}

// ================================================================ E
console.log(`\n[${stamp()}] ---- E: the views, the code, the money`);
{
  const o = await seen("complaintOutlet", "complaint", [I.outlet]);
  ok(`complaint(${I.outlet}): final bad faith, appealed and upheld, transfer ordered, 0.8 GEN to HOLDER`, o.status === "final" && o.final_outcome === "bad_faith" && o.appeal_outcome === "bad_faith" && o.appellant === "respondent" && o.transfer_ordered === true && o.to_complainant === String(4n * BOND) && o.response === REPLY.outlet, JSON.stringify({ status: o.status, final: o.final_outcome, to_complainant: o.to_complainant }));
  const dm = await seen("domainOutlet", "domain", [D.outlet]);
  ok(`domain(${D.outlet}): transfer ordered in ${I.outlet}, nothing open`, dm.transfer_ordered_in === I.outlet && dm.open === "" && dm.total === 1, JSON.stringify(dm).slice(0, 160));
  const dh = await seen("domainHonest", "domain", [D.honest]);
  ok(`domain(${D.honest}): two complaints, denied then repeat, no transfer`, dh.total === 2 && dh.transfer_ordered_in === "" && (dh.rows || []).map((x) => x.final_outcome).join(",") === "denied,repeat", JSON.stringify((dh.rows || []).map((x) => [x.complaint, x.final_outcome])));
  const by = await seen("byHolder", "complaints_by", [st.accounts.holder, 0, 20]);
  ok("complaints_by(HOLDER): seven complaints, every outcome on the record", by.total === 7 && (by.rows || []).map((x) => x.final_outcome || x.status).join(",") === "bad_faith,unreadable,bad_faith,denied,unclear,withdrawn,repeat", JSON.stringify((by.rows || []).map((x) => [x.complaint, x.final_outcome || x.status])));
  const stats = await seen("stats", "stats", []);
  ok("stats(): 7 complaints; 2 bad faith, 1 denied (reverse hijack), 1 unclear, 1 unreadable, 1 repeat, 1 withdrawn; 1 appeal upheld; 5 refused payments; no bond held", stats.complaints === 7 && stats.bad_faith === 2 && stats.denied === 1 && stats.reverse_hijack === 1 && stats.unclear === 1 && stats.unreadable === 1 && stats.repeat === 1 && stats.withdrawn === 1 && stats.appeals === 1 && stats.appeals_upheld === 1 && stats.refused_payments === 5 && stats.bonds_held === "0", JSON.stringify(stats));
  const rules = await seen("rules", "rules", []);
  ok("rules(): the seven questions word for word, the outcome rule and the transfer limit", Object.keys(rules.standard || {}).join(",") === "sale,pose,divert,parked,critic,business,personal" && rules.outcomes?.bad_faith === "some bad-faith factor P, and every legitimate use A" && String(rules.transfer).includes("cannot move a real domain name"), Object.keys(rules).join(","));

  const file = readFileSync(FILE);
  const chain = Buffer.from(String(await rpc("gen_getContractCode", [st.contract])), "base64");
  st.code = { address: st.contract, bytes: chain.length, sha256: sha(chain), file_bytes: file.length, file_sha256: sha(file), identical: Buffer.compare(chain, file) === 0 };
  save();
  ok(`the code deployed at ${st.contract} is byte for byte contracts/squatter.py`, st.code.identical, `${chain.length} bytes, sha256 ${st.code.sha256}`);

  const owedBefore = await read("stats", []);
  let held = await balance(st.contract);
  if (String(held) !== owedBefore.balance_owed) { await sleep(8000); held = await balance(st.contract); }
  ok("before the withdrawals the contract holds exactly what it owes: every credit, no bond", String(held) === owedBefore.balance_owed && owedBefore.bonds_held === "0", `${gen(held)} GEN held, ${gen(owedBefore.balance_owed)} owed`);

  // HOLDER: 0.8 from the outlet, its own bond back from store, lu, gone, lights and the repeat; CRITIC: both bonds of
  // the denial plus its own repeat bond back; FAMILY: its own bond back from the unclear reading
  const CREDIT = { holder: 4n * BOND + 5n * BOND, critic: 3n * BOND, family: BOND };
  for (const who of ["holder", "critic", "family"]) {
    const r = await call("withdraw_" + who, who, "withdraw", []);
    ok(`${who.toUpperCase()} withdraws its ${gen(CREDIT[who])} GEN of credit`, done(r) && r.j?.withdrawn === String(CREDIT[who]) && feeOk(r), `${votes(r)}  fee ${gen(r.fee)}`);
  }
  for (const who of ["outlet", "stranger"]) {
    const none = await call("withdraw_" + who, who, "withdraw", []);
    ok(`${who.toUpperCase()} withdraws with no credit: refused`, refused(none, "this address holds no credit"), `${votes(none)}`);
  }
  const owed = await read("stats", []);
  held = await balance(st.contract);
  if (held !== 0n) { await sleep(8000); held = await balance(st.contract); }
  ok("the contract ends holding nothing and owing nothing", held === 0n && owed.balance_owed === "0" && owed.credit === "0", `${held} held, ${owed.balance_owed} owed`);

  st.end = {}; for (const k of Object.keys(ROLES)) st.end[k] = String(await balance(acct[k].address));
  st.ended = new Date().toISOString(); save();
  const table = {}, fees = {};
  for (const k of Object.keys(ROLES)) { table[k] = 0n; fees[k] = 0n; }
  for (const id of st.order) { const s = st.steps[id]; for (const t of s.tries) { table[s.who] += BigInt(t.moved); fees[s.who] += BigInt(t.fee); } }
  const WANT = { holder: 2n * BOND, outlet: -3n * BOND, critic: BOND, family: 0n, stranger: 0n };
  st.money = Object.fromEntries(Object.keys(ROLES).map((k) => [k, { moved: String(table[k]), fees: String(fees[k]), net: String(BigInt(st.end[k]) - BigInt(st.start[k])) }])); save();
  ok("the money table: HOLDER +0.4 GEN, OUTLET -0.6, CRITIC +0.2, FAMILY 0, STRANGER 0, each less only the fees its own transactions were charged",
    Object.keys(ROLES).every((k) => table[k] === WANT[k] && BigInt(st.end[k]) - BigInt(st.start[k]) === table[k] - fees[k]),
    Object.keys(ROLES).map((k) => `${k.toUpperCase()} ${gen(table[k])} (fees ${gen(fees[k])})`).join("  "));
  ok("SELLER, the registrant who never answered, never sent anything and holds nothing", (await balance(SELLER)) === 0n, SELLER);
}

st.checks = { pass, fail }; save();
console.log(`\n${pass} passed, ${fail} failed`);
console.log(`Squatter: ${st.contract}  ${EXPLORER}/address/${st.contract}`);
console.log("transactions:", st.order.reduce((n, id) => n + st.steps[id].tries.length, 0), "in", st.order.length, "steps; sent a second time:", st.order.filter((id) => st.steps[id].tries.length > 1).join(", ") || "none");
for (const id of st.order) { const s = st.steps[id], j = jsonOf(s.tries.at(-1)?.msg || ""); if ((s.fn === "decide" || s.fn === "appeal") && j?.mask) console.log(`${id.padEnd(16)} ${s.tries.map((t) => t.tx + " " + tally(t.votes)).join(" | ")}  ${j.outcome || j.final} ${j.mask}  fp ${j.fp}`); }
console.log("record:", RECORD.split("/").pop(), "(next to the state file; it carries no key)");
process.exit(fail ? 1 : 0);
