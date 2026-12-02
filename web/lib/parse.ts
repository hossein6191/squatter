// Every view answer of contracts/squatter.py into the shapes in lib/types.ts. A view returns a JSON string;
// anything malformed maps to a safe empty value, never a throw in the middle of a page. Pure.

import type { Complaint, DomainView, Outcome, Page, Stats, Status } from "./types.ts";

type Obj = Record<string, unknown>;

export const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : typeof v === "number" || typeof v === "bigint" ? String(v) : d);
export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const atto = (v: unknown) => (/^\d+$/.test(str(v)) ? str(v) : "0");
const bool = (v: unknown) => v === true;

export function parseView(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export const asObj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

const STATUSES: Status[] = ["filed", "answered", "decided", "final", "withdrawn"];
const OUTCOMES: Outcome[] = ["bad_faith", "denied", "unclear", "unreadable", "repeat"];
const outcome = (v: unknown): Outcome => (OUTCOMES.includes(str(v) as Outcome) ? (str(v) as Outcome) : "");
const mask = (v: unknown) => (/^[PAU-]{7}$/.test(str(v)) ? str(v) : "");

export function mapComplaint(raw: unknown): Complaint | null {
  const o = asObj(raw);
  if (!/^D[1-9]\d*$/.test(str(o.complaint))) return null;
  const status = STATUSES.includes(str(o.status) as Status) ? (str(o.status) as Status) : "filed";
  const by = str(o.appealable_by);
  return {
    id: str(o.complaint),
    complainant: str(o.complainant).toLowerCase(),
    registrant: str(o.registrant).toLowerCase(),
    domain: str(o.domain),
    mark: str(o.mark),
    business: str(o.business),
    url: str(o.url),
    source: str(o.source),
    bond: atto(o.bond),
    responseBond: atto(o.response_bond),
    window: num(o.window),
    filedAt: num(o.filed_at),
    respondBy: num(o.respond_by),
    responded: bool(o.responded),
    respondedAt: num(o.responded_at),
    status,
    outcome: outcome(o.outcome),
    mask: mask(o.mask),
    fp: str(o.fp),
    why: str(o.why),
    reverseHijack: bool(o.reverse_hijack),
    repeatOf: str(o.repeat_of),
    decidedAt: num(o.decided_at),
    appealBy: num(o.appeal_by),
    appellant: str(o.appellant),
    appealBond: atto(o.appeal_bond),
    appealMask: mask(o.appeal_mask),
    appealFp: str(o.appeal_fp),
    appealWhy: str(o.appeal_why),
    appealOutcome: outcome(o.appeal_outcome),
    finalOutcome: outcome(o.final_outcome),
    transferOrdered: bool(o.transfer_ordered),
    toComplainant: atto(o.to_complainant),
    toRegistrant: atto(o.to_respondent),
    finalAt: num(o.final_at),
    now: num(o.now),
    canRespond: bool(o.can_respond),
    canDecide: bool(o.can_decide),
    canAppeal: bool(o.can_appeal),
    canFinalize: bool(o.can_finalize),
    appealableBy: by === "complainant" || by === "respondent" ? by : "",
    statement: str(o.statement),
    response: str(o.response),
    appeal: str(o.appeal),
  };
}

export function mapPage(raw: unknown): Page<Complaint> {
  const o = asObj(raw);
  const rows = Array.isArray(o.rows) ? (o.rows.map(mapComplaint).filter(Boolean) as Complaint[]) : [];
  return { total: num(o.total), rows, now: num(o.now) };
}

export function mapDomain(raw: unknown): DomainView {
  const o = asObj(raw);
  const p = mapPage(raw);
  return { domain: str(o.domain), open: str(o.open), transferOrderedIn: str(o.transfer_ordered_in), total: p.total, rows: p.rows, now: p.now };
}

export function mapStats(raw: unknown): Stats {
  const o = asObj(raw);
  return {
    complaints: num(o.complaints),
    badFaith: num(o.bad_faith),
    denied: num(o.denied),
    reverseHijack: num(o.reverse_hijack),
    unclear: num(o.unclear),
    unreadable: num(o.unreadable),
    repeat: num(o.repeat),
    withdrawn: num(o.withdrawn),
    appeals: num(o.appeals),
    appealsUpheld: num(o.appeals_upheld),
    refused: num(o.refused_payments),
    bondsHeld: atto(o.bonds_held),
    credit: atto(o.credit),
    balanceOwed: atto(o.balance_owed),
    archivePrefix: str(o.archive_prefix),
  };
}

export const mapCredit = (raw: unknown): string => atto(asObj(raw).credit);
