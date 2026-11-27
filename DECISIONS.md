# Decisions

The boundary first, then the standard, the outcome rule, the page, the parties, the appeal, the money, the
bounds, then what was measured and what is not verified.

## 1. The boundary: what the network agrees on

**Seven letters, a fingerprint and a reason token.** The round stores a letter the contract wrote for each
factor of the standard (`P`, `A`, `U`), the fingerprint of the page text every validator read, and, only for a
page that could not be judged, one of three closed reasons (`status`, `empty`, `long`). That is the coarsest
value that still says *why* the outcome is what it is. A score, a quote chosen by the model or a reason in the
model's words would put into storage things that honest nodes reach differently while agreeing on the verdict.

**The outcome is not part of the agreed value; it is code over it.** Storing only the outcome would agree more
often, because two nodes could reach `bad_faith` through different factors. That would also hide a
disagreement about why, and the record a registrar reads is the mask. Exact equality on the seven letters is the
price. The demo pages are written so that every factor is plainly present or plainly absent (section 9).

**What a program can check, the program checks.** The name's shape, the mark's alphabet and its presence in the
name, the line of business, the statement lengths, the page address, that the page is read at the disputed name,
the registrant's address, the window, the bond, the one open complaint per name, a name already ordered
transferred, who may respond, decide, appeal and finalize, and when: every one of these is decided before any
page is fetched. The outcome, the reverse-hijack flag, the repeat rule and the settlement are code.

## 2. The standard: seven one-condition questions

The idea follows the familiar shape of domain-dispute policy, written in our own words: offering the name for
sale; a site that poses as the mark holder; a site that diverts the mark holder's customers to others; a parked
page of advertising links; set against criticism or fan use, an unrelated bona fide business, and a personal
site.

**Each question asks one thing.** Compound questions ("offers the name for sale *to the mark holder or a
competitor* *for more than it cost*") split honest readers on the clause they weigh differently. The
standard asks whether the page offers the name for sale or invites offers. Whether that is bad faith is left to
the combination rule, together with the other six answers.

**The questions are written so they do not overlap.** A review site written by one person could read as
`critic` and as `personal`. The personal question therefore ends "neither a business nor about the MARK
holder". A page offering the name for sale could read as a business, so the business question says "other than
the domain name". A support site claiming to be the mark holder could read as diverting, so the divert question
says "from anyone other than the MARK holder". Each of these clauses was added after asking, of each demo page,
which second factor an honest reader might also tick.

**Three words, defined once.** present: the page plainly shows it. absent: the page plainly does not. unclear:
the page does not let you decide. An answer outside those words, in any key, reads as `U`.

## 3. Both orders, one block

The two askings reverse both the blocks and the order of the questions. A reader swayed by which block it sees
first, or by which question it is asked first, answers differently in the two askings and lands on `U`. The
disagreement is stored in the mask, not tolerated in the comparison. Seven questions are asked in one prompt per
order (two model calls per node) rather than fourteen single-question prompts, which keeps one round within what
Studio executes comfortably. Each question is still asked on its own line under its own key.

## 4. The outcome rule

    bad_faith   some bad-faith factor P, and every legitimate use A
    denied      no bad-faith factor P or U                    (reverse_hijack when a legitimate use is P)
    unclear     anything else

**The burden is on the complainant.** A page that shows nothing (all `A`) is denied, not unclear: the complaint
has not shown bad faith. A bad-faith factor that is only `U` cannot win, but it does stop a denial: the page
might show it.

**A legitimate use blocks bad faith even when it is only unclear.** A complaint wins only when the page shows a
bad-faith factor and plainly shows no legitimate use. A page that is both a personal diary and offered for sale
(the `lu-marro.example` demo) is unclear and both bonds go back. A first-pass reading should not order a transfer
there; a human panel should look at it.

**Reverse hijacking is flagged only on a clear denial.** The flag means the page plainly shows a legitimate use
and plainly shows none of the bad-faith factors. Nothing is fined for it beyond the lost bond: it is a public
record against the complainant's address.

## 5. The page

**Read at the disputed name.** A complaint's page must be `https://<name>/...`, `https://www.<name>/...`, or
`<archive prefix><name>/...` under the one archive prefix the register was deployed with. Without this, a
complainant could point at a page it wrote itself and have any name judged by it.

**Judged whole or not at all.** More than 6,000 characters of visible text is `unreadable`, not judged in
part: a bad-faith factor past a cut-off would go unread while the verdict claimed the whole page.

**A page that cannot be judged is recorded, not raised.** A 4xx, an empty page (an image-only page reads as
empty: validators read text only) or an over-long page stores `unreadable` with its reason, and each bond goes
back. Raising would leave the complaint stuck forever and the bonds stranded. A failed fetch or a 5xx is
transient and stores nothing, so the reading may be asked for again.

**No re-roll of the same page.** A decided page text is remembered per name (`<name>|<fp>`). A later complaint
whose page reads the same is a `repeat`: nothing is decided and the bonds go back. A changed page is read
afresh, because the site is what is being judged.

## 6. The parties

**The complainant names the registrant's address.** The contract cannot learn who holds a domain name. The
complainant names an address, from WHOIS or from contact details on the site. Only that address may respond.
On denial the complainant's bond goes there. Naming the wrong address only hurts the complainant: it pays its
bond to whoever it named. A named registrant who never responds is still read and still decided. The
registrant may also ask for the reading itself once the window has closed (a silent registrant facing a weak
complaint wants the bond), and may appeal a bad-faith reading even if it never responded.

**Statements point; the page decides.** Both sides' statements and the appeal statement are shown to the model
fenced, with the instruction that each "counts only where the PAGE itself bears it out". The offline suite
includes a reader that believes the registrant over the page; honest readers outvote it.

**Every write reads its sender.** There is no open write. `decide` and `finalize` are open to both parties, so
neither can hold the other's bond hostage by doing nothing.

## 7. The appeal

**One, by the losing side, inside a window, at twice the bond.** The second reading includes the appellant's
statement, is made by a freshly drawn leader, and is final. If it agrees with the first, the appeal bond goes to
the other side, so an appeal is not a free second throw. If it disagrees, the new outcome stands and the bond
comes back. If the page cannot be judged the second time, the first reading stands and the bond comes back: the
appellant cannot win by taking its site down, and is not fined when the archive is unavailable.

**Unclear, unreadable and repeat are final at once.** Nobody lost a bond on them, so there is nothing to appeal.
The complainant may file again once the page changes.

## 8. The money and the bounds

All bonds are held per complaint and settled into credit. Payable calls (`file_complaint`, `respond`,
`deposit`) never run the model and never raise; every refusal returns the value in the same transaction. The
judged calls take no value: the appeal bond comes from credit. Each call touches one complaint. No loop is
bounded by anything a stranger can grow (a static test checks every loop), and lists return 20 rows at most.

## 9. The demo pages

Six fictional sites under `pages/<name>/index.html`. The mark is Lumarro, a made-up maker of bicycle lights, and
the competitor named on the parked page is Corvane, also made up. Every name ends in `.example`. Each page shows
its factor in the words the question uses: "This is the official Lumarro site", "This domain name … is for sale.
Make me an offer", "This site is not run by, paid by or connected with Lumarro … sells nothing, carries no
adverts", "This domain is parked. Sponsored listings". Four of them are read on chain; the parked page and the
bakery are covered offline and are there for the site's demonstration.

## 10. Measured, and not verified

- The v0.4 API was taken from the Corroborate contract, which runs on Studio v0.123: `gl.message.raw["datetime"]`,
  `gl.storage.allow`, `gl.nondet.web.get`, `emit_transfer(value)`. `genvm-lint` 0.11.1rc2 passes validation and
  reports only E014 on the `@gl.storage.allow` dataclass, a documented false positive.
- Whether seven-letter masks agree across Studio's heterogeneous validator pool on pages less crisp than the
  demo is not verified. A real page that honest models read differently on one factor gets no agreement and
  stores nothing; the parties may ask again, and the cost is the round's fee.
- Live sites (`https://<name>/`) are allowed but were not exercised: a live site that changes between
  validators' fetches gets no agreement.
