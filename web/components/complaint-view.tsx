"use client";

// One complaint: the disputed name in its own address bar, the WHOIS-style record with its stamp, the five
// waiting lines for whoever is looking, the buttons that role has now with countdowns on the chain clock, the
// seven-factor reading (both orders folded into P/A/U), the outcome the contract computed and the rule it
// follows, both statements, and who got what.

import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/button";
import { CreditBox } from "@/components/credit-box";
import { FeeNote } from "@/components/fee-note";
import { GuidePanel } from "@/components/guide-panel";
import { IconExternal, IconLock } from "@/components/icons";
import { ReadProblem } from "@/components/read-problem";
import { TxSlip } from "@/components/tx-slip";
import { useDemo } from "@/components/use-demo";
import { useNow } from "@/components/use-now";
import { useAfterTx, useRead } from "@/components/use-read";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { Whois, type Field } from "@/components/whois";
import { addressUrl, askDemo, readComplaint, readCredit } from "@/lib/chain";
import { cx } from "@/lib/cx";
import { demoName } from "@/lib/demo-names";
import { gen, short, span, utc } from "@/lib/format";
import { actionsFor, guideFor, roleOf } from "@/lib/guide";
import { FACTORS, FACTOR_SHORT, FACTOR_WORDS, LETTER_WORDS, OUTCOME_NAME, OUTCOME_RULE, explainMask, registryStatus, stampOf } from "@/lib/standard";
import type { Complaint } from "@/lib/types";

const OPEN = ["filed", "answered", "decided"];

export function ComplaintView({ id }: { id: string }) {
  const w = useWallet();
  const state = useRead(async () => ({ c: await readComplaint(id, { fresh: true }), at: Math.floor(Date.now() / 1000) }), [id]);
  useAfterTx(state.refresh);
  const c = state.data?.c ?? null;
  const open = !!c && OPEN.includes(c.status);
  React.useEffect(() => {
    if (!open) return;
    const t = setInterval(() => void state.refresh(), 20_000);
    return () => clearInterval(t);
  }, [open, state]);
  const wall = useNow();
  const offset = state.data && state.data.c?.now ? state.data.c.now - state.data.at : 0;
  const now = wall ? wall + offset : c?.now ?? 0;

  if (!state.data) return <ReadProblem state={state} what={`complaint ${id}`} />;
  if (!c)
    return (
      <div className="py-8">
        <p className="mono text-ink-3">NXDOMAIN</p>
        <h1 className="head mt-1 text-3xl">There is no complaint {id} on this register.</h1>
        <p className="mt-2">
          <Link className="link" href="/complaints">
            Every complaint
          </Link>
        </p>
      </div>
    );

  const role = roleOf(c, w.address);
  const guide = guideFor(c, role, now);
  const stamp = stampOf(c);
  const fields: Field[] = [
    ["Domain Name", <Link key="d" className="link" href={`/domain/${c.domain}`}>{c.domain.toUpperCase()}</Link>],
    ["Complaint ID", c.id],
    ["Mark", c.mark],
    ["Line of business", c.business],
    ["Complainant", <Addr key="c" a={c.complainant} me={w.address} />],
    ["Registrant", <Addr key="r" a={c.registrant} me={w.address} />],
    ["Bond", gen(c.bond)],
    ["Response bond", c.responded ? gen(c.responseBond) : "none"],
    ["Filed", utc(c.filedAt)],
    ["Respond by", utc(c.respondBy)],
    ...(c.decidedAt ? ([["Decided", utc(c.decidedAt)]] as Field[]) : []),
    ...(c.appealBy ? ([["Appeal by", utc(c.appealBy)]] as Field[]) : []),
    ["Domain Status", registryStatus(c)],
    ["Page read", c.source === "archive" ? "archived snapshot" : "the live site"],
    ["Page sha256", c.fp ? c.fp + "…" : c.why ? `not judged (${c.why})` : "not read yet"],
    ["Transfer", c.transferOrdered ? "ORDERED to the complainant (on-chain record only)" : "none"],
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="omnibox flex items-center gap-2 px-3 py-2 text-sm">
        <IconLock size={14} className="text-ink-3" />
        <span className="mono min-w-0 truncate">https://{c.domain}/</span>
        <a className="link ml-auto inline-flex shrink-0 items-center gap-1 text-xs" href={c.url} target="_blank" rel="noreferrer">
          the page the validators read <IconExternal size={11} />
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Whois title={`% Squatter register, complaint ${c.id}`} fields={fields} stamp={stamp} />
          {c.transferOrdered && (
            <p className="rounded-lg border border-no/30 bg-no-wash px-4 py-3 text-sm">
              <strong>Transfer ordered is a record, not a transfer.</strong> The contract cannot move a real domain name. It records the reading against this name, bound to the complainant&rsquo;s address, for a registrar, a registry or a court to act on.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <GuidePanel guide={guide} />
          <Actions c={c} role={role} now={now} onMoved={() => void state.refresh()} />
        </div>
      </div>

      <Reading c={c} />
      <Statements c={c} />
      <Money c={c} />
    </div>
  );
}

function Addr({ a, me }: { a: string; me: string }) {
  return (
    <a className="link" href={addressUrl(a)} target="_blank" rel="noreferrer">
      {short(a)}
      {me && a === me.toLowerCase() ? " (you)" : ""}
    </a>
  );
}

function Countdown({ until, now, what }: { until: number; now: number; what: string }) {
  if (!until) return null;
  const left = until - now;
  return (
    <p className="mono text-sm">
      {left > 0 ? (
        <>
          {what} closes in <strong>{span(left)}</strong> <span className="text-ink-3">(chain clock)</span>
        </>
      ) : (
        <>{what} closed {span(-left)} ago</>
      )}
    </p>
  );
}

function Actions({ c, role, now, onMoved }: { c: Complaint; role: ReturnType<typeof roleOf>; now: number; onMoved: () => void }) {
  const w = useWallet();
  const tx = useTx(() => onMoved());
  const demo = useDemo();
  const [text, setText] = React.useState("");
  const [askErr, setAskErr] = React.useState("");
  const [asking, setAsking] = React.useState(false);
  const credit = useRead(() => readCredit(w.address, { fresh: true }), [w.address, c.id], { enabled: !!w.address && role !== "visitor" });
  useAfterTx(credit.refresh);
  const actions = actionsFor(c, role, now);
  const stake = 2n * BigInt(c.bond);
  const d = demo.data;
  const botRegistrant = !!d && [d.squatter, d.critic, d.family].includes(c.registrant);
  const bad = c.status === "decided" && c.outcome === "bad_faith";
  const textOk = text.trim().length >= 20 && text.trim().length <= 400 && /^[\x20-\x7e]*$/.test(text);

  const ask = async (move: "respond" | "appeal") => {
    setAskErr("");
    setAsking(true);
    const ans = await askDemo(move, { complaint: c.id });
    setAsking(false);
    if (!ans.ok) return setAskErr(ans.reason);
    tx.track(ans.hash, { fn: move === "respond" ? "respond" : ans.step === "deposit" ? "deposit" : "appeal", args: [], label: ans.note || "The demo registrant" });
  };

  const sign = (fn: string, args: (string | number)[], label: string, value?: bigint) => void tx.start({ fn, args, value, label });

  return (
    <section className="panel flex flex-col gap-3 p-4" aria-label="What you can do">
      <h3 className="head text-lg">{role === "visitor" ? "Only the two parties act" : `You are the ${role}`}</h3>
      {c.status === "filed" && <Countdown until={c.respondBy} now={now} what="The response window" />}
      {c.status === "decided" && <Countdown until={c.appealBy} now={now} what="The appeal window" />}
      {!w.address && <p className="text-sm text-ink-2">Connect the wallet that filed or was named to act on {c.id}.</p>}

      {actions.includes("respond") && (
        <div className="flex flex-col gap-2">
          <label className="text-sm">
            <span className="text-ink-2">Your response, 20 to 400 characters, plain ASCII. It counts only where the page bears it out.</span>
            <textarea className="field mt-1 min-h-24" maxLength={400} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <Button disabled={!textOk || tx.sending} onClick={() => sign("respond", [c.id, text.trim()], `Respond to ${c.id}, staking ${gen(c.bond)}`, BigInt(c.bond))}>
            Respond, staking {gen(c.bond)}
          </Button>
        </div>
      )}
      {actions.includes("withdraw") && (
        <Button variant="plain" disabled={tx.sending} onClick={() => sign("withdraw_complaint", [c.id], `Withdraw ${c.id}`)}>
          Withdraw the complaint (bond back)
        </Button>
      )}
      {actions.includes("decide") && (
        <Button disabled={tx.sending} onClick={() => sign("decide", [c.id], `Read the page for ${c.id}`)}>
          Decide: have the validators read the page
        </Button>
      )}
      {actions.includes("appeal") && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink-2">
            An appeal stakes <strong>{gen(stake)}</strong> from your credit (you hold {gen(credit.data ?? "0")}). The second reading is final; if it agrees with the first, the stake goes to the other side.
          </p>
          {BigInt(credit.data ?? "0") < stake && (
            <Button variant="plain" disabled={tx.sending} onClick={() => sign("deposit", [], `Deposit ${gen(stake - BigInt(credit.data ?? "0"))} for the appeal`, stake - BigInt(credit.data ?? "0"))}>
              Step 1: deposit {gen(stake - BigInt(credit.data ?? "0"))}
            </Button>
          )}
          <label className="text-sm">
            <span className="text-ink-2">Your appeal statement, 20 to 400 characters.</span>
            <textarea className="field mt-1 min-h-20" maxLength={400} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <Button disabled={!textOk || tx.sending || BigInt(credit.data ?? "0") < stake} onClick={() => sign("appeal", [c.id, text.trim()], `Appeal ${c.id}: a second, final reading`)}>
            Appeal
          </Button>
        </div>
      )}
      {actions.includes("finalize") && (
        <Button disabled={tx.sending} onClick={() => sign("finalize", [c.id], `Finalize ${c.id}`)}>
          Finalize: pay the bonds out
        </Button>
      )}
      {role !== "visitor" && actions.length === 0 && c.status !== "final" && c.status !== "withdrawn" && <p className="text-sm text-ink-2">Nothing for you to press right now; the lines above say what it waits for.</p>}

      {botRegistrant && role === "complainant" && (c.status === "filed" || bad) && (
        <div className="rounded-lg border border-dashed border-link/40 bg-link-wash/50 p-3 text-sm">
          <p className="smallcaps text-link">Demo registrant</p>
          {c.status === "filed" ? (
            <p className="mt-1 text-ink-2">The registrant named here is the demo bot. By default it stays silent, and you can decide once the window closes. Ask it to answer now and you can decide at once.</p>
          ) : (
            <p className="mt-1 text-ink-2">The reading went against the demo registrant. Ask it to appeal and watch the second, final reading; otherwise finalize after the window.</p>
          )}
          <Button size="sm" className="mt-2" variant="plain" disabled={asking || tx.sending} onClick={() => void ask(c.status === "filed" ? "respond" : "appeal")}>
            {asking ? "Asking…" : c.status === "filed" ? "Ask the demo registrant to respond" : "Ask the demo registrant to appeal"}
          </Button>
          {askErr && <p className="mt-1 text-no">{askErr}</p>}
        </div>
      )}

      {role !== "visitor" && <FeeNote />}
      {tx.error && <p className="text-sm text-no">{tx.error}</p>}
      {tx.hash && tx.call && <TxSlip hash={tx.hash} label={tx.call.label} judged={tx.call.fn === "decide" || tx.call.fn === "appeal"} onDone={tx.onDone} />}
      {role !== "visitor" && (c.status === "final" || actions.includes("appeal")) && <CreditBox suggest={actions.includes("appeal") ? stake : undefined} />}
    </section>
  );
}

function Letter({ l }: { l: string }) {
  return (
    <span
      className={cx(
        "mono inline-flex size-7 items-center justify-center rounded border text-sm font-bold",
        l === "P" && "border-no/40 bg-no-wash text-no",
        l === "A" && "border-rule bg-card text-ink-2",
        l === "U" && "border-amber/40 bg-amber-wash text-amber",
        (l === "-" || !l) && "border-dashed border-rule text-ink-3",
      )}
      title={LETTER_WORDS[l] ?? "not read"}
    >
      {l || "·"}
    </span>
  );
}

function Reading({ c }: { c: Complaint }) {
  const demo = demoName(c.domain);
  const read = !!c.mask;
  return (
    <section aria-label="The reading">
      <h2 className="head text-2xl">The reading</h2>
      <p className="mt-1 max-w-3xl text-sm text-ink-2">
        Every validator fetched the page, kept its visible text and asked its model the seven questions twice: once in one order, once with every block and question reversed. Each factor became one letter: <strong>P</strong> present in both orders, <strong>A</strong> absent in both, <strong>U</strong> anything else. The seven letters and the page fingerprint had to be equal on every agreeing validator.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-rule text-left text-ink-3">
              <th className="smallcaps py-2 pr-3">Factor</th>
              <th className="smallcaps py-2 pr-3">Does the page…</th>
              <th className="smallcaps py-2 pr-3 text-center">First</th>
              {c.appealMask && <th className="smallcaps py-2 pr-3 text-center">Appeal</th>}
            </tr>
          </thead>
          <tbody>
            {FACTORS.map((f, i) => (
              <tr key={f} className={cx("border-b border-rule/70", i === 4 && "border-t-2 border-t-ink-3/40")}>
                <td className="py-2 pr-3 align-top">
                  <span className="font-semibold">{FACTOR_SHORT[f]}</span>
                  <span className="block text-xs text-ink-3">{i < 4 ? "bad faith" : "legitimate use"}</span>
                </td>
                <td className="py-2 pr-3 align-top text-ink-2">{FACTOR_WORDS[f]}?</td>
                <td className="py-2 pr-3 text-center align-top">
                  <Letter l={c.mask[i] ?? ""} />
                </td>
                {c.appealMask && (
                  <td className="py-2 pr-3 text-center align-top">
                    <Letter l={c.appealMask[i] ?? ""} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="panel p-4 text-sm">
          <p className="smallcaps text-ink-3">Computed outcome</p>
          {read && c.outcome ? (
            <>
              <p className="head mt-1 text-xl">
                {OUTCOME_NAME[c.outcome]}
                {c.reverseHijack ? " · reverse hijacking" : ""}
                <span className="mono ml-2 text-base font-normal text-ink-3">{c.mask}</span>
              </p>
              <p className="mt-1 text-ink-2">{c.outcome === "repeat" ? `The same page text was already decided for this name in ${c.repeatOf}; each bond goes back.` : explainMask(c.mask)}</p>
              <p className="mt-2 text-ink-3">
                Published rule: <span className="mono">{c.outcome}</span> = {OUTCOME_RULE[c.outcome]}.
              </p>
              {c.appealOutcome && (
                <p className="mt-2 text-ink-2">
                  Appeal reading: <strong>{OUTCOME_NAME[c.appealOutcome]}</strong> <span className="mono">{c.appealMask}</span>. {c.appealOutcome === c.outcome ? "It agreed with the first reading, so the appeal stake went to the other side." : c.appealOutcome === "unreadable" ? "The page could not be judged the second time, so the first reading stands and the stake came back." : "It differed from the first, so the second reading is final and the stake came back."}
                </p>
              )}
            </>
          ) : (
            <p className="mt-1 text-ink-2">Not read yet. A party presses Decide once the registrant answered or the window closed.</p>
          )}
        </div>
        {demo && (
          <div className="panel p-4 text-sm">
            <p className="smallcaps text-ink-3">The demo page</p>
            <p className="mt-1">
              {c.domain} {demo.shows}.
            </p>
            <p className="mt-1 text-ink-2">
              The reading the network should reach: <span className="mono">{demo.mask}</span>. A network that reads a factor differently on different validators stores nothing; send Decide again.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function Statements({ c }: { c: Complaint }) {
  const items: [string, string][] = [
    ["The complainant", c.statement || "(no statement)"],
    ["The registrant", c.response || (c.responded ? "" : "(no response)")],
    ...(c.appeal ? ([[`The appeal (${c.appellant})`, c.appeal]] as [string, string][]) : []),
  ];
  return (
    <section aria-label="Statements">
      <h2 className="head text-2xl">What each side said</h2>
      <p className="mt-1 text-sm text-ink-2">The model sees these as untrusted text: a statement counts only where the page itself bears it out.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {items.map(([who, said]) => (
          <blockquote key={who} className="panel p-4 text-sm">
            <p className="smallcaps text-ink-3">{who}</p>
            <p className="mt-1">{said}</p>
          </blockquote>
        ))}
      </div>
    </section>
  );
}

function Money({ c }: { c: Complaint }) {
  return (
    <section aria-label="Who got what">
      <h2 className="head text-2xl">Who got what</h2>
      <Whois
        className="mt-3"
        fields={[
          ["Held now", c.status === "final" || c.status === "withdrawn" ? "nothing" : gen(BigInt(c.bond) + BigInt(c.responseBond))],
          ["To complainant", gen(c.toComplainant) + (c.status === "final" || c.status === "withdrawn" ? " (paid into credit)" : " so far")],
          ["To registrant", gen(c.toRegistrant) + (c.status === "final" ? " (paid into credit)" : " so far")],
          ...(c.appealBond !== "0" ? ([["Appeal stake", `${gen(c.appealBond)} from the ${c.appellant}`]] as Field[]) : []),
        ]}
      />
    </section>
  );
}
