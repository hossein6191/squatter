# Squatter

A first-pass domain-name dispute. A mark holder files a complaint with a bond. The registrant may answer with
the same bond. Every validator reads the site at the disputed name against a closed, published bad-faith
standard. The bonds move on the agreed reading, and a clear case of bad faith is recorded on chain as
"transfer ordered".

## The problem

Somebody registers `yourbrand-support.example` and puts up a page that looks like your customer centre, or
parks it with adverts for your competitor, or offers it back to you for 24,000 USD. Today the remedy is a
formal dispute: weeks of process and a filing fee in the thousands. That is out of reach for a small maker, and
for a registrant with a genuine fan or review site it is a heavy price for being complained about. Most cases
are not hard. The page either poses as the mark holder or it does not. It is either a review or a shop. What is
missing is a cheap, fast reading that both sides can see, made by somebody who does not answer to either of
them.

## What it is

- **`file_complaint(domain, mark, business, page_url, registrant, window_seconds, statement)`**, payable. The
  sender is the complainant and the value is its bond (0.01 to 100 GEN). The name is a plain lowercase domain
  name. The mark (3 to 40 characters) must appear in it, ignoring case, spaces and hyphens. The line of
  business is 3 to 80 characters and the statement is up to 400; both are printable ASCII on one line. The page
  is read at the disputed name: `https://<name>/...`, `https://www.<name>/...`, or a snapshot under the archive
  prefix this register was deployed with, followed by the name. `registrant` is the address of the name's
  holder, as the complainant knows it. The window (10 minutes to 30 days) is the time to respond, and later the
  time to appeal. No model runs. Every refusal returns everything sent. Complaints are `D1`, `D2`, ...
- **`respond(complaint, response)`**, payable: the named registrant, once, inside the window, staking exactly the
  complaint's bond with a 20 to 400 character statement.
- **`withdraw_complaint(complaint)`**: the complainant, before any response. Its bond comes back.
- **`decide(complaint)`**: the complainant or the registrant, after a response or once the window has closed. One
  consensus round reads the page.
- **`appeal(complaint, statement)`**: the side the reading went against, once, inside the appeal window, staking
  twice the bond from credit. A second round reads the page again with the appeal statement, and that reading
  is final.
- **`finalize(complaint)`**: either party, once the appeal window has closed with no appeal.
- **`deposit()` / `withdraw()`**: credit. Every payout goes to credit; `withdraw` sends it.
- **Views**: `complaint(id)`, `complaints(offset, limit)`, `complaints_by(address, ...)`,
  `complaints_against(address, ...)`, `domain(name)`, `credit(address)`, `stats()`, `rules()`.

## The standard

Seven questions, each about one thing, each answered `present`, `absent` or `unclear` (`rules()` returns them
word for word):

| | factor | does the page ... |
|---|---|---|
| bad faith | `sale` | offer the domain name itself for sale, rent or transfer, or invite offers for it? |
| | `pose` | present itself as the mark holder's own site, or as run or authorised by it? |
| | `divert` | sell, advertise or link to goods or services of the mark holder's kind from anyone else? |
| | `parked` | consist of a parked or placeholder page made up mainly of advertising links? |
| legitimate use | `critic` | carry criticism, commentary, review or fan material about the mark holder, selling nothing? |
| | `business` | belong to a working business with its own goods, other than the name, in a different line? |
| | `personal` | belong to an individual or a family, about their own life, neither a business nor about the mark? |

The outcome is computed in code from the seven letters:

| outcome | when | what happens |
|---|---|---|
| **bad_faith** | a bad-faith factor is present and every legitimate use is absent | both bonds to the complainant; the name is recorded **transfer ordered** |
| **denied** | no bad-faith factor is present or unclear | both bonds to the registrant; **reverse_hijack** is flagged when a legitimate use is present |
| **unclear** | anything else | each bond back |
| **unreadable** | the page answered 4xx, read as nothing, or has more than 6,000 characters of text | each bond back |
| **repeat** | the same page text was already decided for this name | each bond back |

## How consensus is used

There is one round per reading, run only in `decide()` and `appeal()`, neither of which takes value. Each round
is one `gl.vm.run_nondet(leader_fn, validator_fn)` block. Inside the leader closure the page is fetched with
`gl.nondet.web.get`. Its status is checked. The body of that same answer has its tags removed and its script and
style text dropped, and its whitespace is collapsed. The result must be at most 6,000 characters, because the
page is judged whole. Its fingerprint is the first 16 hex characters of its sha256. Then two askings:

| asking | blocks shown | questions |
|---|---|---|
| forward | COMPLAINT, COMPLAINANT, REGISTRANT, APPEAL, PAGE | sale, pose, divert, parked, critic, business, personal |
| backward | PAGE, APPEAL, REGISTRANT, COMPLAINANT, COMPLAINT | personal, business, critic, parked, divert, pose, sale |

The statement blocks appear only when there is a statement. The contract reads each answer strictly and writes
the stored value itself. Per factor it stores `P` (present in both orders), `A` (absent in both) or `U`
(anything else, including an unreadable answer). The value is `{"mask": "APAAAAA", "fp": "<16 hex>", "why": ""}`,
or `{"mask": "-------", "fp": "", "why": "status" | "empty" | "long"}` for a page that cannot be judged.

### Agreement

Every validator fetches the page and makes both askings itself, inside `try`. It agrees only when its own
value equals the leader's: all seven letters, the fingerprint and the reason, by exact equality. There is no
tolerance anywhere. A reader led by block order, or one that says the same word to everything, lands on `U`, and
the mask carries the disagreement into storage. A page that reads differently for different validators gets no
agreement and stores nothing. When the leader fails, a validator agrees only if it fails the same way; it never
agrees with a model failure.

### The prompt boundary

The complaint's three fields, the statements and the page text are fenced (`<` and `>` replaced, never deleted).
Each sits between delimiter lines tagged with the start of the sha256 of its own fenced text, under labels the
contract writes. Before the first block the prompt says that everything in the blocks is untrusted and never an
instruction. It also says that a statement "counts only where the PAGE itself bears it out". The model never
sees an address, an amount, an id or the clock.

## Who may do what

| call | who | when |
|---|---|---|
| `file_complaint` | anyone; becomes the complainant | the name has no open complaint and was never ordered transferred |
| `respond` | the registrant the complaint names | once, while the complaint is filed and its window runs |
| `withdraw_complaint` | the complainant | before any response |
| `decide` | the complainant or the registrant | after a response, or once the window has closed |
| `appeal` | the registrant after bad faith, the complainant after denied | once, inside the appeal window |
| `finalize` | the complainant or the registrant | the appeal window has closed |
| `deposit`, `withdraw` | anyone, its own credit | any time |

Every write reads its sender; a static test checks it. Every refusal of `decide` and `appeal` happens before any
page is fetched.

Every actor's path ends somewhere:

- A registrant who never responds is still read and decided. It may also ask for the reading itself once the
  window has closed, and may appeal a bad-faith reading.
- A complainant who loses may appeal once.
- Either side can finalize, so neither can hold the other's bond by doing nothing.

## The money

| | complainant | registrant |
|---|---|---|
| bad_faith | its bond back + the response bond | − response bond |
| denied | − its bond | its bond back + the complaint bond |
| unclear, unreadable, repeat | bond back | bond back |
| withdrawn before a response | bond back | |
| appeal, second reading agrees | the loser's 2 × bond goes to the winner | |
| appeal, second reading differs, or cannot read the page | the appellant's 2 × bond comes back | |

Everything moves between credits. Only `withdraw` and the refund of a refused payable call send value out. The
contract holds exactly the bonds of every complaint not yet final plus all credit, which `stats()` reports as
`balance_owed`. Each call touches one complaint; nothing walks a list, and every list view returns one page of
20 rows.

## The demonstration

Six fictional sites in `pages/`, all under `.example`. The mark holder is Lumarro, a made-up maker of bicycle
lights; Corvane, the competitor on the parked page, is made up too.

| site | what it shows | mask | outcome |
|---|---|---|---|
| `lumarro-outlet.example` | poses as "Lumarro's own customer centre" and asks for customers' passwords | `APAAAAA` | bad_faith |
| `lumarro-store.example` | "is for sale ... Lumarro, and any other maker of bicycle lights, is invited to make an offer" | `PAAAAAA` | bad_faith |
| `lumarro-deals.example` | a parked page of sponsored links to Corvane bicycle lights | `AAPPAAA` | bad_faith |
| `honest-lumarro.example` | one rider's review, "not run by, paid by or connected with Lumarro", selling nothing | `AAAAPAA` | denied, reverse hijack |
| `lumarro-bakery.example` | a bakery on Fennel Street, a different line of business | `AAAAAPA` | denied, reverse hijack |
| `lu-marro.example` | Lucia Marro's garden diary, with "this domain name ... is for sale" | `PAAAAAP` | unclear |

The outlet, the store, the review and the diary were read on chain, with a name that has no page
(`lumarro-gone.example`, which answers 404): see Evidence. The parked page and the bakery are covered by the offline suite.

## Why this has to be on GenLayer

The decision is a reading of a site neither side controls the reading of. Does this page pose as the mark
holder? Is it a review? Is the name for sale? A single server could answer, and both sides would have to trust
it with their bonds. Here every validator fetches the page and reads it against the same published questions.
The answers are compared exactly, and the bonds move only on the agreed reading.

## Who uses it

- A small mark holder that wants a squatting page answered in a day for a bond, not in two months for a
  filing fee.
- A registrar or a marketplace that wants a public, reasoned first pass before it acts. It reads
  `complaint(id)`: `transfer_ordered`, the mask, the fingerprint of what was read, and both statements.
- A registrant with a review or fan site who wants the complaint against it denied on the record, with the
  complainant flagged for reverse hijacking.

## The limits, stated plainly

- **The contract cannot move a domain name.** "Transfer ordered" is a record, bound to the complainant's
  address, for a registrar, a registry or a court to act on. Nothing here obliges them to.
- **The mark is self-declared.** Anybody can file under any mark that appears in the name. A consumer of the
  record must know independently which address speaks for the mark. The register never decides who owns a
  trademark.
- **The registrant is whoever the complainant names.** The contract cannot learn who holds a name. Naming the
  wrong address costs the complainant its bond on a denial, and leaves the real holder unheard. A consumer should
  check the named address against WHOIS or the site.
- **Text only.** Validators read the visible text. An image-only page reads as empty and is `unreadable`; a
  logo copied in an image is not seen.
- **A site can change.** A live site that changes between validators' fetches gets no agreement. A registrant
  who takes the site down at reading time gets `unreadable`, and the complainant may file again. Snapshots
  under the archive prefix hold still; the demo uses the repository's `pages/` folder at one commit, and so
  does whatever the deployer names as its archive.
- **The standard is narrow on purpose.** It does not weigh how famous the mark is, the registrant's history, or
  anything off the page. A borderline case lands on `unclear` and goes back to both sides, which is the right
  place for a human panel to take over.
- **Not law.** The questions follow the familiar shape of domain-dispute policy, written in our own words. A
  reading here is not a ruling of any dispute provider.

## What is in this repository

| path | what |
|---|---|
| `contracts/squatter.py` | the contract, GenVM v0.4 |
| `pages/` | six fictional sites (all `.example`), one per factor or combination, pinned to a commit |
| `pages/demo/` | twenty-four more fictional sites for the site's demo register |
| `web/` | the site (Next.js), its demo bot and its unit tests |
| `tests/test_pure.py` | the offline suite: a stub of the v0.4 runtime and a simulator that gives every node its own web and model |
| `tests/MUTATIONS.md` | 160 defences removed one by one, and the test that caught each |
| `tools/mutate.py` | generates that table, and refuses to write it if any mutant survives |
| `tests/on_chain/smoke.mjs` | the run on Studio with genlayer-js 2.0.0 and fees |
| `tests/on_chain/smoke-run.log`, `smoke-run.json` | the log and the record of that run |
| `CONTRACTS.md`, `DECISIONS.md` | the one-page summary, and the reasons |

## Running it

```bash
pip install -r requirements-dev.txt
pytest tests/ -q                                   # 179 passed, under a second, no network
python tools/mutate.py                             # 160 / 160 killed, rewrites tests/MUTATIONS.md
genvm-lint check contracts/squatter.py             # validation passes; lint reports only E014, see below

npm ci
node tests/on_chain/smoke.mjs <owner>/<repo> <commit>   # the pages must be pushed at that commit
```

`genvm-lint` 0.11.1rc2 reports E014 ("needs @allow_storage decorator") on the `@gl.storage.allow` dataclass.
`@allow_storage` does not exist on the v0.4 runner, so this is a false positive. Validation passes.

## Network

GenLayer Studio, `studio.genlayer.com`, chain 61999, Studio v0.123 (Consensus v0.6, GenVM v0.4). Every deploy
and write carries the fee distribution and deposit quoted by `estimateTransactionFees`.

## Evidence

One run of `tests/on_chain/smoke.mjs` on Studio (chain 61999, Studio v0.123, GenVM v0.4) on 27 November 2026,
from 01:15 to 02:02 UTC. It used five funded throwaway accounts plus one never-funded registrant address, and
genlayer-js 2.0.0. Every transaction carried the fees quoted by `estimateTransactionFees`. The register was
deployed with the archive prefix
`https://raw.githubusercontent.com/hossein6191/squatter/112d0157b6dbfb1795f31b0732913f5d05610a5e/pages/`, so
every page was read from this repository at that commit.

**Register:** [`0x0Fe321E1ad7f24e416c26452DFa5Cb56e2b7316a`](https://explorer-studio.genlayer.com/address/0x0Fe321E1ad7f24e416c26452DFa5Cb56e2b7316a).
Its code, read back with `gen_getContractCode`, is byte for byte `contracts/squatter.py` (65,150 bytes, sha256
`05b550caa432609a99bd4b60ca1c03af171934fd7e8ddf61f1efcf348cabf27f`).

**49 checks passed, 0 failed.** There were 37 transactions in 37 steps, none sent twice. Every one is FINALIZED;
every refusal of a non-payable call is FINISHED_WITH_ERROR with its reason; everything else is
FINISHED_WITH_RETURN. The log is `tests/on_chain/smoke-run.log`. The record (every step, receipt, view and
balance, no keys) is `tests/on_chain/smoke-run.json`.

| | who | call | tx | votes (a/d/i) | result |
|---|---|---|---|---|---|
| A | HOLDER | deploy `squatter.py` | [0x15c18675…](https://explorer-studio.genlayer.com/tx/0x15c18675525c86c4458504fb90cc35b648647468e5d3a5c7c5d46aedf9f3d9fe) | 3/0/2 | deployed; code byte for byte the repository file |
| A | HOLDER | `file_complaint`, 0.001 GEN bond | [0xad765734…](https://explorer-studio.genlayer.com/tx/0xad765734e317d4c9a062678c80cc74b8c044f10e6975ca02840c907584e81a77) | 3/0/2 | refused, `ok: false`, every atto back |
| A | HOLDER | `file_complaint` under the mark "Corvane" | [0x66ba41f8…](https://explorer-studio.genlayer.com/tx/0x66ba41f82c00c02528c28fd1e8cf49d3534f1397d79861b671304c78d22533fe) | 4/0/1 | refused: the mark must appear in the name; bond back |
| A | HOLDER | D1 `lumarro-store.example`, 15 min | [0x2c39d5ee…](https://explorer-studio.genlayer.com/tx/0x2c39d5ee8e252e69d10ae74de5fa36590290fecbf28210a03b017889b0eec5e3) | 3/0/2 | filed, 0.2 GEN |
| A | HOLDER | D2 `lumarro-gone.example`, 15 min | [0x20a5e11c…](https://explorer-studio.genlayer.com/tx/0x20a5e11c2897940cdad3e8ef956433dbdd769c671319fb24df2b86502c0f8749) | 3/0/2 | filed, 0.2 GEN |
| A | HOLDER | D3 `lumarro-outlet.example`, 25 min | [0x2823943f…](https://explorer-studio.genlayer.com/tx/0x2823943f6145147538e8d4737fb0efda6755529986f3416f91d0d0288657b662) | 3/0/2 | filed, 0.2 GEN |
| A | HOLDER | D4 `honest-lumarro.example`, 25 min | [0x47b2f4fe…](https://explorer-studio.genlayer.com/tx/0x47b2f4fe4767c0885e249f71178ea7792229fc0ec4c2303eadff71c545401617) | 4/0/1 | filed, 0.2 GEN |
| A | HOLDER | D5 `lu-marro.example`, 25 min | [0x10c81526…](https://explorer-studio.genlayer.com/tx/0x10c81526d3520a6890df6ad8cc683c380b83c4e78b6b606cf1488277edd07282) | 3/0/2 | filed, 0.2 GEN |
| A | HOLDER | D6 `lumarro-lights.example`, 15 min | [0x2501b8b4…](https://explorer-studio.genlayer.com/tx/0x2501b8b4edd2ce53583af4762f14d503badf3ac6e10848aac1a3bee174450535) | 3/0/2 | filed, 0.2 GEN |
| B | HOLDER | `decide` D1 inside its window | [0x26ced478…](https://explorer-studio.genlayer.com/tx/0x26ced4780e9435377be22541e0f0398d6c8b6ab89c05430fdf76c77db05b24c5) | 3/0/2 | refused before any fetch: the registrant may still respond |
| B | HOLDER | `withdraw_complaint` D6 | [0xc670dd4d…](https://explorer-studio.genlayer.com/tx/0xc670dd4d9e2869b804a7fc4789a6935af10fa04fc7df4cbd01160687df21bd67) | 3/0/2 | **withdrawn**, 0.2 GEN to HOLDER's credit |
| B | STRANGER | `respond` D3 | [0xd557c9fe…](https://explorer-studio.genlayer.com/tx/0xd557c9fe5be593a5e2c740a9513fa605225358b841e64711859bda9f1f738b5d) | 4/0/1 | refused: only the named registrant; value back |
| B | OUTLET | `respond` D3 with half the bond | [0x128e961b…](https://explorer-studio.genlayer.com/tx/0x128e961ba9a3be9028bcd10494fbdc0a9ab0cd5b5dfef3cf62a57834a11c9a5d) | 4/0/1 | refused; value back |
| B | OUTLET | `respond` D3, 0.2 GEN | [0x0d7e5005…](https://explorer-studio.genlayer.com/tx/0x0d7e5005bab14f2c602f18ca5b36d5c6f3333b2e3838bb870da3d1062f80fc6a) | 3/0/2 | answered |
| B | CRITIC | `respond` D4, 0.2 GEN | [0x40a16665…](https://explorer-studio.genlayer.com/tx/0x40a16665ffcf7dff12bc1e3d47f000004daca5f92dd78571e064d4cd7e027f44) | 3/0/2 | answered |
| B | FAMILY | `respond` D5, 0.2 GEN | [0x4a2b4711…](https://explorer-studio.genlayer.com/tx/0x4a2b4711527c8537dd3e6405a305deb21fb28b036767a1674480140da1171c97) | 3/0/2 | answered |
| B | STRANGER | `decide` D3 | [0x845c4a99…](https://explorer-studio.genlayer.com/tx/0x845c4a99a6e8dcaf64fbda69d67d15bbae430798b7c2b81f6266e7a4cf3913f6) | 4/0/1 | refused: only the parties |
| C | HOLDER | `decide` D3, the customer-centre page | [0x951917bb…](https://explorer-studio.genlayer.com/tx/0x951917bb51299095464438e8dd01dd450b618ba628c95cb9dc0c3cda14ba44a6) | 3/2/0 | **bad_faith** `APAAAAA`, fp `4d8454dee4c7b157`; appeal window opens |
| C | CRITIC | `decide` D4, the review site | [0xf418fb10…](https://explorer-studio.genlayer.com/tx/0xf418fb1066732dc7391b940c87b2b16ecffb0806018c7dc338c3aad28f18e929) | 3/0/2 | **denied** `AAAAPAA`, fp `d9a65b43a33a02cc`, **reverse_hijack** |
| C | HOLDER | `decide` D5, the garden diary for sale | [0x451e7bca…](https://explorer-studio.genlayer.com/tx/0x451e7bca57c106362ea625103ff72511e6fce686a9fca148d3983a5c4333798a) | 3/2/0 | **unclear** `PAAAAAP`, fp `fca1978502b77d83`; both bonds back |
| C | HOLDER | `appeal` D3, which it won | [0x2266ba16…](https://explorer-studio.genlayer.com/tx/0x2266ba169b759f00fc4bdf3a114391269c0837793f8708b763dbd9e2c69b31be) | 4/0/1 | refused: only the respondent |
| C | OUTLET | `deposit` 0.4 GEN | [0xb6cbeb65…](https://explorer-studio.genlayer.com/tx/0xb6cbeb657c75b2a8e68354f3d0fb577548712e90e7e7508920c63003c47240bc) | 3/0/2 | credit 0.4 |
| C | OUTLET | `appeal` D3 | [0x199d0aac…](https://explorer-studio.genlayer.com/tx/0x199d0aac38b9450c097153a9a00955bf6348e73bec9e74cd32468438bcea65dc) | 3/0/2 | second reading `APAAAAA` agrees: **bad_faith final, transfer ordered**, 0.4 GEN to HOLDER |
| C | STRANGER | `file_complaint` against the outlet name again | [0x02b031f5…](https://explorer-studio.genlayer.com/tx/0x02b031f57fd5555e7b84dcc5ee2c98c833233a8c014f2cbccbdb069a80304f92) | 3/0/2 | refused: already ordered transferred in D3; value back |
| D | HOLDER | `decide` D1, no response | [0x65784e7b…](https://explorer-studio.genlayer.com/tx/0x65784e7bb37aa586be5f96e7684165bbedf3b03c0d5432501a393d08417db6b0) | 3/1/1 | **bad_faith** `PAAAAAA` (the name offered for sale) |
| D | HOLDER | `decide` D2, no page | [0x1de4232a…](https://explorer-studio.genlayer.com/tx/0x1de4232ad42d0054f6d525cb4e3688033c69d316e2d0d779458c6022d33ec6b5) | 4/0/1 | **unreadable** `-------`, why `status` (404); bond back |
| D | CRITIC | `finalize` D4 inside its appeal window | [0x6ba09de6…](https://explorer-studio.genlayer.com/tx/0x6ba09de6afe9183278b3d8087e2f53d65f49c511483281eef2bfab030cd54013) | 3/0/2 | refused: the window runs |
| D | CRITIC | `finalize` D4 | [0x0a37fb55…](https://explorer-studio.genlayer.com/tx/0x0a37fb558642fed19eecc07dcdc4a758fbe343d417ef651478044cdd28bf9bea) | 3/0/2 | **denied** final, 0.4 GEN to CRITIC, reverse hijack on record |
| D | HOLDER | `finalize` D1 | [0x0ba273c5…](https://explorer-studio.genlayer.com/tx/0x0ba273c5c78fa3565562a9fd6f6e00e3bd3d29463f0ff26001cccfa16f6c4b1f) | 3/0/2 | **bad_faith** final by default, **transfer ordered** |
| D | HOLDER | D7 `honest-lumarro.example` again | [0x800b5d4c…](https://explorer-studio.genlayer.com/tx/0x800b5d4c5579df444f5b5c67252ee4d438c1ac471b6c437e2f966597e591a34c) | 4/0/1 | filed |
| D | CRITIC | `respond` D7 | [0x46759831…](https://explorer-studio.genlayer.com/tx/0x46759831cc64869651fa312e806a7ac709d4a7b4c68c4adde6c65c0e436bab8b) | 3/0/2 | answered |
| D | HOLDER | `decide` D7 | [0xc044942f…](https://explorer-studio.genlayer.com/tx/0xc044942fe44f8d13b1c26e6ad2bd7d682d3944cfeceaf6c7ba094f9779ac120d) | 3/0/2 | **repeat** of D4 (same fp `d9a65b43a33a02cc`); both bonds back |
| E | HOLDER | `withdraw` | [0xb43aaaea…](https://explorer-studio.genlayer.com/tx/0xb43aaaea1865682a41e66a63c00442783bb8236dbbda7b3f927bc586b068b95a) | 4/0/1 | 1.8 GEN |
| E | CRITIC | `withdraw` | [0xfe7fd571…](https://explorer-studio.genlayer.com/tx/0xfe7fd57172e15e22c18907319cb4071e810ae2a4d7f018bb5dc0196a2ba8ce76) | 3/0/2 | 0.6 GEN |
| E | FAMILY | `withdraw` | [0xd11c6e36…](https://explorer-studio.genlayer.com/tx/0xd11c6e36aaf7b1060924f3a9b219ff08180e415506cdeab60970c0e76c72456e) | 3/0/2 | 0.2 GEN |
| E | OUTLET | `withdraw` | [0xa4463bc8…](https://explorer-studio.genlayer.com/tx/0xa4463bc87a1b11f3936f2cd53d73822df0f5231faee84f18b913d9849894b4cb) | 3/0/2 | refused: holds no credit |
| E | STRANGER | `withdraw` | [0xf45768fb…](https://explorer-studio.genlayer.com/tx/0xf45768fb27af9c61bcbd9d266c7190756919e563b2d52f867237f14063de0298) | 3/0/2 | refused: holds no credit |

Read back afterwards, `stats()` shows 7 complaints: 2 bad faith (both transfer ordered), 1 denied with reverse
hijacking, 1 unclear, 1 unreadable, 1 repeat, 1 withdrawn, 1 appeal (upheld), and 5 refused payments. Before
the withdrawals the contract held exactly the 2.6 GEN of credit it owed and no bond. Afterwards it held 0 and
owed 0. Every account moved by exactly the money table, less the fees its own transactions were charged:

| account | moved | fees |
|---|---|---|
| HOLDER | +0.4 GEN | 0.0018 |
| OUTLET | −0.6 GEN | 0.00044 |
| CRITIC | +0.2 GEN | 0.00052 |
| FAMILY | 0 | 0.00020 |
| STRANGER | 0 | 0.00041 |

The registrant of the store and the missing page never sent anything and holds nothing. Each fee was 0.00008
to 0.00016 GEN per transaction, within its 0.1 GEN deposit.

Three readings were carried by a majority, not unanimously: D3 and D5 at 3 agree to 2 disagree, and D1 at 3 to
1. The agreeing majority's value is what was stored; the dissenters only voted. Exact equality on all seven
letters is strict, and these votes show it working: the dissenting nodes read some factor differently, and
their reading was not stored.

## The site

`web/` is the site: one browser window, with every complaint printed as a WHOIS record and stamped
**TRANSFER ORDERED**, **COMPLAINT DENIED** or **REVERSE HIJACKING**. It reads the demo register below and signs with
the visitor's own wallet (EIP-6963, GenLayer Studio, chain 61999), with the fee quoted by `estimateTransactionFees`
on every write. A transaction counts as done when it is FINALIZED and its execution result is named.

- **Home**: the problem, the explainer and the register's live counts.
- **Try it**, path A: you are the mark holder. Pick an unused demo name, file with your own bond and words; the
  named registrant is the demo bot, which stays silent unless you ask it to respond, and appeals a bad-faith
  reading when you ask. You decide, watch the appeal window, and finalize.
- **Try it**, path B: you are the registrant. The demo holder files on an unused name, naming your address, with
  a 12-minute window; you respond with the bond, decide, and appeal if the reading goes against you.
- **A complaint**: the record, the seven factors in words with their P/A/U letters, the computed outcome and the
  published rule, both statements, who got what, the page fingerprint, and each role's buttons with countdowns on
  the chain clock. Every wait says what is happening, how long, whether you must act, whether you can leave, and
  where the money is.
- **A domain**, **my complaints** (filed by me, filed against me, and my credit), and **the standard**
  (`rules()` word for word).

"Transfer ordered" is an on-chain record. Nothing here moves a real domain name.

The demo bot runs on the site's server from one secret, `DEMO_KEY`, from which it derives four accounts: the
Lumarro mark holder and three registrants. It signs only fixed words on demo names, never anything a visitor
typed, is rate-limited, and tops itself up from Studio's faucet. `GET /api/demo/status` says whether it is
online and how many demo names are left.

```bash
cd web
npm ci
npm run test:site        # the pure helpers: outcome rule, waiting lines, roles, the bot's rulebook, fees
npm run typecheck && npm run lint
npm run build
DEMO_KEY=0x... npm start
```

On Vercel the Root Directory is `web` and the one environment variable is `DEMO_KEY`.

On 2 December 2026 both paths were run through the built site against the demo register, with two throwaway
visitor accounts and fees on every transaction; every transaction below is FINALIZED and FINISHED_WITH_RETURN:

| path | step | tx | votes (a/d/i) | result |
|---|---|---|---|---|
| A | visitor files on `lumarro-support.example`, 0.1 GEN | [0x1e37e452…](https://explorer-studio.genlayer.com/tx/0x1e37e452555917d0d24409f870b7d6d08f19869152b3d4ffa078f91f391523f6) | 4/0/1 | D1 filed, naming the demo registrant |
| A | demo registrant responds (site's bot) | [0x4797c3a6…](https://explorer-studio.genlayer.com/tx/0x4797c3a680ce024c6db1cb0a1ef1a5df046b69a9d29ca6a8e605ecd0f443b182) | 4/0/1 | answered, 0.1 GEN staked |
| A | visitor decides | [0x70de0669…](https://explorer-studio.genlayer.com/tx/0x70de0669b74f908541bf97711b7ba49b3848d2c63649efb94c844d15e03395ad) | 3/1/1 | **bad_faith** `APAAAAA` |
| A | demo registrant appeals (site's bot, after its deposit) | [0x7acea794…](https://explorer-studio.genlayer.com/tx/0x7acea7944a44ae4088fbeddcff49a03cadaf6cc37b171b8f3d29474bfb3c772b) | 3/0/2 | second reading `APAAAAA` agrees: final, **transfer ordered** |
| B | demo holder files against a visitor on `lumarro-truth.example` | [0xc9cacb58…](https://explorer-studio.genlayer.com/tx/0xc9cacb5851c66fc163b916a24b91ff523ede07e51b92bd30c869d8e7fd7dc5e7) | 3/0/2 | D2 filed, 12-minute window |
| B | the visitor responds, 0.1 GEN | [0x73538524…](https://explorer-studio.genlayer.com/tx/0x73538524a36ee89ac8450acca4b218a069d6e50d73a5c7bee664998feb03cb6f) | 3/0/2 | answered |

## Demo register

A name can be decided only once on a register: a transfer ordered closes it, and a page already decided comes back
as `repeat`. Every demo name on the evidence register is used up, so the site uses a second register.

**Demo register:** [`0x05D131fc3a618C01Ce0682468c210448599028DE`](https://explorer-studio.genlayer.com/address/0x05D131fc3a618C01Ce0682468c210448599028DE),
deployed in [0x4297e504…](https://explorer-studio.genlayer.com/tx/0x4297e5042f7451b373243c35f581c75ad4faec5bf965f7a1798459d7953f7546)
(FINALIZED, FINISHED_WITH_RETURN, with fees). It is the same code: read back with `gen_getContractCode`, it is
byte for byte `contracts/squatter.py` (65,150 bytes, sha256
`05b550caa432609a99bd4b60ca1c03af171934fd7e8ddf61f1efcf348cabf27f`, the same as the evidence register). Only the
archive prefix differs: it reads `pages/demo/` at a newer commit,
`https://raw.githubusercontent.com/hossein6191/squatter/6e96f02be6443fe74cc86ba14b9cf7d09f03c859/pages/demo/`,
so visitors have 24 unused names: eight bad-faith pages, eight legitimate ones and eight unclear ones.
`web/tools/deploy-demo-register.mjs` deployed it and checked the code.

## Licence

MIT. See `LICENSE`.
