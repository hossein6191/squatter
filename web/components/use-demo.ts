"use client";

import { useRead } from "@/components/use-read";
import { readDemoStatus } from "@/lib/chain";

/** The demo bot's status: online, its addresses, the names left. */
export const useDemo = () => useRead(readDemoStatus, ["demo"]);
