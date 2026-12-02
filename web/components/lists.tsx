"use client";

// The list pages: every complaint, one domain's record, and my complaints (filed by me, filed against me).
// Each row is one WHOIS line with its stamp.

import Link from "next/link";
import * as React from "react";

import { CreditBox } from "@/components/credit-box";
import { ReadProblem } from "@/components/read-problem";
import { useAfterTx, useRead } from "@/components/use-read";
import { useWallet } from "@/components/wallet";
import { Stamp, Whois } from "@/components/whois";
import { readComplaints, readDomain, readFiledAgainst, readFiledBy } from "@/lib/chain";
import { gen, short } from "@/lib/format";
import { stampOf } from "@/lib/standard";
import type { Complaint } from "@/lib/types";

export function Rows({ rows, empty }: { rows: Complaint[]; empty: string }) {
  if (!rows.length) return <p className="panel px-4 py-3 text-sm text-ink-2">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((c) => (
        <li key={c.id}>
          <Link href={`/complaint/${c.id}`} className="whois flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 hover:border-link">
            <span className="min-w-0">
              <span className="whois-key">{c.id} </span>
              <span className="font-bold break-all">{c.domain}</span>
              <span className="block text-xs text-ink-3">
                {short(c.complainant)} vs {short(c.registrant)} · bond {gen(c.bond)} · {c.status}
                {c.mask ? ` · ${c.mask}` : ""}
              </span>
            </span>
            <Stamp stamp={stampOf(c)} size="sm" className="!rotate-[-4deg]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ComplaintsView() {
  const state = useRead(() => readComplaints(3, { fresh: true }), ["all"]);
  useAfterTx(state.refresh);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="head text-3xl">Every complaint</h1>
      <p className="text-ink-2">Newest first, as the demo register shows them. Anyone can read any record; only its two parties act on it.</p>
      {!state.data ? <ReadProblem state={state} what="the complaints" /> : <Rows rows={state.data.rows} empty="No complaint has been filed on this register yet." />}
      {state.data?.partial && <p className="text-xs text-ink-3">Showing the newest {state.data.rows.length} of {state.data.total}.</p>}
    </div>
  );
}

export function DomainView({ name }: { name: string }) {
  const state = useRead(() => readDomain(name, { fresh: true }), [name]);
  useAfterTx(state.refresh);
  const d = state.data;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="head mono text-2xl break-all sm:text-3xl">{name}</h1>
      {!d ? (
        <ReadProblem state={state} what={name} />
      ) : (
        <>
          <Whois
            title="% domain record on the Squatter register"
            fields={[
              ["Domain Name", name.toUpperCase()],
              ["Open complaint", d.open ? <Link key="o" className="link" href={`/complaint/${d.open}`}>{d.open}</Link> : "none"],
              ["Transfer ordered in", d.transferOrderedIn ? <Link key="t" className="link" href={`/complaint/${d.transferOrderedIn}`}>{d.transferOrderedIn}</Link> : "none"],
              ["Complaints", String(d.total)],
            ]}
            stamp={d.transferOrderedIn ? { text: "TRANSFER ORDERED", tone: "transfer" } : undefined}
          />
          {d.transferOrderedIn && <p className="text-sm text-ink-2">A transfer ordered here is an on-chain record for a registrar or a court; no real domain name moves, and the register takes no further complaint on this name.</p>}
          <Rows rows={d.rows} empty="Nobody has complained about this name on this register." />
        </>
      )}
    </div>
  );
}

export function MineView() {
  const w = useWallet();
  const by = useRead(() => readFiledBy(w.address, 2, { fresh: true }), [w.address, "by"], { enabled: !!w.address });
  const against = useRead(() => readFiledAgainst(w.address, 2, { fresh: true }), [w.address, "against"], { enabled: !!w.address });
  useAfterTx(by.refresh);
  useAfterTx(against.refresh);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="head text-3xl">My complaints</h1>
      {!w.address ? (
        <p className="text-ink-2">Connect a wallet to see the complaints it filed and the complaints that name it as registrant.</p>
      ) : (
        <>
          <CreditBox />
          <section className="flex flex-col gap-2">
            <h2 className="head text-xl">Filed by me</h2>
            {!by.data ? <ReadProblem state={by} what="your complaints" /> : <Rows rows={by.data.rows} empty="This wallet has filed nothing. Path A on the Try it page files one." />}
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="head text-xl">Filed against me</h2>
            {!against.data ? <ReadProblem state={against} what="complaints naming you" /> : <Rows rows={against.data.rows} empty="No complaint names this wallet. Path B on the Try it page has one filed against you." />}
          </section>
        </>
      )}
    </div>
  );
}
