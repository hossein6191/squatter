"use client";

// The three states every chain read has: loading, could not reach the network (with a retry), data.

import { Button } from "@/components/button";
import type { ReadState } from "@/components/use-read";
import { RATE_LIMITED } from "@/lib/chain";

export function ReadProblem({ state, what }: { state: ReadState<unknown>; what: string }) {
  if (state.loading && !state.data) return <p className="mono pulse py-3 text-sm text-ink-3">resolving {what}…</p>;
  if (!state.error) return null;
  const msg = state.error === RATE_LIMITED ? "Studio is rate-limiting this browser for a few seconds." : `Could not reach the network to read ${what}. This says nothing about the record itself.`;
  return (
    <div role="alert" className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
      <span>{msg}</span>
      <Button size="sm" variant="plain" onClick={state.retry}>
        Try again
      </Button>
    </div>
  );
}
