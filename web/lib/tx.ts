// When a transaction is done, and whether it did what it was sent to do. Pure, so node tests it.

import type { TxStatus } from "./types.ts";

/** Done: FINALIZED (with its execution result named), or a status after which nothing more happens. */
export const isDone = (s: TxStatus | null): boolean => !!s && (s.status === "FINALIZED" || s.status === "CANCELED" || s.status === "UNDETERMINED" || s.undetermined);

/** Stored and returned: FINALIZED, a majority agreed, FINISHED_WITH_RETURN, and not a refusal. */
export const succeeded = (s: TxStatus | null): boolean => !!s && s.status === "FINALIZED" && !s.undetermined && s.exec === "SUCCESS" && s.result?.ok !== false;
