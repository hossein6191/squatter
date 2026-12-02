import { cx } from "@/lib/cx";

/** The one line beside every signing button: what Studio charges on top of the call's own value. */
export function FeeNote({ className }: { className?: string }) {
  return (
    <p className={cx("text-xs text-ink-3", className)}>
      Each signature also carries a Studio network fee: a deposit of about 0.1 GEN, nearly all of it refunded once the transaction is final. Test GEN only; the wallet menu has a faucet.
    </p>
  );
}
