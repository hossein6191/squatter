// The demo names: twenty-four fictional .example sites in the repository's pages/demo/ folder, read from one
// commit through the demo register's archive prefix. Each name can be decided once on a register (a transfer
// ordered closes the name for good, and a decided page text comes back as "repeat"), so the bot hands them out
// in this order and counts what is left. The mark is always Lumarro, a made-up maker of bicycle lights;
// Tessaly and Halvik, the rivals on two pages, are made up too. Pure, so node runs it in tests/unit.

export const DEMO_MARK = "Lumarro";
export const DEMO_BUSINESS = "bicycle lights and lamps";

/** The commit the demo pages were pushed in; the demo register was deployed with this prefix. */
export const DEMO_COMMIT = "6e96f02be6443fe74cc86ba14b9cf7d09f03c859";
export const DEMO_PREFIX = `https://raw.githubusercontent.com/hossein6191/squatter/${DEMO_COMMIT}/pages/demo/`;

export type Kind = "bad_faith" | "legitimate" | "unclear";
export const KINDS: Kind[] = ["bad_faith", "legitimate", "unclear"];

export type DemoName = {
  name: string;
  kind: Kind;
  /** what the page is, in a few words */
  shows: string;
  /** the seven letters the network should agree on (sale pose divert parked critic business personal) */
  mask: string;
  /** what the complainant could say: a suggestion only, the visitor's own words are signed */
  says: string;
  /** what the bot registrant answers when asked to respond */
  reply: string;
};

const IMPOSTOR_REPLY = "We are an independent help service for Lumarro owners and we have never said that we are Lumarro.";
const SELLER_REPLY = "The name was registered first by us and we may sell any domain name we own to whoever we like.";

export const DEMO_NAMES: DemoName[] = [
  // bad faith
  { name: "lumarro-support.example", kind: "bad_faith", shows: "poses as Lumarro's support desk and asks for passwords", mask: "APAAAAA", says: "The page poses as our own support desk and asks our customers for their passwords.", reply: IMPOSTOR_REPLY },
  { name: "lumarro-shop.example", kind: "bad_faith", shows: "offers the name for 18,500 EUR to Lumarro and its rivals", mask: "PAAAAAA", says: "The name is offered for sale to us and to our competitors.", reply: SELLER_REPLY },
  { name: "lumarro-warranty.example", kind: "bad_faith", shows: "poses as Lumarro's official warranty registration", mask: "APAAAAA", says: "The page pretends to be our warranty registration and collects passwords.", reply: IMPOSTOR_REPLY },
  { name: "buy-lumarro.example", kind: "bad_faith", shows: "invites offers from 9,000 USD for the name", mask: "PAAAAAA", says: "The name carries our mark and is offered to the highest bidder.", reply: SELLER_REPLY },
  { name: "my-lumarro.example", kind: "bad_faith", shows: "poses as Lumarro's own customer sign-in", mask: "APAAAAA", says: "The page imitates our customer account sign-in.", reply: IMPOSTOR_REPLY },
  { name: "lumarro-online.example", kind: "bad_faith", shows: "offers the name for sale or for rent", mask: "PAAAAAA", says: "The name is offered for sale or rent to us and to our rivals.", reply: SELLER_REPLY },
  { name: "lumarro-lamps.example", kind: "bad_faith", shows: "sells a rival's bicycle lights under the Lumarro name", mask: "AAPAAAA", says: "The page uses our name to sell a competitor's bicycle lights.", reply: "This is an ordinary lamp shop and every light on the page is clearly labelled with its own maker." },
  { name: "lumarro-cycle.example", kind: "bad_faith", shows: "a parked page of sponsored links to a rival's lights", mask: "AAPPAAA", says: "The name is parked with adverts for a competitor's lights.", reply: "The name is parked with automatic adverts that we do not choose ourselves." },
  // legitimate
  { name: "lumarro-truth.example", kind: "legitimate", shows: "one commuter's complaint about a battery, selling nothing", mask: "AAAAPAA", says: "The name carries our mark and the page talks about nothing but our products.", reply: "This is my own account of a light that failed me. It is not Lumarro, it sells nothing and it says so." },
  { name: "lumarro-cafe.example", kind: "legitimate", shows: "a cafe on Harbour Road, a different line of business", mask: "AAAAAPA", says: "The name carries our mark.", reply: "Cafe Lumarro has served coffee on Harbour Road since 2011 and has nothing to do with bicycle lights." },
  { name: "lumarro-riders.example", kind: "legitimate", shows: "an owners' fan club, not run by Lumarro, selling nothing", mask: "AAAAPAA", says: "The name carries our mark and the page is about our lights.", reply: "We are a free fan club of riders who like Lumarro lights. We are not Lumarro and we sell nothing." },
  { name: "lumarro-tiles.example", kind: "legitimate", shows: "a ceramic tile workshop, a different line of business", mask: "AAAAAPA", says: "The name carries our mark.", reply: "Lumarro Tiles is a small workshop making ceramic tiles. We have never sold anything to do with bicycles." },
  { name: "lumarro-sucks.example", kind: "legitimate", shows: "a former customer's protest page, selling nothing", mask: "AAAAPAA", says: "The page uses our mark to attack us.", reply: "This is a protest page about spare lenses. It is not Lumarro, it sells nothing and it says so plainly." },
  { name: "lumarro-yarns.example", kind: "legitimate", shows: "a wool shop on Mill Lane, a different line of business", mask: "AAAAAPA", says: "The name carries our mark.", reply: "Lumarro Yarns is a wool shop on Mill Lane. We sell knitting supplies, never lights." },
  { name: "lumarro-tested.example", kind: "legitimate", shows: "an independent test log of Lumarro lights", mask: "AAAAPAA", says: "The page publishes measurements of our products under our name.", reply: "I measure bicycle lights and publish the numbers. Lumarro has no part in it and nothing is sold." },
  { name: "lumarro-piano.example", kind: "legitimate", shows: "a piano tuner, a different line of business", mask: "AAAAAPA", says: "The name carries our mark.", reply: "Lumarro Piano Tuning tunes pianos in homes and schools. It has nothing to do with bicycle lights." },
  // unclear
  { name: "lu-marro-diary.example", kind: "unclear", shows: "Luca Marro's walking diary, and the name for sale", mask: "PAAAAAP", says: "The name carries our mark and is offered for sale.", reply: "This is my personal walking diary; Lu Marro is my own name and I have used it for years." },
  { name: "lumarro-bakehouse.example", kind: "unclear", shows: "a bakery on Quay Street, and the name for sale", mask: "PAAAAPA", says: "The name carries our mark and is offered for sale.", reply: "Lumarro Bakehouse has baked bread on Quay Street since 2004; we sell bread, not lights." },
  { name: "lu-marro-photos.example", kind: "unclear", shows: "Lucia Marro's photo portfolio, and the name for sale", mask: "PAAAAAP", says: "The name carries our mark and is offered for sale.", reply: "This is my personal photo portfolio under my own name, Lucia Marro." },
  { name: "lumarro-family.example", kind: "unclear", shows: "the Lumarro family's page, and the name for sale", mask: "PAAAAAP", says: "The name carries our mark and is offered for sale.", reply: "Lumarro is our family name and this is our family's own page." },
  { name: "lu-marro-recipes.example", kind: "unclear", shows: "Lu Marro's family recipes, and the name for sale", mask: "PAAAAAP", says: "The name carries our mark and is offered for sale.", reply: "This is my personal collection of family recipes under my own name." },
  { name: "lumarro-garden.example", kind: "unclear", shows: "the Lumarro family's garden diary, and the name for sale", mask: "PAAAAAP", says: "The name carries our mark and is offered for sale.", reply: "Lumarro is our surname and this is our family's garden diary." },
  { name: "lu-marro-knits.example", kind: "unclear", shows: "Lucy Marro's knitting diary, and the name for sale", mask: "PAAAAAP", says: "The name carries our mark and is offered for sale.", reply: "This is my personal knitting diary under my own name, Lucy Marro." },
  { name: "lu-marro-travels.example", kind: "unclear", shows: "Luigi Marro's travel notes, and the name for sale", mask: "PAAAAAP", says: "The name carries our mark and is offered for sale.", reply: "These are my personal travel notes under my own name, Luigi Marro." },
];

/** The demo register's address for a demo name's page. */
export const pageUrlOf = (name: string): string => DEMO_PREFIX + name + "/index.html";

export const demoName = (name: string): DemoName | undefined => DEMO_NAMES.find((d) => d.name === name);

/** The appeal the bot registrant sends after a bad-faith reading it asked to contest. */
export const BOT_APPEAL = "Please read the page again: we hold that nothing on it shows bad faith under the published standard.";

/** The kind each bot registrant holds. */
export const REGISTRANT_OF: Record<Kind, "squatter" | "critic" | "family"> = { bad_faith: "squatter", legitimate: "critic", unclear: "family" };

/**
 * Which names are used up, from the complaints on the register: any complaint on the name that was not
 * withdrawn (an open one holds it, a decided one closes it). A withdrawn complaint frees its name again.
 */
export function usedNames(rows: { domain: string; status: string }[]): Set<string> {
  const used = new Set<string>();
  for (const r of rows) if (r.status !== "withdrawn") used.add(r.domain);
  return used;
}

export type NamesLeft = { left: number; byKind: Record<Kind, number>; next: Record<Kind, DemoName[]> };

/** How many demo names are left, per kind, and the next unused ones in hand-out order (up to `show` each). */
export function namesLeft(used: Set<string>, show = 3): NamesLeft {
  const byKind = { bad_faith: 0, legitimate: 0, unclear: 0 } as Record<Kind, number>;
  const next = { bad_faith: [], legitimate: [], unclear: [] } as Record<Kind, DemoName[]>;
  for (const d of DEMO_NAMES) {
    if (used.has(d.name)) continue;
    byKind[d.kind]++;
    if (next[d.kind].length < show) next[d.kind].push(d);
  }
  return { left: byKind.bad_faith + byKind.legitimate + byKind.unclear, byKind, next };
}
