"use client";

// One transaction while it goes through: the explorer link from the first second, the consensus stages as
// they are reached, the validators' votes for a reading, and the five waiting lines (what, how long, you,
// leave, money). Done means FINALIZED with a named execution result; FINALIZED alone does not mean the state
// changed, since a round whose validators split finalizes with nothing stored. The slip reads the tally too.

import * as React from "react";

import { GuidePanel } from "@/components/guide-panel";
import { IconExternal } from "@/components/icons";
import { useWallet } from "@/components/wallet";
import { failureOf, invalidateReads, isDone, txStatus, txUrl } from "@/lib/chain";
import { cx } from "@/lib/cx";
import { pendingGuide } from "@/lib/guide";
import { STAGES } from "@/lib/rpc";
import type { TxStatus } from "@/lib/types";

export function useTxStatus(hash: string | null): TxStatus | null {
  const [latest, setLatest] = React.useState<{ hash: string; status: TxStatus } | null>(null);
  React.useEffect(() => {
    if (!hash) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const s = await txStatus(hash);
        if (stopped) return;
        setLatest({ hash, status: s });
        if (isDone(s)) return;
      } catch {
        /* a dropped poll is not a failed transaction */
      }
      if (!stopped) timer = setTimeout(tick, 3000);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [hash]);
  return latest && latest.hash === hash ? latest.status : null;
}

const WORD: Record<string, string> = { PENDING: "Sent", PROPOSING: "Propose", COMMITTING: "Commit", REVEALING: "Reveal", ACCEPTED: "Accept", FINALIZED: "Final" };

export function TxSlip({ hash, label, judged, onDone, className }: { hash: string; label: string; judged?: boolean; onDone?: (s: TxStatus) => void; className?: string }) {
  const status = useTxStatus(hash);
  const wallet = useWallet();
  const doneFor = React.useRef<string | null>(null);
  const cb = React.useRef(onDone);
  const watch = React.useRef(wallet.watchBalance);
  React.useEffect(() => {
    cb.current = onDone;
    watch.current = wallet.watchBalance;
  });
  const final = isDone(status);
  React.useEffect(() => {
    if (!status || !isDone(status) || doneFor.current === hash) return;
    doneFor.current = hash;
    invalidateReads();
    watch.current();
    cb.current?.(status);
  }, [status, hash]);

  const stage = status ? STAGES.indexOf(status.status) : -1;
  const failure = final ? failureOf(status) : "";
  const v = status?.votes ?? { agree: 0, disagree: 0, idle: 0 };
  const total = v.agree + v.disagree + v.idle;
  return (
    <div className={cx("panel overflow-hidden text-sm", className)} data-tx={hash}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-chrome-2 px-3 py-2">
        <p className="font-semibold">{label}</p>
        <a href={txUrl(hash)} target="_blank" rel="noreferrer" className="mono link inline-flex items-center gap-1 text-xs">
          {hash.slice(0, 10)}…{hash.slice(-6)} <IconExternal size={12} />
        </a>
      </div>
      <div className="px-3 py-3">
        <ol className="grid grid-cols-6 gap-1" aria-label="Consensus stages">
          {STAGES.map((s, i) => {
            const reached = final ? !status?.undetermined || i < 4 : i <= stage;
            return (
              <li key={s} className="min-w-0">
                <span className={cx("block h-1.5 rounded-full", reached ? (status?.undetermined ? "bg-amber" : "bg-link") : !final && i === stage + 1 ? "pulse bg-link/40" : "bg-rule")} />
                <span className={cx("mt-1 block truncate text-[11px]", reached ? "text-ink" : "text-ink-3")}>{WORD[s]}</span>
              </li>
            );
          })}
        </ol>
        {judged && (
          <p className="mono mt-2 text-xs text-ink-2" aria-label="Validator votes">
            {total === 0 ? "votes: waiting for the validators…" : `votes: ${v.agree} agree · ${v.disagree} disagree · ${v.idle} idle`}
          </p>
        )}
        <div className="mt-2" role="status" aria-live="polite">
          {!final && <GuidePanel guide={pendingGuide(label, !!judged)} compact />}
          {final && status?.undetermined && (
            <p className="text-amber">
              <strong>Nothing was stored.</strong> {failure}
            </p>
          )}
          {final && !status?.undetermined && failure && (
            <p className="text-no">
              <strong>Final, and refused:</strong> {failure}
            </p>
          )}
          {final && !failure && (
            <p className="text-ok">
              <strong>Final.</strong> The validators agreed and the result is stored. Money moved by this call lands in credit, or in your wallet for a withdrawal, a few seconds after.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
