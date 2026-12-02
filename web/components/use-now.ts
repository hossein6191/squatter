"use client";

// The browser clock in whole seconds, ticking once a second while a component listens; 0 on the server and
// during hydration, so nothing time-dependent renders twice. Pages add the chain's offset (a view's own
// `now` against the browser's clock when it was read) to count down on the chain clock.

import { useSyncExternalStore } from "react";

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

function subscribe(cb: () => void): () => void {
  const timer = setInterval(cb, 1000);
  return () => clearInterval(timer);
}

export function useNow(): number {
  return useSyncExternalStore(subscribe, nowSeconds, () => 0);
}
