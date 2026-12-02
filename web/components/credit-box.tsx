"use client";

// The connected wallet's credit on the register: every payout lands here, appeals are staked from here, and
// Withdraw sends all of it to the wallet.

import * as React from "react";

import { Button } from "@/components/button";
import { FeeNote } from "@/components/fee-note";
import { TxSlip } from "@/components/tx-slip";
import { useAfterTx, useRead } from "@/components/use-read";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { readCredit } from "@/lib/chain";
import { gen, parseGen } from "@/lib/format";

export function CreditBox({ suggest }: { suggest?: bigint }) {
  const w = useWallet();
  const credit = useRead(() => readCredit(w.address, { fresh: true }), [w.address], { enabled: !!w.address });
  useAfterTx(credit.refresh);
  const tx = useTx();
  const [amount, setAmount] = React.useState("");
  if (!w.address) return null;
  const held = BigInt(credit.data ?? "0");
  const typed = parseGen(amount || (suggest && suggest > held ? gen(suggest - held, 18).replace(" GEN", "") : ""));
  return (
    <section className="panel p-4" aria-label="Your credit">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="head text-lg">Your credit on the register</h3>
        <span className="mono text-lg">{credit.data === null ? "…" : gen(held)}</span>
      </div>
      <p className="mt-1 text-sm text-ink-2">Every payout of a complaint lands here, and an appeal is staked from here. Withdraw sends all of it to your wallet.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-sm">
          <span className="text-ink-3">Deposit (GEN)</span>
          <input className="field mono w-32" inputMode="decimal" placeholder={suggest && suggest > held ? gen(suggest - held).replace(" GEN", "") : "0.2"} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <Button size="sm" disabled={!typed || tx.sending || !w.onStudio} onClick={() => typed && void tx.start({ fn: "deposit", args: [], value: typed, label: `Deposit ${gen(typed)}` })}>
          Deposit
        </Button>
        <Button size="sm" variant="plain" disabled={held === 0n || tx.sending || !w.onStudio} onClick={() => void tx.start({ fn: "withdraw", args: [], label: `Withdraw ${gen(held)}` })}>
          Withdraw all
        </Button>
      </div>
      <FeeNote className="mt-2" />
      {tx.error && <p className="mt-2 text-sm text-no">{tx.error}</p>}
      {tx.hash && tx.call && <TxSlip className="mt-3" hash={tx.hash} label={tx.call.label} onDone={() => void credit.refresh()} />}
    </section>
  );
}
