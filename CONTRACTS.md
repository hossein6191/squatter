# Contracts

One file. `contracts/squatter.py`, class `Squatter`, is the contract. It targets GenVM v0.4 (`# v0.4.0`, runner
`py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0`), the runner Studio v0.123 ships.

## Squatter

### Purpose

A cheap, fast, transparent first pass at a domain-name dispute. A mark holder says a name was registered and is
used in bad faith; the registrant may answer; the network reads the site at that name against a closed,
published standard and the bonds move on the reading. A "transfer ordered" record is the strongest result. The
contract cannot move a real domain name. The record is for a registrar, a registry or a court to act on.

### Constructor

`__init__(archive_prefix)`: `""` (read live sites only) or one plain https prefix ending in `/` under which
snapshots are kept, written as `<prefix><name>/...`. The demo register uses the repository's `pages/` folder at
one commit.

### Consensus

One round, `_judge(url, complaint, statements)`. It runs in `decide()` (the first reading) and in `appeal()`
(the second and final reading), neither of which takes value. It is one `gl.vm.run_nondet(leader_fn,
validator_fn)` block. The leader closure:

1. `got = gl.nondet.web.get(url)`. A raise is `[TRANSIENT]`, and so is a 5xx. Nothing is stored.
2. A 4xx is **recorded**: the value is `{"mask": "-------", "fp": "", "why": "status"}`.
3. `page = _collapsed(_visible(_decoded(body)))`: the first 128,000 bytes as UTF-8, the first 32,000 characters
   walked for tags (each tag becomes a space, and script and style text is dropped), whitespace collapsed. Empty
   is recorded as `why: "empty"`. More than 6,000 characters is recorded as `why: "long"`, because a page is
   judged whole or not at all.
4. Two askings. Forward: COMPLAINT, the statements (COMPLAINANT, REGISTRANT, APPEAL, each only when present),
   PAGE, then the seven questions `sale … personal`. Backward: every block and every question in the exact
   reverse. Each asking returns one JSON object with the seven keys, each `present`, `absent` or `unclear`.
5. A model failure is `[LLM_ERROR]`. The value returned is `{"mask": <7 letters>, "fp": <16 hex of sha256(page)>,
   "why": ""}`.

The validator (`_agrees`) always repeats the whole task itself inside `try`. When the leader returned a value,
the validator agrees only if its own value is equal on mask, fp and why. When the leader failed, it agrees only
if it fails the same way: the same `[EXPECTED]`/`[EXTERNAL]` text, or `[TRANSIENT]` on both sides. It never
agrees with `[LLM_ERROR]`.

| factor | question (abridged; `rules()` has them word for word) | kind |
|---|---|---|
| sale | offers the domain name itself for sale, rent or transfer, or invites offers | bad faith |
| pose | presents itself as the mark holder's own site, or as run or authorised by it | bad faith |
| divert | sells, advertises or links to goods of the mark holder's kind from anyone else | bad faith |
| parked | a parked or placeholder page made up mainly of advertising links | bad faith |
| critic | criticism, commentary, review or fan material about the mark holder, selling nothing | legitimate |
| business | a working business with its own goods, other than the name, in a different line | legitimate |
| personal | an individual's or family's own site, neither a business nor about the mark holder | legitimate |

Letter per factor: `P` when it is present in both orders, `A` when it is absent in both orders, `U` for anything
else (an unreadable answer included).

| outcome | rule over the mask (code) |
|---|---|
| bad_faith | a bad-faith factor is `P`, and every legitimate use is `A` |
| denied | no bad-faith factor is `P` or `U`; `reverse_hijack` when a legitimate use is `P` |
| unclear | anything else |
| unreadable | `-------`: 4xx, empty, or too long to judge whole |
| repeat | a later complaint on the same name whose page text has the same fingerprint as one already decided |

### State

`complaint_rows` (`D1`, `D2`, ...; scalars only), `index`/`counts` (numbered lists: `by:<address>`,
`against:<address>`, `domain:<name>`), `open_for` (name → its open complaint), `ordered` (name → the complaint
that ordered its transfer), `decided_fps` (`<name>|<fp>` → the complaint that decided that text), `balances`
(credit), and counters. `stats().balance_owed` = bonds of complaints not yet final + all credit.

### Methods

| method | who | when | value |
|---|---|---|---|
| `file_complaint(domain, mark, business, page_url, registrant, window_seconds, statement)` | anyone, who becomes the complainant | the name has no open complaint and was never ordered transferred | payable: the bond, 0.01 to 100 GEN |
| `respond(complaint, response)` | the named registrant | once, while the complaint is filed and its window runs | payable: exactly the bond |
| `withdraw_complaint(complaint)` | the complainant | before any response | none |
| `decide(complaint)` | complainant or registrant | after a response, or once the window has closed | none; one round |
| `appeal(complaint, statement)` | the losing side (the registrant after bad faith, the complainant after denied) | once, inside the appeal window (the same length as the response window) | 2 × bond from credit; one round |
| `finalize(complaint)` | complainant or registrant | a decided complaint once its appeal window has closed | none |
| `deposit()` / `withdraw()` | anyone, its own credit | any time | payable / none |

Views: `complaint(id)`, `complaints(offset, limit)`, `complaints_by(address, ...)`,
`complaints_against(address, ...)`, `domain(name)`, `credit(address)`, `stats()`, `rules()`. Lists return 20 rows
at most per page. Each row carries `can_respond`, `can_decide`, `can_appeal`, `can_finalize` and `appealable_by`
on the read's own clock.

### Money

| final outcome | complainant | registrant |
|---|---|---|
| bad_faith | its bond + the response bond; transfer ordered | |
| denied | | its own bond + the complaint bond |
| unclear, unreadable, repeat | its bond back | its bond back |
| withdrawn | its bond back | |
| appeal, second reading agrees | | 2 × bond goes to the other side |
| appeal, second reading differs (or cannot read the page) | | 2 × bond back to the appellant |

Everything is paid into credit. Only `withdraw()` and the refund of a refused payable call send value out.
