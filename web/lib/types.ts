// The shapes the pages use. lib/parse.ts maps every view answer of contracts/squatter.py into these. Every
// instant is seconds on the chain's clock (0 until it happens); every amount is a decimal string of atto.

export type Status = "filed" | "answered" | "decided" | "final" | "withdrawn";
export type Outcome = "" | "bad_faith" | "denied" | "unclear" | "unreadable" | "repeat";

export type Complaint = {
  id: string;
  complainant: string;
  registrant: string;
  domain: string;
  mark: string;
  business: string;
  url: string;
  source: string;
  bond: string;
  responseBond: string;
  window: number;
  filedAt: number;
  respondBy: number;
  responded: boolean;
  respondedAt: number;
  status: Status;
  outcome: Outcome;
  mask: string;
  fp: string;
  why: string;
  reverseHijack: boolean;
  repeatOf: string;
  decidedAt: number;
  appealBy: number;
  appellant: string;
  appealBond: string;
  appealMask: string;
  appealFp: string;
  appealWhy: string;
  appealOutcome: Outcome;
  finalOutcome: Outcome;
  transferOrdered: boolean;
  toComplainant: string;
  toRegistrant: string;
  finalAt: number;
  /** the view's own clock */
  now: number;
  canRespond: boolean;
  canDecide: boolean;
  canAppeal: boolean;
  canFinalize: boolean;
  appealableBy: "" | "complainant" | "respondent";
  /** only on complaint(id) */
  statement: string;
  response: string;
  appeal: string;
};

export type Page<T> = { total: number; rows: T[]; now: number };

export type Stats = {
  complaints: number;
  badFaith: number;
  denied: number;
  reverseHijack: number;
  unclear: number;
  unreadable: number;
  repeat: number;
  withdrawn: number;
  appeals: number;
  appealsUpheld: number;
  refused: number;
  bondsHeld: string;
  credit: string;
  balanceOwed: string;
  archivePrefix: string;
};

export type DomainView = { domain: string; open: string; transferOrderedIn: string; total: number; rows: Complaint[]; now: number };

export type Arg = string | number | bigint;
export type Call = { fn: string; args: Arg[]; value?: bigint; label: string };

export type TxStatus = {
  status: string;
  votes: { agree: number; disagree: number; idle: number };
  applied: boolean | null;
  undetermined: boolean;
  exec: string | null;
  result: Record<string, unknown> | null;
  message: string;
};

export type Role = "complainant" | "registrant" | "visitor";
