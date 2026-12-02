"use client";

// The two one-wallet paths. A: you are the mark holder. Pick an unused demo name, file a complaint with your
// own bond and your own words; the named registrant is the demo bot, which stays silent unless you ask it to
// answer. B: you are the registrant. The demo holder files a complaint naming your address on an unused demo
// name with a short window; you answer with the bond, decide, and appeal if the reading goes against you.

import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/button";
import { FeeNote } from "@/components/fee-note";
import { TxSlip } from "@/components/tx-slip";
import { useDemo } from "@/components/use-demo";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { Stamp } from "@/components/whois";
import { askDemo, type DemoStatus } from "@/lib/chain";
import { cx } from "@/lib/cx";
import { DEMO_BUSINESS, DEMO_MARK, KINDS, pageUrlOf, REGISTRANT_OF, type Kind } from "@/lib/demo-names";
import { gen, parseGen, short } from "@/lib/format";
import { outcomeOf, stampOf } from "@/lib/standard";
import type { TxStatus } from "@/lib/types";

const KIND_WORD: Record<Kind, string> = { bad_faith: "Bad faith", legitimate: "Legitimate", unclear: "Unclear" };
const KIND_LINE: Record<Kind, string> = {
  bad_faith: "pages that pose as Lumarro, offer the name for sale, or sell a rival's lights",
  legitimate: "reviews, fan pages and businesses in other lines",
  unclear: "personal or unrelated sites that also offer the name for sale",
};

function expectStamp(mask: string) {
  const o = outcomeOf(mask);
  return stampOf({ status: "final", outcome: o.outcome, finalOutcome: o.outcome, transferOrdered: o.outcome === "bad_faith", reverseHijack: o.reverseHijack });
}

const filedId = (s: TxStatus | null) => (s && s.result?.ok === true && /^D\d+$/.test(String(s.result.complaint)) ? String(s.result.complaint) : "");

export function TryView() {
  const demo = useDemo();
  const d = demo.data;
  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="mono text-sm text-ink-3">two paths, one wallet each</p>
        <h1 className="head mt-1 text-3xl sm:text-4xl">Try a dispute from either side.</h1>
        <p className="mt-2 max-w-3xl text-ink-2">
          Every demo name is a fictional <span className="mono">.example</span> site kept in the repository at one commit, so every validator reads the same bytes. The mark is always {DEMO_MARK}, a made-up maker of {DEMO_BUSINESS}. A name can be decided once on a register, so the site hands out unused names in order.
        </p>
        <DemoLine d={d} loading={demo.loading} />
      </header>
      <PathA d={d} />
      <PathB d={d} />
    </div>
  );
}

function DemoLine({ d, loading }: { d: DemoStatus | null; loading: boolean }) {
  if (loading && !d) return <p className="mono pulse mt-3 text-sm text-ink-3">asking the demo bot…</p>;
  if (!d) return null;
  return (
    <p className={cx("mono mt-3 inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 text-xs", d.online ? "border-ok/40 bg-ok-wash text-ok" : "border-no/40 bg-no-wash text-no")}>
      <span className={cx("size-2 rounded-full", d.online ? "bg-ok" : "bg-no")} />
      {d.online ? `demo bot online · ${d.left} demo names left (${d.byKind.bad_faith} bad faith, ${d.byKind.legitimate} legitimate, ${d.byKind.unclear} unclear)` : `demo bot offline: ${d.reason}`}
    </p>
  );
}

function KindTabs({ kind, setKind, d }: { kind: Kind; setKind: (k: Kind) => void; d: DemoStatus | null }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {KINDS.map((k) => (
        <button key={k} role="tab" aria-selected={kind === k} type="button" onClick={() => setKind(k)} className={cx("rounded-full border px-3 py-1 text-sm", kind === k ? "border-link bg-link-wash font-semibold text-link" : "border-rule bg-card-2 text-ink-2 hover:bg-chrome-2")}>
          {KIND_WORD[k]} <span className="mono text-xs text-ink-3">{d ? d.byKind[k] : "…"}</span>
        </button>
      ))}
    </div>
  );
}

function PathA({ d }: { d: DemoStatus | null }) {
  const w = useWallet();
  const [kind, setKind] = React.useState<Kind>("bad_faith");
  const [picked, setPicked] = React.useState("");
  const [says, setSays] = React.useState("");
  const [bond, setBond] = React.useState("0.1");
  const [windowS, setWindowS] = React.useState(600);
  const [done, setDone] = React.useState("");
  const tx = useTx((s) => setDone(filedId(s)));
  const options = d?.next[kind] ?? [];
  const choice = options.find((o) => o.name === picked) ?? options[0];
  const registrant = d ? d[REGISTRANT_OF[kind]] : "";
  const value = parseGen(bond);
  const statement = (says || choice?.says || "").trim();
  const ready = !!choice && !!registrant && !!value && value >= 10n ** 16n && value <= 10n ** 18n && /^[\x20-\x7e]{0,400}$/.test(statement) && w.onStudio;

  return (
    <section className="panel overflow-hidden" aria-labelledby="path-a">
      <div className="border-b border-rule bg-chrome-2 px-4 py-3 sm:px-5">
        <p className="smallcaps text-link">Path A</p>
        <h2 id="path-a" className="head text-2xl">You are the mark holder: file a complaint</h2>
        <p className="mt-1 text-sm text-ink-2">You sign the complaint and stake the bond. The registrant it names is the demo bot, which stays silent unless you ask it to answer.</p>
      </div>
      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold">1. Pick a demo name</p>
          <KindTabs kind={kind} setKind={(k) => { setKind(k); setPicked(""); setSays(""); }} d={d} />
          <p className="text-xs text-ink-3">{KIND_LINE[kind]}</p>
          <ul className="flex flex-col gap-2">
            {options.length === 0 && <li className="text-sm text-ink-2">{d ? "No unused name of this kind is left on the demo register." : "…"}</li>}
            {options.map((o) => (
              <li key={o.name}>
                <button type="button" onClick={() => { setPicked(o.name); setSays(""); }} className={cx("flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left", choice?.name === o.name ? "border-link bg-link-wash/60" : "border-rule bg-card-2 hover:bg-chrome-2")}>
                  <span className="min-w-0">
                    <span className="mono block text-sm font-semibold">{o.name}</span>
                    <span className="block text-xs text-ink-2">{o.shows}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="mono text-xs text-ink-3">{o.mask}</span>
                    <Stamp stamp={expectStamp(o.mask)} size="sm" className="!rotate-0" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {choice && (
            <p className="text-xs text-ink-3">
              <a className="link" href={pageUrlOf(choice.name)} target="_blank" rel="noreferrer">
                Open the page
              </a>{" "}
              as the validators will read it. The stamp is what the network should reach; it decides for itself.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold">2. Your complaint</p>
          <dl className="whois px-3 py-1 text-[12.5px]">
            {[
              ["Domain", choice?.name ?? "—"],
              ["Mark", DEMO_MARK],
              ["Business", DEMO_BUSINESS],
              ["Page", choice ? "the archived snapshot" : "—"],
              ["Registrant", registrant ? `${short(registrant)} (demo bot)` : "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="whois-key">{k}:</dt>
                <dd className="min-w-0 break-all">{v}</dd>
              </div>
            ))}
          </dl>
          <label className="text-sm">
            <span className="text-ink-2">Statement (your words, up to 400 characters)</span>
            <textarea className="field mt-1 min-h-20" maxLength={400} value={says || choice?.says || ""} onChange={(e) => setSays(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="text-sm">
              <span className="text-ink-2">Bond (GEN, 0.01 to 1)</span>
              <input className="field mono mt-1 w-28" inputMode="decimal" value={bond} onChange={(e) => setBond(e.target.value)} />
            </label>
            <label className="text-sm">
              <span className="text-ink-2">Window</span>
              <select className="field mt-1" value={windowS} onChange={(e) => setWindowS(Number(e.target.value))}>
                <option value={600}>10 minutes</option>
                <option value={900}>15 minutes</option>
                <option value={1800}>30 minutes</option>
              </select>
            </label>
          </div>
          <p className="text-xs text-ink-3">The window is the time to respond, and later the time to appeal. With the demo registrant silent, you decide once it closes; ask it to answer and you can decide at once.</p>
          {!w.address ? (
            <Button onClick={() => void w.connect()}>Connect a wallet to file</Button>
          ) : (
            <Button
              disabled={!ready || tx.sending}
              onClick={() =>
                choice &&
                value &&
                void tx.start({ fn: "file_complaint", args: [choice.name, DEMO_MARK, DEMO_BUSINESS, pageUrlOf(choice.name), registrant, windowS, statement], value, label: `File a complaint against ${choice.name}, bond ${gen(value)}` })
              }
            >
              File the complaint, staking {value ? gen(value) : "the bond"}
            </Button>
          )}
          <FeeNote />
          {tx.error && <p className="text-sm text-no">{tx.error}</p>}
          {tx.hash && tx.call && <TxSlip hash={tx.hash} label={tx.call.label} onDone={tx.onDone} />}
          {done && (
            <p className="rounded-lg bg-ok-wash px-3 py-2 text-sm">
              Filed as <strong>{done}</strong>.{" "}
              <Link className="link font-semibold" href={`/complaint/${done}`}>
                Open {done}
              </Link>{" "}
              to ask the demo registrant to answer, then decide, watch the appeal window and finalize.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function PathB({ d }: { d: DemoStatus | null }) {
  const w = useWallet();
  const [kind, setKind] = React.useState<Kind>("legitimate");
  const [err, setErr] = React.useState("");
  const [asking, setAsking] = React.useState(false);
  const [done, setDone] = React.useState("");
  const tx = useTx((s) => setDone(filedId(s)));
  const next = d?.next[kind][0];
  const go = async () => {
    setErr("");
    setDone("");
    setAsking(true);
    const ans = await askDemo("file_against", { address: w.address, kind });
    setAsking(false);
    if (!ans.ok) return setErr(ans.reason);
    tx.track(ans.hash, { fn: "file_complaint", args: [], label: ans.note || "The demo holder files" });
  };
  return (
    <section className="panel overflow-hidden" aria-labelledby="path-b">
      <div className="border-b border-rule bg-chrome-2 px-4 py-3 sm:px-5">
        <p className="smallcaps text-violet">Path B</p>
        <h2 id="path-b" className="head text-2xl">You are the registrant: get a complaint filed against you</h2>
        <p className="mt-1 text-sm text-ink-2">
          The demo holder (Lumarro) files on the next unused name of the kind you pick, naming your address as its registrant, with a 0.1 GEN bond and a 12-minute window. You answer by staking the same 0.1 GEN, then decide. If the reading finds bad faith you may appeal; if it denies the complaint you win both bonds, and a legitimate page flags Lumarro for reverse hijacking.
        </p>
      </div>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <KindTabs kind={kind} setKind={setKind} d={d} />
        {next ? (
          <p className="text-sm">
            Next name: <span className="mono font-semibold">{next.name}</span>, {next.shows}. Expected: <span className="mono">{next.mask}</span> <Stamp stamp={expectStamp(next.mask)} size="sm" className="ml-1 !rotate-0" />
          </p>
        ) : (
          <p className="text-sm text-ink-2">{d ? "No unused name of this kind is left." : "…"}</p>
        )}
        {!w.address ? (
          <Button className="self-start" onClick={() => void w.connect()}>
            Connect a wallet first
          </Button>
        ) : (
          <Button className="self-start" variant="plain" disabled={!d?.online || !next || asking || tx.sending} onClick={() => void go()}>
            {asking ? "Asking the demo holder…" : `File a complaint against me (${short(w.address)})`}
          </Button>
        )}
        <p className="text-xs text-ink-3">The demo holder signs this one, with words fixed in advance; you sign nothing until you answer. It files at most three a day against one visitor, since every filing uses a name.</p>
        {err && <p className="text-sm text-no">{err}</p>}
        {tx.hash && tx.call && <TxSlip hash={tx.hash} label={tx.call.label} onDone={tx.onDone} />}
        {done && (
          <p className="rounded-lg bg-violet-wash px-3 py-2 text-sm">
            Filed against you as <strong>{done}</strong>.{" "}
            <Link className="link font-semibold" href={`/complaint/${done}`}>
              Open {done}
            </Link>{" "}
            and respond before the 12-minute window closes.
          </p>
        )}
      </div>
    </section>
  );
}
