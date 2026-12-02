// The site's pure helpers: the outcome rule against the contract's table, the waiting lines for every state
// and role, the buttons each role gets, the demo names and the bot's rulebook, the fee quote, when a
// transaction is done, and the parsers and formatters.

import test from "node:test";
import assert from "node:assert/strict";

import { quoteFees, TIMEUNITS } from "../../lib/fees.ts";
import { gen, parseGen, span, parseComplaintId, parseDomain, sentence } from "../../lib/format.ts";
import { actionsFor, guideFor, pendingGuide, roleOf } from "../../lib/guide.ts";
import { mapComplaint, mapStats } from "../../lib/parse.ts";
import { decodeTx } from "../../lib/rpc.ts";
import { explainMask, outcomeOf, stampOf } from "../../lib/standard.ts";
import { isDone, succeeded } from "../../lib/tx.ts";
import { DEMO_NAMES, DEMO_PREFIX, namesLeft, pageUrlOf, usedNames } from "../../lib/demo-names.ts";
import { appealMove, fileAgainstMove, respondMove, AGAINST_BOND, AGAINST_WINDOW } from "../../lib/demo-script.ts";
import { deriveAll, keyProblem, NO_KEY, BAD_KEY } from "../../lib/demo-key.ts";

const ME = "0x" + "a".repeat(40);
const YOU = "0x" + "b".repeat(40);
const ADDRS = { holder: "0x" + "1".repeat(40), squatter: "0x" + "2".repeat(40), critic: "0x" + "3".repeat(40), family: "0x" + "4".repeat(40) };
const row = (over = {}) =>
  mapComplaint({
    complaint: "D1", complainant: ME, registrant: YOU, domain: "lumarro-support.example", mark: "Lumarro", business: "bicycle lights and lamps",
    url: pageUrlOf("lumarro-support.example"), source: "archive", bond: "100000000000000000", response_bond: "0", window: 600, filed_at: 1000,
    respond_by: 1600, responded: false, status: "filed", outcome: "", mask: "", fp: "", why: "", reverse_hijack: false, repeat_of: "",
    decided_at: 0, appeal_by: 0, appellant: "", appeal_bond: "0", appeal_mask: "", appeal_outcome: "", final_outcome: "", transfer_ordered: false,
    to_complainant: "0", to_respondent: "0", final_at: 0, now: 1100, ...over,
  });

test("the outcome rule matches the contract's table", () => {
  const cases = { APAAAAA: ["bad_faith", false], PAAAAAA: ["bad_faith", false], AAPPAAA: ["bad_faith", false], AAAAPAA: ["denied", true], AAAAAPA: ["denied", true],
    AAAAAAA: ["denied", false], PAAAAAP: ["unclear", false], PAAAAPA: ["unclear", false], UAAAAAA: ["unclear", false], PAAAUAA: ["unclear", false], "-------": ["unreadable", false] };
  for (const [m, [o, h]] of Object.entries(cases)) assert.deepEqual(outcomeOf(m), { outcome: o, reverseHijack: h }, m);
  assert.match(explainMask("APAAAAA"), /poses as the holder is present/);
  assert.match(explainMask("AAAAPAA"), /reverse hijacking/);
  assert.match(explainMask("PAAAAAP"), /neither side wins/);
  for (const d of DEMO_NAMES) assert.equal(outcomeOf(d.mask).outcome === "bad_faith" ? "bad_faith" : outcomeOf(d.mask).outcome === "denied" ? "legitimate" : "unclear", d.kind, d.name);
});

test("the stamp says what the record is", () => {
  assert.equal(stampOf(row({ status: "final", final_outcome: "bad_faith", outcome: "bad_faith", transfer_ordered: true })).text, "TRANSFER ORDERED");
  assert.equal(stampOf(row({ status: "decided", outcome: "bad_faith" })).text, "BAD FAITH · APPEAL OPEN");
  assert.equal(stampOf(row({ status: "final", final_outcome: "denied", outcome: "denied", reverse_hijack: true })).text, "REVERSE HIJACKING");
  assert.equal(stampOf(row({ status: "final", final_outcome: "denied", outcome: "denied" })).text, "COMPLAINT DENIED");
  assert.equal(stampOf(row({ status: "withdrawn" })).text, "WITHDRAWN");
});

test("every state and role gets all five waiting lines", () => {
  const states = [
    row(), row({ now: 1700 }), row({ status: "answered", responded: true, response_bond: "100000000000000000" }),
    row({ status: "decided", outcome: "bad_faith", appeal_by: 2400 }), row({ status: "decided", outcome: "denied", appeal_by: 1200 }),
    row({ status: "final", final_outcome: "bad_faith", transfer_ordered: true, to_complainant: "200000000000000000" }), row({ status: "withdrawn" }),
  ];
  for (const c of states)
    for (const role of ["complainant", "registrant", "visitor"]) {
      const g = guideFor(c, role, c.now);
      for (const k of ["title", "what", "howLong", "needYou", "canLeave", "money"]) assert.ok(g[k] && g[k].length > 3, `${c.status} ${role} ${k}`);
    }
  assert.match(guideFor(row(), "registrant", 1100).howLong, /8 min 20 s/);
  assert.match(guideFor(row({ status: "final", transfer_ordered: true, final_outcome: "bad_faith" }), "visitor", 1).what, /nothing moves a real domain name/);
  assert.match(pendingGuide("Decide", true).what, /seven letters/);
});

test("each role gets only its own buttons, on the chain clock", () => {
  const c = row();
  assert.deepEqual(actionsFor(c, "registrant", 1100), ["respond"]);
  assert.deepEqual(actionsFor(c, "complainant", 1100), ["withdraw"]);
  assert.deepEqual(actionsFor(c, "complainant", 1600), ["withdraw", "decide"]);
  assert.deepEqual(actionsFor(c, "visitor", 1600), []);
  const bad = row({ status: "decided", outcome: "bad_faith", appeal_by: 2400 });
  assert.deepEqual(actionsFor(bad, "registrant", 2000), ["appeal"]);
  assert.deepEqual(actionsFor(bad, "complainant", 2000), []);
  assert.deepEqual(actionsFor(bad, "complainant", 2400), ["finalize"]);
  assert.deepEqual(actionsFor(row({ status: "decided", outcome: "denied", appeal_by: 2400 }), "complainant", 2000), ["appeal"]);
  assert.equal(roleOf(c, ME.toUpperCase().replace("0X", "0x")), "complainant");
});

test("demo names: 24 distinct, one prefix within the contract's 120 characters, handed out in order", () => {
  assert.equal(DEMO_NAMES.length, 24);
  assert.equal(new Set(DEMO_NAMES.map((d) => d.name)).size, 24);
  assert.ok(DEMO_PREFIX.length <= 120);
  for (const d of DEMO_NAMES) {
    assert.ok(d.name.replace(/\.[a-z]+$/, "").replace(/[-.]/g, "").includes("lumarro"), d.name);
    assert.ok(d.reply.length >= 20 && d.reply.length <= 400 && d.says.length <= 400, d.name);
  }
  const used = usedNames([{ domain: "lumarro-support.example", status: "final" }, { domain: "lumarro-shop.example", status: "withdrawn" }]);
  const left = namesLeft(used, 2);
  assert.equal(left.left, 23);
  assert.deepEqual(left.next.bad_faith.map((d) => d.name), ["lumarro-shop.example", "lumarro-warranty.example"]);
});

test("the demo bot's rulebook", () => {
  const mine = row({ registrant: ADDRS.squatter });
  const r = respondMove(mine, ADDRS, 1100);
  assert.equal(r.move, "respond");
  assert.equal(r.signer, "squatter");
  assert.equal(r.value, 10n ** 17n);
  assert.match(String(respondMove(row(), ADDRS, 1100)), /does not name a demo registrant/);
  assert.match(String(respondMove(mine, ADDRS, 1590)), /closed or about to close/);
  assert.match(String(respondMove(row({ registrant: ADDRS.squatter, bond: "2000000000000000000" }), ADDRS, 1100)), /up to 1 GEN/);
  assert.match(String(respondMove(row({ registrant: ADDRS.squatter, url: "https://lumarro-support.example/" }), ADDRS, 1100)), /not on a demo name/);
  const a = appealMove(row({ registrant: ADDRS.squatter, status: "decided", outcome: "bad_faith", appeal_by: 2400 }), ADDRS, 2000);
  assert.equal(a.move, "appeal");
  assert.equal(a.stake, 2n * 10n ** 17n);
  assert.match(String(appealMove(row({ registrant: ADDRS.critic, status: "decided", outcome: "denied", appeal_by: 2400 }), ADDRS, 2000)), /only a bad-faith reading/);
  const f = fileAgainstMove(YOU, "legitimate", new Set(), ADDRS);
  assert.equal(f.move, "file_against");
  assert.deepEqual(f.args, ["lumarro-truth.example", "Lumarro", "bicycle lights and lamps", pageUrlOf("lumarro-truth.example"), YOU, AGAINST_WINDOW, f.name.says]);
  assert.equal(f.value, AGAINST_BOND);
  assert.match(String(fileAgainstMove(ADDRS.critic, "legitimate", new Set(), ADDRS)), /demo bot's own/);
  assert.match(String(fileAgainstMove("nope", "legitimate", new Set(), ADDRS)), /connect a wallet/);
  assert.match(String(fileAgainstMove(YOU, "unclear", new Set(DEMO_NAMES.map((d) => d.name)), ADDRS)), /no unused/);
});

test("the demo key derives four accounts, read forgivingly, never echoed", () => {
  assert.equal(keyProblem(""), NO_KEY);
  assert.equal(keyProblem("key"), BAD_KEY);
  const k = "0x" + "12".repeat(32);
  const a = deriveAll(k);
  assert.deepEqual(Object.keys(a), ["holder", "squatter", "critic", "family"]);
  assert.deepEqual(deriveAll(` "${k.slice(2).toUpperCase()}" `), a);
  assert.equal(new Set(Object.values(a).map((x) => x.address)).size, 4);
});

test("fees: the generic quote with 600 time units, retried, refused when the policy is off", async () => {
  let asked;
  const ok = { estimateTransactionFees: async (o) => ((asked = o), { policy: { enabled: true }, distribution: { x: 1 }, feeValue: 5n }) };
  assert.deepEqual(await quoteFees(ok), { distribution: { x: 1 }, feeValue: 5n });
  assert.deepEqual(asked, { leaderTimeunitsAllocation: TIMEUNITS, validatorTimeunitsAllocation: TIMEUNITS });
  assert.equal(TIMEUNITS, 600n);
  await assert.rejects(quoteFees({ estimateTransactionFees: async () => ({ policy: { enabled: false } }) }, 1));
});

test("done means FINALIZED with a named execution result; a split round stores nothing", () => {
  const b64 = (s) => Buffer.from(s).toString("base64");
  const fin = decodeTx({ status: "FINALIZED", txExecutionResultName: "FINISHED_WITH_RETURN", consensus_data: { votes: { a: "agree", b: "agree", c: "disagree" }, leader_receipt: { result: b64('\u0000{"ok": true, "complaint": "D4"}') } } });
  assert.ok(isDone(fin) && succeeded(fin));
  assert.equal(fin.result.complaint, "D4");
  const refused = decodeTx({ status: "FINALIZED", txExecutionResultName: "FINISHED_WITH_RETURN", consensus_data: { votes: { a: "agree" }, leader_receipt: { result: b64('{"ok": false, "reason": "x", "returned": "5"}') } } });
  assert.ok(isDone(refused) && !succeeded(refused));
  const split = decodeTx({ status: "FINALIZED", txExecutionResultName: "FINISHED_WITH_RETURN", consensus_data: { votes: { a: "agree", b: "disagree", c: "disagree" } } });
  assert.ok(isDone(split) && !succeeded(split) && split.undetermined);
  assert.ok(!isDone(decodeTx({ status: "ACCEPTED" })));
  assert.ok(!succeeded(decodeTx({ status: "FINALIZED", txExecutionResultName: "FINISHED_WITH_ERROR", consensus_data: { votes: { a: "agree" } } })));
});

test("parsers and formatters", () => {
  assert.equal(mapComplaint({ complaint: "x" }), null);
  assert.equal(row({ mask: "bogus" }).mask, "");
  assert.equal(mapStats({ complaints: 3, archive_prefix: DEMO_PREFIX, balance_owed: "-1" }).balanceOwed, "0");
  assert.equal(gen("200000000000000000"), "0.2 GEN");
  assert.equal(parseGen("0.1"), 10n ** 17n);
  assert.equal(parseGen("1e5"), null);
  assert.equal(span(845), "14 min 05 s");
  assert.equal(parseComplaintId(" d7 "), "D7");
  assert.equal(parseComplaintId("D0"), "");
  assert.equal(parseDomain("Lumarro-Shop.example"), "lumarro-shop.example");
  assert.equal(parseDomain("-bad.example"), "");
  assert.equal(sentence("closed"), "Closed.");
});
