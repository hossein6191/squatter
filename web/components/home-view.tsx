"use client";

// Home: the problem, a one-minute explainer, a sample record, and the register's live counts.

import * as React from "react";

import { ButtonLink } from "@/components/button";
import { IconLock } from "@/components/icons";
import { ReadProblem } from "@/components/read-problem";
import { useDemo } from "@/components/use-demo";
import { useAfterTx, useRead } from "@/components/use-read";
import { Whois } from "@/components/whois";
import { readStats } from "@/lib/chain";
import { gen } from "@/lib/format";

const STEPS: [string, string][] = [
  ["File", "A mark holder names the disputed domain, its mark, its line of business and the registrant's address, and stakes a bond (0.01 to 100 GEN)."],
  ["Answer", "The registrant may answer once inside the window, staking the same bond. Silence is allowed: the page is still read."],
  ["Read", "Every validator fetches the page, asks its model seven fixed questions in two orders, and agrees only when all seven letters and the page fingerprint match exactly."],
  ["Settle", "Code turns the letters into bad faith, denied, unclear, unreadable or repeat. The loser may appeal once for a final second reading; then the bonds move into credit."],
];

export function HomeView() {
  const stats = useRead(() => readStats({ fresh: true }), ["stats"]);
  useAfterTx(stats.refresh);
  const demo = useDemo();
  const s = stats.data;
  return (
    <div className="flex flex-col gap-10">
      <section className="grid items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="mono text-sm text-ink-3">a first-pass domain-name dispute on GenLayer</p>
          <h1 className="head mt-2 text-4xl leading-[1.05] sm:text-5xl">Someone registered your name. The network reads their page.</h1>
          <p className="mt-4 text-lg text-ink-2">
            A page that poses as your support desk, parks your name with a rival&rsquo;s adverts, or offers it back to you for 24,000 USD. Today the answer is a formal dispute: weeks and a filing fee in the thousands. Here it is a bond and a few minutes, read against seven published questions by validators neither side controls.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/try">Try a dispute</ButtonLink>
            <ButtonLink href="/standard" variant="plain">
              Read the standard
            </ButtonLink>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="omnibox flex items-center gap-2 px-3 py-2 text-sm">
            <IconLock size={14} className="text-ink-3" />
            <span className="mono">https://lumarro-support.example/</span>
          </div>
          <Whois
            title="% sample record"
            fields={[
              ["Domain Name", "LUMARRO-SUPPORT.EXAMPLE"],
              ["Mark", "Lumarro"],
              ["Reading", "APAAAAA (poses as the holder)"],
              ["Outcome", "bad_faith, appeal window closed"],
              ["Domain Status", "disputeFinal transferOrdered"],
            ]}
            stamp={{ text: "TRANSFER ORDERED", tone: "transfer" }}
          />
          <p className="text-xs text-ink-3">&ldquo;Transfer ordered&rdquo; is a record on chain for a registrar or a court to act on. The contract cannot move a real domain name, and every name on this site is a fictional .example site.</p>
        </div>
      </section>

      <section>
        <h2 className="head text-2xl">In one minute</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="panel p-4">
              <p className="mono text-xs text-ink-3">step {i + 1}</p>
              <p className="head text-lg">{t}</p>
              <p className="mt-1 text-sm text-ink-2">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 max-w-3xl text-sm text-ink-2">
          Bad faith (a bad-faith factor present, no legitimate use) gives the complainant both bonds and records the name as transfer ordered. Denied (no bad-faith factor present or unsettled) gives the registrant both bonds, and flags the complainant for <strong>reverse hijacking</strong> when the page is a review, a fan site, another business or a personal site. Anything in between goes back to both sides, where a human panel should take over.
        </p>
      </section>

      <section>
        <h2 className="head text-2xl">The demo register, live</h2>
        {!s ? (
          <ReadProblem state={stats} what="the register's counts" />
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["complaints", s.complaints],
                ["transfer ordered", s.badFaith],
                ["denied", s.denied],
                ["reverse hijacking", s.reverseHijack],
                ["unclear", s.unclear],
                ["appeals", s.appeals],
                ["bonds held", gen(s.bondsHeld)],
                ["demo names left", demo.data ? demo.data.left : "…"],
              ] as [string, string | number][]
            ).map(([k, v]) => (
              <div key={k} className="panel px-4 py-3">
                <p className="mono text-2xl">{v}</p>
                <p className="text-xs text-ink-3">{k}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
