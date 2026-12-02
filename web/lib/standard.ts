// The published standard in the site's words, and the code that turns seven letters into an outcome, the
// same rule the contract runs (contracts/squatter.py, _outcome). The site never decides anything with it: it
// explains a stored reading, and the unit tests check it agrees with the contract's own table. Pure.

import type { Complaint, Outcome } from "./types.ts";

export type Factor = "sale" | "pose" | "divert" | "parked" | "critic" | "business" | "personal";
export const FACTORS: Factor[] = ["sale", "pose", "divert", "parked", "critic", "business", "personal"];
export const BAD_FAITH: Factor[] = ["sale", "pose", "divert", "parked"];
export const LEGITIMATE: Factor[] = ["critic", "business", "personal"];

/** The question in plain words (rules() on the standard page has the contract's exact wording). */
export const FACTOR_WORDS: Record<Factor, string> = {
  sale: "offers the domain name itself for sale, rent or transfer, or invites offers",
  pose: "presents itself as the mark holder's own site, or as run or authorised by it",
  divert: "sells, advertises or links to goods of the mark holder's kind from someone else",
  parked: "is a parked or placeholder page made up mainly of advertising links",
  critic: "is criticism, commentary, review or fan material about the mark holder, selling nothing",
  business: "is a working business with its own goods, in a different line from the mark holder's",
  personal: "is an individual's or a family's own site, neither a business nor about the mark holder",
};

export const FACTOR_SHORT: Record<Factor, string> = {
  sale: "Name for sale",
  pose: "Poses as the holder",
  divert: "Sells a rival's goods",
  parked: "Parked with adverts",
  critic: "Review or criticism",
  business: "Other business",
  personal: "Personal site",
};

export const LETTER_WORDS: Record<string, string> = {
  P: "present in both orders",
  A: "absent in both orders",
  U: "unsettled: the two orders differed, or an answer was unreadable",
  "-": "not judged",
};

/** The contract's rule over the mask, and whether a denial is flagged reverse hijacking. */
export function outcomeOf(mask: string): { outcome: Outcome; reverseHijack: boolean } {
  if (mask === "-------") return { outcome: "unreadable", reverseHijack: false };
  if (!/^[PAU]{7}$/.test(mask)) return { outcome: "", reverseHijack: false };
  const bad = mask.slice(0, 4);
  const legit = mask.slice(4);
  if (bad.includes("P") && !legit.includes("P") && !legit.includes("U")) return { outcome: "bad_faith", reverseHijack: false };
  if (!bad.includes("P") && !bad.includes("U")) return { outcome: "denied", reverseHijack: legit.includes("P") };
  return { outcome: "unclear", reverseHijack: false };
}

/** The published rule for each outcome, as rules() states it. */
export const OUTCOME_RULE: Record<Exclude<Outcome, "">, string> = {
  bad_faith: "some bad-faith factor P, and every legitimate use A",
  denied: "no bad-faith factor P or U; reverse_hijack when a legitimate use is P as well",
  unclear: "anything else",
  unreadable: "the page answered 4xx, read as nothing, or ran past 6000 characters of visible text",
  repeat: "the same page text (fingerprint) was already decided for this name",
};

export const OUTCOME_NAME: Record<Exclude<Outcome, "">, string> = {
  bad_faith: "Bad faith",
  denied: "Denied",
  unclear: "Unclear",
  unreadable: "Unreadable",
  repeat: "Repeat",
};

const named = (fs: Factor[]) => fs.map((f) => FACTOR_SHORT[f].toLowerCase()).join(", ");

/** Why this mask gives this outcome, in one sentence built from the letters themselves. */
export function explainMask(mask: string): string {
  const { outcome, reverseHijack } = outcomeOf(mask);
  if (!outcome) return "";
  if (outcome === "unreadable") return "The page could not be judged whole, so no factor was read.";
  const at = (l: string, fs: Factor[]) => fs.filter((f) => mask[FACTORS.indexOf(f)] === l);
  const badP = at("P", BAD_FAITH);
  const badU = at("U", BAD_FAITH);
  const legP = at("P", LEGITIMATE);
  const legU = at("U", LEGITIMATE);
  if (outcome === "bad_faith") return `Bad faith: ${named(badP)} is present in both orders and every legitimate use is absent.`;
  if (outcome === "denied")
    return reverseHijack
      ? `Denied: no bad-faith factor is present or unsettled, and ${named(legP)} is present, so the complaint is flagged as reverse hijacking.`
      : "Denied: no bad-faith factor is present or unsettled, so the complaint has not shown bad faith.";
  if (badP.length && (legP.length || legU.length)) return `Unclear: ${named(badP)} is present, but so is a legitimate use (${named([...legP, ...legU])}), so neither side wins.`;
  return `Unclear: ${named(badU)} is unsettled, so the reading did not settle.`;
}

export type Stamp = { text: string; tone: "transfer" | "denied" | "hijack" | "unclear" | "grey" | "open" };

/** The stamp a complaint carries on its record card. */
export function stampOf(c: Pick<Complaint, "status" | "outcome" | "finalOutcome" | "transferOrdered" | "reverseHijack">): Stamp {
  if (c.status === "withdrawn") return { text: "WITHDRAWN", tone: "grey" };
  if (c.status === "filed") return { text: "COMPLAINT FILED", tone: "open" };
  if (c.status === "answered") return { text: "ANSWERED", tone: "open" };
  const o = c.status === "final" ? c.finalOutcome : c.outcome;
  if (o === "bad_faith") return c.transferOrdered ? { text: "TRANSFER ORDERED", tone: "transfer" } : { text: "BAD FAITH · APPEAL OPEN", tone: "transfer" };
  if (o === "denied") return c.reverseHijack ? { text: "REVERSE HIJACKING", tone: "hijack" } : { text: "COMPLAINT DENIED", tone: "denied" };
  if (o === "unclear") return { text: "UNCLEAR", tone: "unclear" };
  if (o === "unreadable") return { text: "UNREADABLE", tone: "grey" };
  if (o === "repeat") return { text: "REPEAT", tone: "grey" };
  return { text: c.status.toUpperCase(), tone: "grey" };
}

/** The registry-style status line, like a WHOIS "Domain Status". */
export function registryStatus(c: Pick<Complaint, "status" | "outcome" | "finalOutcome" | "transferOrdered">): string {
  if (c.status === "filed") return "disputeFiled awaitingResponse";
  if (c.status === "answered") return "disputeAnswered awaitingReading";
  if (c.status === "decided") return `disputeDecided ${c.outcome} appealWindowOpen`;
  if (c.status === "withdrawn") return "disputeWithdrawn";
  return c.transferOrdered ? "disputeFinal transferOrdered" : `disputeFinal ${c.finalOutcome}`;
}
