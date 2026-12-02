// What a complaint's page tells each person while it waits: what is happening and who it waits for, how long,
// whether anything is needed from you now, whether you can leave, and where the money is. And which buttons
// each role gets. State + role + the chain clock in, plain lines out. Pure, so node tests every state and role.

import { gen, span } from "./format.ts";
import type { Complaint, Role } from "./types.ts";

export type Guide = {
  title: string;
  what: string;
  howLong: string;
  needYou: string;
  canLeave: string;
  money: string;
};

export type Action = "respond" | "withdraw" | "decide" | "appeal" | "finalize";

const LEAVE = "Yes. Everything is on chain; this page shows the same state when you come back.";

/** The role of an address on a complaint. */
export function roleOf(c: Pick<Complaint, "complainant" | "registrant">, address: string): Role {
  const a = (address || "").toLowerCase();
  if (a && a === c.complainant) return "complainant";
  if (a && a === c.registrant) return "registrant";
  return "visitor";
}

/** The buttons a role gets now, by the chain clock `now`. The contract checks all of it again. */
export function actionsFor(c: Complaint, role: Role, now: number): Action[] {
  const out: Action[] = [];
  if (role === "visitor") return out;
  if (role === "registrant" && c.status === "filed" && now < c.respondBy) out.push("respond");
  if (role === "complainant" && c.status === "filed") out.push("withdraw");
  if (c.status === "answered" || (c.status === "filed" && now >= c.respondBy)) out.push("decide");
  if (c.status === "decided" && now < c.appealBy) {
    const loser = c.outcome === "bad_faith" ? "registrant" : "complainant";
    if (role === loser) out.push("appeal");
  }
  if (c.status === "decided" && now >= c.appealBy) out.push("finalize");
  return out;
}

const bothHeld = (c: Complaint) => `The register holds both bonds, ${gen(c.bond)} from each side.`;

export function guideFor(c: Complaint, role: Role, now: number): Guide {
  const left = (t: number) => span(t - now);
  const you = role !== "visitor";
  const bond = gen(c.bond);
  if (c.status === "withdrawn")
    return {
      title: "Withdrawn",
      what: "The complainant withdrew this complaint before the registrant answered. Nothing was read.",
      howLong: "Nothing more happens to it.",
      needYou: "Nothing.",
      canLeave: LEAVE,
      money: `The ${bond} bond went back to the complainant's credit on this register.`,
    };
  if (c.status === "filed") {
    const open = now < c.respondBy;
    if (open)
      return {
        title: "Waiting for the registrant",
        what: "The complaint is filed. The named registrant may answer once, staking the same bond, until the window closes. Nobody can ask for the reading before then unless the registrant answers.",
        howLong: `The response window closes in ${left(c.respondBy)}.`,
        needYou:
          role === "registrant"
            ? `Yes, if you want to be heard: answer with a short statement and a ${bond} stake. If you stay silent the page is still read, and you can still appeal a bad-faith reading.`
            : role === "complainant"
              ? "Nothing. You may withdraw the complaint while nobody has answered; your bond comes back."
              : "Nothing; only the two parties act on a complaint.",
        canLeave: LEAVE,
        money: `The register holds the complainant's ${bond} bond. Nothing of the registrant's is held.`,
      };
    return {
      title: "Ready for the reading",
      what: "The response window closed with no answer. Either party may now ask the validators to read the page.",
      howLong: "Whenever a party presses Decide. The reading itself takes one to three minutes.",
      needYou: you ? "Press Decide when you are ready; the registrant's silence does not decide anything by itself." : "Nothing; only the two parties act on a complaint.",
      canLeave: LEAVE,
      money: `The register holds the complainant's ${bond} bond. Nothing of the registrant's is held.`,
    };
  }
  if (c.status === "answered")
    return {
      title: "Answered: ready for the reading",
      what: "The registrant answered and staked the bond. Either party may now ask the validators to read the page against the standard.",
      howLong: "Whenever a party presses Decide. The reading takes one to three minutes.",
      needYou: you ? "Press Decide when you are ready." : "Nothing; only the two parties act on a complaint.",
      canLeave: LEAVE,
      money: bothHeld(c),
    };
  if (c.status === "decided") {
    const loser = c.outcome === "bad_faith" ? "registrant" : "complainant";
    const winner = loser === "registrant" ? "complainant" : "registrant";
    const open = now < c.appealBy;
    return {
      title: open ? "Decided: the appeal window is open" : "Decided: ready to finalize",
      what: open
        ? `The reading went against the ${loser}. The ${loser} may appeal once, staking ${gen(BigInt(c.bond) * 2n)} from credit; a second reading is then final. Otherwise it becomes final when the window closes.`
        : "The appeal window closed with no appeal. Either party may finalize, which pays the bonds out.",
      howLong: open ? `The appeal window closes in ${left(c.appealBy)}.` : "Whenever a party presses Finalize; it takes under a minute.",
      needYou:
        role === loser && open
          ? `Only if you disagree: deposit ${gen(BigInt(c.bond) * 2n)} into credit and appeal with a short statement. If the second reading agrees, that stake goes to the ${winner}.`
          : role === winner && open
            ? "Nothing. Wait for the window to close, then finalize."
            : you
              ? "Press Finalize to pay the bonds out."
              : "Nothing; only the two parties act on a complaint.",
      canLeave: LEAVE,
      money: `${bothHeld(c).replace("holds", "still holds")} When it is final they go to the ${winner}'s credit.`,
    };
  }
  // final
  const toC = BigInt(c.toComplainant);
  const toR = BigInt(c.toRegistrant);
  return {
    title: c.transferOrdered ? "Final: transfer ordered" : "Final",
    what: c.transferOrdered
      ? "The reading found bad faith and it is final. The register records the name as transfer ordered to the complainant's address. That is an on-chain record for a registrar or a court to act on; nothing moves a real domain name."
      : "The reading is final. Nothing more happens to this complaint.",
    howLong: "Nothing more happens to it.",
    needYou: you ? "Nothing, unless you want your credit back: the credit box sends it to your wallet." : "Nothing.",
    canLeave: LEAVE,
    money: `Paid into credit on this register: ${gen(toC)} to the complainant, ${gen(toR)} to the registrant.`,
  };
}

/** The panel shown while a transaction is going through. */
export function pendingGuide(label: string, judged: boolean): Guide {
  return {
    title: `${label}: going through`,
    what: judged
      ? "Every validator fetches the page itself, asks its model the seven questions in two orders, and agrees only when its seven letters and fingerprint equal the leader's."
      : "The validators are checking the call. No page is read in this one.",
    howLong: judged ? "Usually one to three minutes." : "Usually under a minute.",
    needYou: "Nothing. Do not send it again while it runs.",
    canLeave: "Yes. The transaction goes through without this page; the complaint shows the result when you come back.",
    money: judged ? "Nothing moves until the reading is stored. A round no majority carries stores nothing and takes nothing." : "Any value you sent is with the register; a refused call returns it in the same transaction.",
  };
}
