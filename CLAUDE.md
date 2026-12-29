# Retirement Runway: notes for Claude

Tool #1 of **Financial Tools of Life**: a single-page retirement planner. It must work with
no AI behind it; every number is computed in the browser by the engine in `index.html`.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The whole app, written in the **claude.ai page format**: no `<!doctype>`, `<html>`, `<head>` or `<body>` tags (claude.ai adds them). Do not add them here. |
| `tools/build-pages.js` | Builds the collection: wraps each page in a full HTML document, writing `_site/` (GitHub Pages) and `_artifact/` (tool pages for the claude.ai collection link). Both are git-ignored. |
| `.github/workflows/pages.yml` | On every push to `main`: runs the rules check, builds, deploys to GitHub Pages. A failing check blocks deployment. |
| `guide/index.html`, `prism/guide/index.html` | The companion guides to Runway and to Prism: pages of short lessons on how to use each tool (see "The guides" below). No engine and no data of their own. |
| `tools/research/` | Prism's research from the filings: `edgar.js` fetches a company's filings from the regulator, `READING.md` tells the reader what to write, `brief.js` checks every quoted passage and packs the research file, `desk.js` shapes the queue that comes out of the claude.ai link's store and the briefs that go back into it (see "Research from the filings" under Prism). Needs network access to the regulator and a contact given at run time. |
| `tools/cheatsheet.js`, `tools/cheatsheet.css` | Builds Prism's two-page cheat sheet as a PDF (see "The cheat sheet" under Prism). Not part of the checks or the workflow. |
| `tools/guide-pdf.js`, `tools/guide-print.css` | Prints a guide as a PDF, from the guide's own lessons (see "A guide on paper" under "The guides"). Not part of the checks or the workflow. |
| `tests/check-rules.js` | Checks against hand-worked answers, a scan for typed-in rule figures, checks that the guide names only what is on the page, and checks that every line of the answers has its note (125 in all). Run `node tests/check-rules.js` after any change to the engine, the rules, or a name on the page. |
| `tests/check-prism.js` | Prism's engine checks on invented companies, and checks that Prism's guide names only what is on the page, and checks of the research tools (1,027 in all). Run `node tests/check-prism.js` after any change to Prism's engine or to a name on its page. |

Inside `index.html`:
- `<script id="engine">` holds all calculations: the `RULES` block (every tax and Social Security
  figure, with sources), `fedTax`, Social Security helpers (including the optional trust-fund cut, `opt.ssCut` / `cfg.ssCutOn`), `simulate`, Monte Carlo (`makePaths`,
  `mcJob`), and the what-if calculators (`WI.*`). The engine's text is also loaded into Web Workers,
  so it must stay self-contained, ES5-style plain functions, with no references to the page.
- The second `<script>` is the UI: inputs, rendering, charts (hand-drawn SVG), exports (report .md,
  CSV, PDF via jsPDF from cdnjs, pinned versions), file import, help popovers, maintainer checklist, and the
  small part that opens the page where the guide asks (`ftolShow('runway')`, see "The guides").

## Where it's published

1. **claude.ai artifact** (the owner's private link): https://claude.ai/artifact/GhUT9d6gZtRnZ3UWhXRHfm
   Republish with the Artifact tool, passing that `url` and `index.html` as the file. It declares
   the `downloads`, `db` and `user` capabilities; keep them on redeploys.
2. **GitHub Pages**: deployed automatically from `main` by the workflow.

Both should carry the same `index.html`. After changing the app: run the checks, commit and push,
and republish the artifact.

The page detects where it runs: inside claude.ai it saves files through `claude.use('downloads')`;
on its own website (`STANDALONE`) it uses ordinary browser downloads. Keep both paths working, and
never assume `window.claude` exists.

claude.ai lets a page save only certain kinds of file: among them `txt`, `json`, `md`, `csv`, `html`, `pdf`, `xlsx`
and `zip`. Others are refused, including `.tsv` and `.ics`. So every download uses an allowed type (Prism's case
notes are a CSV), or the page says what to do instead (Open This First's calendar reminder, which only the
standalone site can save). Check the list in the `downloads` capability's type definitions before adding a new kind.

## Accuracy rules (this is about people's money)

- Every tax or benefit figure lives in `RULES` with its source and year. Never hard-code one elsewhere.
  That includes explanatory text: help notes (`HELP`), guides and "How this works" must build their
  figures from `RULES` (e.g. `full(RULES.irmaa.mfj[0])`), so the yearly update refreshes them. The rules
  check scans the page for typed-in figures that match a `RULES` value and fails if it finds one; genuine
  non-rule figures (sample data, market benchmarks) go in its `ALLOW` list with a reason.
- Prefer official sources (IRS, SSA, state revenue departments, Tax Foundation tables). When a figure
  comes from secondary sources or memory, say so to the owner and mark it in `RULES` comments.
- Verify changes with numbers: hand-compute expected values, add a check to `tests/check-rules.js`,
  and run the whole suite. Confirm the federal reference figures in the tests still match after rule changes.
- State the model's simplifications openly in the "How this works" section.
- Results compare plans on lifetime tax and after-tax value to heirs; "today's dollars" deflate flows by
  `fi` and end-of-year balances by `fe` (one more year).

## Yearly update (November)

1. Mid-October: SSA COLA fact sheet → `RULES.fica.wageBase`, `RULES.earningsTest.limit`.
2. Early November: IRS inflation adjustments → `RULES.fed` brackets, standard deduction, 65+ add-on,
   0%/15% gains thresholds; IRS plan limits → `RULES.limits`. Update `RULES.meta`.
3. February: Tax Foundation state table → `RULES.states` (rates, brackets, deductions, Social Security
   rules, exclusions) and `RULES.statesReviewed`.
4. Spring/summer: Social Security Trustees Report → `RULES.ssTrust` (depletion years and payable %, used by the
   "Social Security cut" what-if presets and the optional plan setting).
5. Watch for law changes: senior deduction (ends after 2028), RMD ages, Social Security.
6. Update the 2027-based expected values in `tests/check-rules.js`, run it, push, republish.

The page's "Tax rules and sources (for maintainers)" section lists every figure, its source and
publication date, generated from `RULES`.

## Privacy

- Never commit personal plans, reports, PDFs, CSVs or screenshots (`.gitignore` blocks them).
- The built-in example is the fictional sample couple "Dan and Linda". Keep real users'
  names and numbers out of the code, tests, commits and this file.
- User inputs stay in the browser (localStorage) and in files the user downloads. Nothing leaves the browser by
  itself. What does leave is what the reader sends by his own tap, on the claude.ai link only: an encrypted online
  copy, Prism's queue for a Deeper dive (kept in his private part of the link's store), and the question behind
  Prism's "Ask Claude", which says who one company is and nothing about him.

## Writing and design

- Plain English for non-experts: short sentences, active voice, name things as people know them.
  Explain terms like RMD or IRMAA the first time.
- Colors are CSS tokens on `:root` with dark-mode overrides; chart palettes were checked for color-blind
  safety; layout must work at phone width without sideways scrolling.
- Every input and result can carry a `?` help note (`HELP` map): what it is, the assumption, typical values.
- **A note for every line of the answers (`nm`; the `c_`, `b_`, `v_` and `l_` notes).** On 2026-11-25 the owner asked
  for "a detailed moron's guide on similar lines" for Runway, the day after Prism got one. The same rule applies: **a
  line that needs a guide is not finished.** Runway's inputs already had their notes; the answers did not. So the
  nine rows of "Compare the three plans" (`c_`), the nine lines beside "Your tax building" (`b_`), the seven columns
  of the "Roth conversion plan" table (`v_`) and the sixteen of "Year by year" (`l_`) each have an underlined name
  that opens a note: what the line holds, how to read it, and which way is better. "Next $1 costs" was the line most
  in need of one.
  - The names are buttons with class `nm` (not `tip`: in this page `.tip` is the chart's hover box). `nm(key, name)`
    is a declared function so the drawing code above it can use it. The click that opens a `?` note opens these too.
  - A note that gives a figure builds it from `RULES`: the required-withdrawal ages, and the deductions (standard,
    the amounts at 65 and over, the senior deduction and its last year).
  - The downloads (report, CSV, PDF) keep plain labels: they read `compareLines()` and the rows, not the page.
  - A check holds that every name has its note, that none is left over, and the count of each group. **When a row,
    a line or a column is added to the answers, give it its note.**
  - The three other views (This year, Health, Legacy) explain their figures in place, with a line under each box and
    a paragraph under each table, so their names open no note. The guide goes through them box by box.
- **The owner's bar (said on 2026-11-20): a tool must make life easier, not become "a nobel prize initiative".**
  He found the 20-tab workbook his Claude-chat Prism produces too complex. So: the answer comes first on the page,
  in plain words; dials and extras sit collapsed below or behind one "More options" box; no codes or letter
  abbreviations on the first screen; add a feature only when he asks for it. When in doubt, leave it out.

## Views (lenses)

One engine, four views selected by the bar above the headline (`S.lens`): **Plan** (all the original
panels), **This year** (`drawYear`: paycheck, estimated tax, to-do list), **Health** (`drawHealth`:
marketplace subsidy and Medicare IRMAA from `RULES.aca` / `RULES.irmaa`), **Legacy** (`drawLegacy`).
Anything that changes the plan's numbers goes in the engine (health costs, QCDs); views only read rows.
New inputs should default to off and sit in collapsed or optional sections, to keep the page simple.

## The example and the reader's own numbers (`MINE`)

The owner asked on 2026-11-20 for a button to "reset" the page to the made-up people, so that he could follow the
guide with them. There was one, "Reset to example", but it sat inside the collapsed "Save or load a scenario" box,
where he did not find it, and it erased the reader's numbers. Now:

- **Show example** (`#exBtn`) is a small button under the title, beside the tax-figures line. It is offered whenever
  something other than the untouched example is on show. It shows Dan and Linda and **sets the reader's numbers aside
  instead of erasing them**: they go into `MINE`, which is saved inside the `retirement-runway-v2` entry
  (`mine: {s, ex, real, strat}`). So they survive a reload and the trips to the guide and back, and the home page's
  encrypted copy carries them.
- The banner then says "Your own numbers are kept" and offers **Bring back my numbers** (`#mineBtn`), which restores
  them exactly and drops whatever was tried on the example. If the example has been changed, the banner reads "Your
  earlier numbers are kept." Pressing Show example again gives a clean example and keeps the same set-aside numbers.
- While numbers are set aside, the home page's status line (`ftol-summary-runway`) is left as it was, so the home
  page goes on describing the reader's own plan.
- **Erase my numbers** is the old "Reset to example", in the same collapsed box, and still asks twice. It removes
  the numbers on show and any set aside. Keep the two names apart: one keeps, the other erases.
- The button is under the title and not with the download buttons, because a sixth button there made the header
  wrap on a laptop screen.
- The other tools already had a visible way: Prism's "Show example" beside "Load a screener file" (the reader's
  file comes back on a reload), and Open This First's "See an example".

## The guides (`guide/index.html` for Runway, `prism/guide/index.html` for Prism)

The owner asked for Runway's on 2026-11-20: Runway "has become quite sophisticated", so could it have a companion
tutorial. He then asked for a similar one for Prism, and said Open This First's should wait until that tool is mature
("still in a very formative stage"). A guide is a separate page, so that its tool gains nothing new to look at.

- **What a guide is.** A list of lessons, each closed until tapped. "Start here" has three numbered lessons. Then one
  lesson per question the tool answers, then keeping and saving, then the terms explained. The first screen is the
  list and nothing else. Keep it that way.
  - Runway: look around with the sample couple, put in your own numbers, read your answer; which account pays the
    bills, Roth conversions, this year, Social Security, health, legacy, the what-if calculators, where the numbers
    come from; then "The answers, line by line" (the comparison row by row, the tax building line by line, the
    conversion table and the year-by-year table column by column), which the owner asked for on 2026-11-25; saving
    and the yearly check-up. The lessons on this year, health and legacy go through their boxes one by one. Its
    first lesson tells a reader who already has numbers to press Show example, which keeps them (see the section
    above).
  - Prism: look around with the made-up companies, load your own file, read a row (which since 2026-12-29 ends
    with how a company's page follows the list); the A-list, on sale (with
    holding up or slipping), the entry ceiling, what a price is counting on (added 2026-11-28), the put desk,
    which businesses could raise their prices (the list of boring businesses, added 2026-12-29),
    selling puts for the premium (the premium desk, added 2026-12-01; its tile on trading and the price range,
    2026-12-02), the five questions, the nine named lists, moonshots (rewritten 2026-12-05: five ways in, the
    box "Is it a moonshot?" and what a double would take; and again on 2026-12-29: six ways in, the smaller
    companies, "Why it is here", "If things go worse", and the tag "New"),
    whether the management is any good, what a company does and who needs it (the button "Ask Claude", added
    2026-12-29), what its filings say, how to dig further with an AI chat (added
    2026-11-28; since 2026-12-29 it explains the brief's two questions), why a company isn't listed; then "A company's page,
    line by line" (what each of the six tests asks, the lines of "Is the price low?" and "Is the business
    slipping?", the lines of "What is the price counting on?", the figures behind the five questions), which the
    owner asked for on 2026-11-24 as "a more detailed guide"; verdicts (and how to note a put), the signs that a business is winning, what changed, the scorecard;
    options and settings, saving, a routine for each new file.
- **It shows where things are and leaves the figures to the page.** No tax or benefit figure goes in Runway's guide,
  and no pass mark or price in Prism's (each check scans its guide), so nothing in a guide needs the yearly update
  or changes with a setting. For a figure, the guide sends the reader to the page's own "?" notes. The detailed
  lessons keep to this: they say what a line asks and why, in words ("every hundred dollars"), and send the reader
  to the line's own note for the company's figures and the pass mark.
- **Names must match the page word for word.** Every button, heading, tag, menu choice or field a guide names is set
  as `<b class="k">` (`class="k s"` for a short name, which then never breaks across lines; long ones wrap). The
  checks read those names and fail if one is not on the tool's page. They also fail if a view or what-if calculator
  (Runway), or a named list, verdict or one of the five questions (Prism), changes without the guide following. So
  **when you rename, add or remove a button, heading, view, calculator, list or tag in a tool, change its guide in
  the same commit.**
- **Prism's guide keeps Prism's lines.** It says that Prism lists companies to research and does not tell you what
  to buy, that most moonshots disappoint, that nothing has been tested against later returns and that it is not
  investment advice; it never calls a list proven. The check holds it to each of these. It explains the entry
  ceiling the way the page does: "the most to pay", "spare cash", no multiples.
- **"Show me" links.** Each carries `data-go` with what to show. Runway: `{"lens", "wi", "el"}`, a view, a what-if
  calculator and the id of a part of the page. Prism: `{"list", "sort", "open", "el", "box"}`: a list of the Show
  menu (`""` is the five-question list, `"near"` the near misses), an order, `"open":"first"` to open the first
  company, and a part of the page (`"detail"` and `"vform"` are the opened company's detail and its verdict form;
  `"chat"`, `"price"`, `"prem"`, `"put"`, `"signs"`, `"run"`, `"owners"` and `"stand"` are its boxes "Take it to a
  chat", "What is the price counting on?", "Is it one for the premium desk?", "A put on it: the sums", "Is the
  business winning?", "How well is it run?", "How does it treat its owners?" and, when research is loaded, "Where
  does it stand?"; `"trade"` is "Trading and price range" (a tile on the premium desk, a fold on every other
  list), `"moon"` the box "Is it a moonshot?", `"abox"` the box "Is it an A-class business?", `"boring"` the box
  "Can it raise its prices?" and `"five"` the box "The five questions"; a link to a box opens it, as a tap would;
  `"box":"self"` outlines the part itself and not the panel around it). Any may be left out. On a tap the guide
  writes this as a note in `localStorage` key `ftol-show`, with the tool's name. The tool reads its own note once
  as it loads (`ftolShow`, while it is under a minute old), sets its view, and calls `ftolSpot`, which opens any
  closed section around the part, brings it into view, keeps it there while the page is still settling (until the
  reader touches the page), outlines it for a few seconds and shows "← Back to the guide" (`#guideBack`) for that
  visit. Both functions are in the shared snippet. The note is used instead of the address because on claude.ai the
  address belongs to the collection and only a plain `#name` passes through it. A lesson's link sets the list or
  view (as tapping it would) but never an order or a setting: the reader chooses those.
- **Coming back.** A guide remembers the lesson opened last (`ftol-guide-runway`, `ftol-guide-prism`: `{at, t}`)
  and reopens it for a reader who returns within half an hour.
- **Links.** The build sets `window.FTOL_GUIDE` on a tool that has a guide, and the shared snippet then shows
  "Guide: how to use this page" beside the link home. Runway's sample banner also mentions the guide. Prism's file
  card does not: an extra line there pushed the first company off the first phone screen. The build sets
  `window.FTOL_TOOL` on a guide. A page opened on its own has neither: a tool shows no guide link (so the
  single-tool links have no guide), and a guide hides its "Show me" links.
- **Shared between the guides.** Their layout and script are single-sourced: `tools/guide-snippet.css` and
  `tools/guide-snippet.js`, copied between the `GUIDECSS` and `GUIDEJS` markers by `node tools/sync-vault.js`. A
  guide's own file holds its colors (its tool's), its `data-tool` name and its lessons. A guide also carries the
  `VAULT` snippet, only for the link back to the home page and the note that lets a refresh return to the page
  that was open. It has nothing to save.
- Write a guide the way the rest is written: as you would say it to a friend, one step per line, naming exactly
  what to tap.
- **A guide on paper (`tools/guide-pdf.js`, `tools/guide-print.css`).** The owner asked for Prism's guide "as PDF" on
  2026-11-24, after its line-by-line part was added. `node tools/guide-pdf.js prism <out.pdf>` (or `runway`) prints
  the guide itself: every lesson, opened, in the guide's order and words, numbered from 1, with a first page that
  lists the lessons and their page numbers. Nothing is written in the tool that the guide does not say, so a printed
  copy cannot say something else. Left out: the "Show me" links and the notes about them, which need the page.
  - It needs Playwright. The page numbers on the first page need `pdftotext`: the guide is printed once, each
    lesson's label ("Lesson 12") is looked up in the result, and it is printed again with the numbers filled in.
  - Prism's came to 20 US Letter pages (sent 2026-11-24), and to more once it had the two lessons on the price box
    (sent again 2026-11-28), the lessons on the chat and on the premium desk (2026-12-01) and the steps on the
    tile "Trading and price range" (2026-12-02: 28 lessons, 28 pages; again on 2026-12-03 with the mark for the
    day; on 2026-12-05 with the moonshot lesson rewritten: 29 pages; on 2026-12-29 after a company's page was
    laid out again: 28 lessons, 31 pages; later that day with the lesson on "Ask Claude": 29 lessons, 32
    pages; and once more that day with the lesson on boring businesses: 30 lessons, 33 pages). Runway's came to 17 once it had its
    line-by-line part (sent 2026-11-25).
  - Offered and not built: a two-page cheat sheet for Runway, like Prism's.
  - The PDF is never committed. **He keeps the copy he was sent: after a change to the guide that matters to a
    reader, print it again and send him the new one.** A lesson written with paper in mind reads better on screen
    too: a run of five measures in one paragraph was hard to read in print, and became one measure to a line.

## Tool 2: Prism (`prism/index.html`)

A stock screener that runs on a file the user brings: one whole-market screener download (CSV or Excel, one row
per stock). It grades each business on its own merits (the A-list), says which A-list companies are on sale, and
keeps a put desk, a moonshot list and a scorecard. Its original part asks every company five separate questions
(cheap and out of favor), builds nine named shortlists, and works out what growth today's price implies. Same page
format as the other tools; no live data, and every list and every figure is worked out with no AI. One button, on
the claude.ai link only, asks an AI a question when the reader taps it: see "Ask Claude" below.

- **Never commit screener data or results from the owner's data.** The download is licensed to the owner. The
  built-in example is generated in the page (`exampleData`): invented companies whose symbols end in `.X`.
  `tests/check-prism.js` (1,027 checks) also uses invented companies. `.gitignore` blocks `*.csv`, `*.xlsx`, `*.tsv`.
- **It lists companies to research. It never recommends.** Keep that wording, and keep "not advice" in view.
- `<script id="engine">` is pure (no page references; the test asserts it). Main pieces: `FIELDS` (columns and
  header spellings), `mapTable`, `run` (lanes, share classes, sector percentiles, the five questions, blocks, data
  warnings, shortlists), `impliedGrowth` / `annuity` (reverse valuation and the entry ceiling), `memberships`.
- **Five separate answers, no combined score.** Q quality, V price, P progress and T timing are sector percentiles;
  S strength is an absolute test. The default order is by the weakest of Q, V, P, T. Do not add a weighted score.
- **Page layout: the list first.** After the file card comes the list itself: a title with the count, one plain
  sentence, and a "Show" menu. The page opens on "A-list on sale" (the owner asked for this on 2026-11-20); a file
  without the A-list columns falls back to the five-question list. The menu groups are: businesses worth owning
  (A-list on sale, put desk, the whole A-list, and since 2026-12-29 "Boring, with margins that hold"), cheap and
  out of favor (yes to all five, near misses), long shots
  (moonshots, the premium desk), the six ways onto the moonshot list, and the nine named lists. Rows say what was found in words, differently for each view (`found`);
  the Q/V/S/P/T letters and ranks appear only in a row's detail. "Order" sits beside "Show" (the owner asked how
  to sort by the entry ceiling on 2026-11-20; it had been hidden), and the two share one row even on a phone.
  Company size, find, the question toggles and the tally sit in the collapsed "More options", whose summary line
  says when a setting is not the default.
  Keep the first company on the first screen at phone width.
- **Help notes (`HELP`, `hb`, `tag`).** The owner expects contextual help everywhere (asked 2026-11-20). A "?"
  button sits beside the list title ("how to read a row", written for the list on show), the Show menu, each column
  heading, the options and "Your verdicts"; and every tag in a row (Holding up, Falling, Earnings in N days, the
  cautions) is a button that opens its own note, with that company's particulars. Notes open on a tap, because a
  hover note is no use on a phone; any other tap or Escape closes them. They build their figures from `C`, so they
  stay true when a setting changes. When you add a tag, a column or an option, add its note: the browser test
  checks that every `data-h` on the page has one.
  Write a note the way you would say it to a friend. The owner read the first entry-ceiling note and asked for it
  to be explained simply (2026-11-20). So: "the most to pay", "spare cash" (not free cash flow), the company's
  own figures, what it means at today's price, and no multiples or terms such as hurdle, yield or fair value. A
  bare dash or a bare percentage is not an answer either: say the reason ("None: cyclical") or the plain
  comparison ("3.1× ceiling"). The ceiling figure in each row opens such a note (`t_ceil`).
- **A note for every line of a company's detail (`tipFor`, `TERM`; the `a_`, `p_`, `s_` and `m_` notes, `rank`).** On
  2026-11-24 the owner quoted a line from a company's A-list box, "More cash than debt: at most 3, covered 5", asked
  what it meant, and said "we should write a more detailed guide". The line was at fault: the two pass marks for a
  company in debt were printed beside one that had none, and nothing said what they were. **A line that needs a
  guide is not finished.** So:
  - Each line of the A-list box (the six tests, a bank's six, the three signs of a low price, the four signs of
    slipping) starts with an underlined name that opens a note written for that company: what the line asks, the
    company's own figures, the pass mark, whether it passes, and why it matters. The box says "Tap a name for what
    it means."
  - Each measure in the five-question boxes and in "How well is it run?" does the same, and so does "sector rank".
    `TERM` is the one list of what each measure is, in three parts (name, what it is, how to read it); the note
    adds the company's figure and its rank. A check holds that every test, sign and measure has its note.
  - What stands beside a line is in words: "needs 10 years", "needs 3 times or less, covered 5 times", "passes
    outright" for a company with more cash than debt. EBITDA is used in the line and spelled out in the note
    ("what the business earns in a year before interest, tax and the wearing out of its equipment").
  - A sign says "sign" or "no sign", and "fine" or "weak", where it used to show a tick: a tick meant "present" in
    one list and "absent" in the next. The six tests keep their ticks: there a tick can only mean a pass.
  - Where the file has no figure the line says "no figure in the file". Interest cover near its pass mark is shown
    to one decimal: 4.5 was shown as "5 times" beside a pass mark of 5, with a cross.
  - On a phone the pass mark goes under its line (`.kv.w`), so that the line keeps the width.
  - The guide gained a part to match (see "The guides"), and its "Words explained" gained the terms these lines use.
  When a line is added to a company's detail, give it its note, and a term its place in `TERM`.
- **A company's page follows the list (`LEAD`, `LEADS`, `BOXES`, `detailHTML`, `cautionLine`, `KEEP`).** On
  2026-12-29 he asked to "revisit Prism, clean it up". A company's page had grown box by box, each asked for and
  each right, to about eight phone screens: every box Prism has, most of them open, in the same order whatever
  list he had come from. On a moonshot list the moonshot box came after two screens about the price range. Now:
  - **The box that answers the list's question comes first and is open** (`LEAD` gives the question for a view,
    `LEADS` the boxes that lead). A moonshot list: "Is it a moonshot?". The A-list, the on-sale list and the put
    desk: "Is it an A-class business?". The premium desk: "Trading and price range" as a tile, then "Is it one
    for the premium desk?" and "A put on it: the sums". The list of boring businesses: "Can it raise its
    prices?". Every other list: "The five questions".
  - **Every other box is one line**, a fold with its gist in the heading: how many tests it passes, what the
    price needs, how its signs stand. The A-list box and the five questions became folds for this (`aBox`,
    `fiveBox`; the five questions gained a "?" note, `five`), and the dividend line stays inside the A-list box.
    The boxes that open by their own rule still do: the price box and the signs for a company he follows, the
    premium box when he has typed a range, the put box when he has typed a put.
  - **One order everywhere** after the lead (`BOXES`): trading, moonshot, A-class, can it raise its prices, price,
    premium desk, put, signs, how it is run, its owners, where it stands, the five questions. A box is always found in the same
    place. Above them, as before: the company's line, the Deeper dive line and "Take it to a chat". Below
    them: "Your verdict".
  - **Cautions are a line of tags under the company's name** ("Check first:", `cautionLine`), where they are
    seen before anything is read. Each opens its note (`f_<caution>`). The tile "Check before trusting the
    numbers", which sat far down the page, is gone.
  - **What the reader opens or closes stays that way, and nothing else does** (`KEEP`, `keepOpen`, `data-dflt`).
    A browser fires `toggle` for a box that is drawn open, so the first version remembered every lead box as a
    choice, and a company seen on two lists opened with both lists' boxes. A box drawn open by default now says
    so (`data-dflt="1"`), and a `toggle` that only repeats the default is forgotten. A box redrawn in place
    (`moonPatch`) is drawn as it was drawn. A check holds both. `KEEP` lives for the visit and is not saved.
  - What it did to the length, on a phone, for the first company of a list in the example: a moonshot about
    2,900 px where it was about 6,800; on sale about 2,600; the five questions about 3,200; the premium desk
    about 4,000 (its tile is always open).
  - The row of a list did not change, and the first company still starts at the same place on a phone.
  - The guide's lesson "Read a row" ends with these rules, and the cheat sheet's page 2 lists the boxes in this
    order. **When a box is added, give it a place in `BOXES`, a gist for its heading, and, if a list is about
    it, a place in `LEADS`.**
- **The A-list (`gradeOf`, `judge`).** Six tests of the business, price ignored, all absolute rather than ranked
  within a sector: return on capital (five-year and latest), years of profit in a row, sales growth (five and ten
  years), cash from operations against profit, share-count growth, and debt (net cash, or net debt over EBITDA
  with interest cover). Six yeses is grade A, five is grade B, and a test the file can't answer is not a pass. The
  reader's own choice wins: `S.mine` holds `{symbol: 'in' | 'out'}` and reaches the engine as `opt.pins`; any
  company can be pinned, even one that is set aside. `S.tierB` (off by default) lets grade B onto the list. The
  A-list views and moonshots ignore the five-question "not now" blocks; they have their own tests.
- **On sale (`saleOf`).** Two of three signs: P/E at most `sale_pe` of the company's own average (the lower of
  the five- and ten-year averages, capped at `sale_pecap` because thin years inflate an average); the price
  implying growth at least `sale_gap` under its sales record; `sale_dd` under the 52-week high.
- **Holding up or slipping (`slipOf`, `slipState`).** A low price doesn't say whether the business has begun to
  weaken. Four signs: latest-quarter sales growth far below the company's own pace (the lower of its five- and
  ten-year growth), return on capital well under its five-year average, next year's forecast far below that pace,
  and falling operating profit. Two or more is "slipping", none (with at least three judged) is "holding up". The
  on-sale list puts companies that are holding up first. On the owner's file this split the 27 on sale into 11
  holding up, 10 with one weak spot and 6 slipping, and the cheapest-looking name showed all four signs.
- **One worry, many names (`crowd`).** When one sector holds `crowd_share` of the on-sale list, the put desk or
  the moonshots, a line under the opening sentence says so and names the biggest industries: several companies
  marked down by the same worry are one bet. On a moonshot list the line is kept to a few words, for the phone.
- **What changed (`changes`, `drawDigest`).** A collapsed line above the list. After a second file it says who
  joined and left the main lists and why (`whyGone`), and it flags the companies the reader follows (a Watch, Act
  or Own verdict): review due, earnings within `alert_earn` days, a sharp weekly fall, leaving the A-list, starting
  to slip, crossing the entry ceiling. `memberships` keeps `slip` and `under` only so the next file can compare.
  It is hidden when there is nothing to say.
- **Put desk.** A-list companies that are on sale or fell `put_drop` in a week, with listed options. Rows show the
  weekly fall, the average daily range, the entry ceiling with the price, and days to the next earnings (marked
  inside `put_earn` days). The file has no option prices, and Prism never suggests a strike.
- **Rising or falling (`r.trend`).** Falling is below the 50-day average and down over a month; rising is above it.
- **Moonshots (`moonRead`, `doubleRead`; `MW`, `moonBox`, `doubleHTML`; the `k_`, `w_` and `y_` notes).** A share
  that could multiply. Until 2026-12-05 this was one strict test (fast growth, a wide gross margin, cash for three
  years). That day the owner brought an 18-page handbook, made in a chat with another AI, and said: "Dissect it,
  Digest it, Improve it. And incorporate into prism." The handbook is a research plan for a small pot of money he
  is prepared to lose, kept apart from everything else and never topped up: seven screens named A to G, two
  checklists that need a reader, the sums of a double, the arithmetic of stakes, a call option's payoff, a paper
  portfolio, and a plan to test it all. **Its amounts, its accounts and the companies it names are his own. They
  are not written here, and must not be written anywhere in the repository.**
  - **What it got right**, and Prism keeps: the pot is fenced off and never refilled; nothing is called proven;
    a count of flags is not merit; the questions to settle before a company earns a place; "a position doubling
    is not an account doubling".
  - **What was wrong with it, each point found on his file** (counts only):
    1. Seven screens gave about 230 leads, three quarters of them by one screen alone, and two pairs of screens
       said nearly the same thing. With no way to choose among them, its "top fifteen" was ordered by the date of
       the next results.
    2. "Results due within 90 days" was a test in two screens. It passes or fails by the day of the download:
       two weeks after a results season it cut one screen from 90 companies to 13. A date is not a reason.
    3. "Operating profit up a quarter in the latest quarter" was passed by four companies in ten.
    4. Each screen had its own rule for cash and for new shares.
    5. Its standard hurdle for a double used the same growth and the same new shares for every company, so it
       said nothing about any one of them.
    6. Growth figures in the thousands of percent (next to no sales a year before) came through.
    7. The goal of fifteen doublings. Its own trial runs say what stakes do, and the arithmetic agrees: under the
       payoffs it assumes, which are kind, the stake that grows a pot fastest is about a ninth of it, and that
       doubles the typical pot about once in thirteen years. Larger stakes shrink the typical pot. He was told so
       plainly, with the figures.
  - **What Prism does now.** Four tests every company must pass, because a share cannot multiply if the company
    does not last: a market value from `ms_min` to `moon_max`, with no data warning; enough trading; more cash
    than debt or spare cash coming in, and `ms_runway` years of cash if it spends more than it takes in; a share
    count growing no faster than `ms_dil`. And sales of `ms_rev`, since growth on less is noise. Then **six ways
    in** (five until 2026-12-29, see "The playbook" below), each a different reason a share might multiply and
    each a list of its own under Show ("Moonshots, one way in at a time"), with "Moonshots" the six together:
    - **Growing fast** (`grow`; the handbook's A): sales up `ms_grow_q` in the latest quarter and `ms_grow_n`
      expected next year, on a gross margin of `ms_gm`.
    - **Turning the corner** (`turn`; its C and D): that gross margin, an operating margin between `ms_thin_lo`
      and `ms_thin_hi`, and one sign: operating profit up `ms_profit` in the quarter *and* over the year; gross
      profit growing `ms_gap` faster than sales; or a first profitable year. (The file gives no growth figure
      when the year before was a loss, so the screens missed the very companies that had just turned.)
    - **Fallen by half, still growing** (`fall`; its B and F): `ms_fall` under the high, with sales up
      `ms_fall_g`, or spare cash coming in and `ms_fall_n` expected.
    - **Running** (`run`; its E): up `ms_run_1` in a month and `ms_run_3` in three, with sales up `ms_grow_q`.
    - **Funded long shots** (`bet`; its G): losing money and spending more than they take in, with more cash than
      debt, `ms_runway` years of cash, a share count growing no faster than `ms_dil_bet`, and a big move. They
      need no sales. The loss is asked for: without it, profitable companies whose spare cash dipped for a year
      came in.
    - **Growing quietly** (`quiet`; added 2026-12-29, the playbook's fourth search): nine marks, all needed
      (`Q_MARKS`, with the result of each in `r.ms.q`). Worth at most `ms_q_max`; sales up `ms_q_grow` and profit
      per share up `ms_q_eps` over the year; an operating margin no more than `ms_q_slip` narrower than a year
      before (worked back from the growth in sales and in operating profit, as the signs do: `omAgo`); spare cash
      coming in; a return on capital of `ms_q_roic`; more cash than debt, or debt after cash of at most `ms_q_lev`
      times EBITDA; a share count growing no faster than `ms_q_dil`; and at most `ms_q_an` analysts following
      it. The note of a company that misses says which marks it misses and which the file cannot answer.
    A growth figure above `ms_grow_cap` counts in no way. The month's and the three months' moves are the returns
    the premium desk already reads, not the "Change" columns of the trading tile, which `tradeRead` alone reads.
  - On his file (counts only): 251 moonshots among about 2,600 scored companies, 87, 87, 65, 5 and 48 by way, nine in
    ten of them by one way only. All twelve of the old list are among them. About a tenth of the handbook's leads
    are under the smallest size Prism scores (`size_min`, his to change under Settings).
  - **The box "Is it a moonshot?"** in a company's detail (`moonBox`): open while a moonshot list is on show, one
    line with its gist on any other (see "A company's page follows the list"). It was rewritten on 2026-12-29,
    because the first one listed every test and every way for every company, and a reader had to hunt for the
    two or three lines that were about this one. Now, in this order:
    - **"Why it is here"**: only the ways this company comes in by, each with its own figures and two lines to
      act on, "First check" and "Wrong if" (`MW`). A company on none of the ways gets "Six ways in" instead: all
      six, each with the mark it misses.
    - A line when the company is **new on the list** (see "The playbook").
    - **"Can it last?"** in one line. Under it, for a company that spends more than it takes in, **"If things go
      worse"** (`stressRead`, the note `k_worse`): how many years its cash lasts at today's spending, at one and
      a half times that and at twice; and what raising `ms_runway` years of spending would add to the share
      count, at today's price and at a quarter under it.
    - **"What would a double take?"** in one line: what the whole company would have to be worth, and how fast
      its sales would have to grow.
    - Three folds, closed until tapped (`inFold`, keys `mst:`, `msd:`, `msw:`): "The four tests and the sales,
      with its figures" (it opens by itself when a test is not passed); "The sums: a double, a triple, fivefold
      and tenfold"; and "The other ways in, and why it is not on them".
    **The sums** are a table for a share that doubles, triples, goes up fivefold and tenfold,
    over 1, 2, 3, 5 or 10 years (`S.ui.dbl`; three to begin with; `moonPatch` redraws only the box, and draws it
    as it was drawn, so that a box open because of its list is not taken for one the reader opened). Three
    columns: the sales growth that would do it alone; what each dollar of sales must fetch if sales grow at the
    company's own pace (the lower of the past year's growth and next year's forecast, never over `ms_pace_cap`);
    and the share of sales it must keep as profit for the new price to be `ms_pe` times profit. New shares count
    at the past year's rate. Under the table, three more sums: "In profit" (what the company would have to earn
    in a year at `ms_pe` times profit, beside what it earned or lost), "With more shares" (the same double for
    a company that ends up with half as many shares again: `doubleRead`'s `more`, left out when the count is
    already growing that fast) and "And the other way" (where the share would stand if the market paid half as
    much for its sales). On his file of 2026-12-05 the company's own pace covered a double in three years for
    27 of the 251.
  - **How the year went** (`RES.year`): the opening sentence of every moonshot list counts the shares in the
    file that doubled over the past year and those that lost half (on his file, one for every seven), and the
    box says it again. A file holds only companies still listed, and the note says so.
  - **The brief for a chat** gives a long shot a section of its own ("AS A LONG SHOT": its ways in, how its cash
    stands if spending doubles, whether it is new on the list, and what a double needs in worth and in profit).
    Since 2026-12-29 every company is asked the same nine questions (see "Take it to a chat"), and for a long
    shot five of them go further: dated evidence, with orders apart from sales, grants apart from sales and
    bought growth apart from its own; what a double and a fivefold need, in three cases and once more with half
    as many shares again; whether it can last (asked only where it does not earn its own cash: `burns`); and
    whether it is still the same business. These are the handbook's six things to settle and its two
    checklists. A file cannot answer them.
  - **The scorecard** carries each way as a list, and counts for every list how many companies have **doubled**
    since they joined and how many have **lost half**. That is the handbook's test, kept simple.
  - Rules: a note for every line; no score (coming in three ways is not better than coming in one, and the guide
    says so); no odds, no target, no advice; the sums say what would have to be true; "Most companies like these
    disappoint" on every list and in the guide; the reading feeds no other list (a check asserts it). Cyclical
    companies are no longer left out: they carry their tag. `RULES_V` went to 3, and the moonshot lists are now
    compared between two files only when both were read under the same rules. Since 2026-12-29 the moonshot
    lists have a version of their own, `MOON_V` (now 2), stored with each file's lists as `mv`: a change to a
    moonshot rule then stops only the moonshot lists from being compared, and the A-list's "What changed" goes
    on. **Raise `MOON_V` whenever a rule change moves companies on or off a moonshot list by itself.** The
    opening sentences are short for a reason: the first company must stay on a phone's first screen.
  - The example: every third made-up young company is made to run, so that each way has something to show. The
    quiet growers are not made: seven arise by themselves from the eleventh stream (see the example, below).
  - **Left out, and he was told why**: the letters; a ranking into a top fifteen (Prism never adds its answers
    up, and his Watch verdicts are his queue); the archive of daily files and its database; the 18-tab workbook;
    the paper portfolio and the rule for taking money out; the account and tax matters; the old cases of winners
    and losers; matched controls.
  - Offered and not built: the sums of a bought call (what it costs, where it breaks even, what the share must
    reach for the call to double); a case of his own, typed in (sales, margin and multiple, as the handbook does
    for two companies); a stake calculator. (A smaller size for the moonshot lists alone was offered here and
    is built: `ms_min`, below.)
  - **The playbook (2026-12-29).** He brought a 22-page playbook that replaces the handbook, and asked: "Any
    chance we can revisit Prism, clean it up, and refine/improve/add moonshot features? A typical question I
    would ask of a stock is: Do a deep dive on it, Why does the company they need to exist? And why is it
    compelling for us?" Three things came of it: a company's page that follows the list (its own bullet, below),
    the brief built around his two questions (see "Take it to a chat"), and the changes here. **As with the
    handbook, its amounts, its accounts, the data provider it names, its private names for its searches and
    every company it names are his own and are written nowhere in the repository.**
    - *What the playbook is.* It turns from "which screens" to "which businesses": the first question of any
      candidate is what its customers would lose if it disappeared tomorrow. It has four kinds of search, each
      with what would disprove the case; a test of whether customers could do without the company, with four
      possible answers; the sums of a double, repeated with more shares; cash at one and a half and at twice
      the spending; and the question "why did we find it today?".
    - *A sixth way, "Growing quietly".* Its fourth search, a steady, profitable, little-followed company, had
      no way in: the five ways all ask for excitement (fast growth, a turn, a fall, a run, a funded bet).
    - *A floor of their own (`ms_min`, $100 million to begin with; "Moonshots: smallest company" under
      Settings).* The playbook starts at a smaller company than Prism scores. So a company set aside only for
      its size (`r.aside === 'micro'`) can be on a moonshot list: `moonRead`'s `fits`, and `baseRows` on a
      moonshot view. It has no sector ranks, no entry ceiling and is not asked the five questions; its page
      says so in a "Set aside" tile after the boxes (before them, the moonshot box would not be the first
      thing seen), and its row gives the reason where the ceiling would be. Its cautions are worked out all
      the same (`cautionsOf`, taken out of `run` for this). No other list reaches below `size_min`.
    - *If things go worse*, *In profit* and *With more shares*: see the box, above.
    - *New on the list: has it reported since?* (`joinedSince`, `joinedWords`, `joinedNote`; the note
      `w_new`). The playbook's "why did we find it today?". A file holds the day of the latest results, so for
      a company that joined a moonshot list since the last file Prism can say whether results came out in
      between. If none did, the company came in because a price, a day's trading or a forecast crossed a mark,
      and the file holds nothing new about the business. Said in three places: the tag "New" in a row of a
      moonshot list, a line in the box, and one sentence under "What changed" ("2 of them have reported
      results since; the rest came in on price, trading or a forecast"). Only between two files read under the
      same `MOON_V`, and never on the example.
    - *The analyst count.* "Followed by few" needs the `analysts` column, which Prism already read. `judge`
      tells `moonRead` whether the file counts analysts at all (`file.analysts`). Where it does, a company
      with a blank count is read as followed by nobody, which is what a blank there nearly always means; **this
      is the one place where a blank is read as an answer, so the company's note says it** ("Your file gives no
      analyst count ... If the company is well known, look that up"). Where the file has no such column the
      way cannot be answered, its list is not offered (`RES.can.quiet`), and unknown is still not a pass.
    - *Tested on:* the made-up example and invented companies only. **His file was lost with the machine of
      the earlier sessions, so nothing here was run on his data, and no count for his file can be given until
      he loads one.** Every `ms_q_*` mark is the playbook's own figure, or the nearest thing a file has to it,
      and none is tested. Two things to look at with his first file: how many quiet growers there are (the
      marks may want tightening), and whether a blank analyst count is as common among small companies as
      supposed.
    - *The first count on his file (2026-12-29, the same day; counts only).* He loaded a fresh export and
      reported 22 companies on "Growing quietly". That the list is offered at all shows that his download
      carries the analyst count and the growth in profit per share under headings Prism reads. Twenty-two is
      a list to read in one sitting, so the marks were left as they are. Still not known: how many of the 22
      have a blank analyst count (a row then says nothing about analysts, and those rows come first, with the
      companies nobody follows). He was asked. If most of them are blank, make the mark stricter (a count
      must be given) before trusting the list's order.
    - **Left out, and he was told why**: the playbook's scores and weights (Prism never adds its answers up);
      its private names for the searches; its worksheet as a form to fill in (the brief carries the questions,
      and his verdict form the answers); its routes to a company before any news, as lists of their own (a file
      cannot see them); anything that needs a column Prism has never seen in his download, such as research
      spending; and its floor on the share price for some searches (the moonshot lists keep one test,
      `ms_price`).
    - Offered and not built: the three-case value sums as a calculator on the page (bad, likely and good, typed
      in; the brief asks the chat for them instead); the marks of the quiet way as a list of "one mark short";
      the tag "New" with the same note on the other lists.
- **Scorecard (`cardStep`, `cardStats`, `S.card`).** With each newer file it records who joined each list and at
  what price, and chains an index of the typical large company (the median price change between files). Later it
  shows each list's median change since joining against that index over the same days. Price only; a company that
  left the file or split its shares is dropped. Since 2026-12-05 it also counts, for each list, how many companies
  have doubled since joining and how many have lost half (`up2`, `half`), and carries the ways onto the
  moonshot list (six since 2026-12-29). It says plainly when the history is under three months. This is
  the only test any Prism threshold has had: never describe a list as proven.
- **Dividends (`dividendOf`, `dividendLine`).** The owner asked on 2026-11-24 whether showing dividends would help.
  A trial on his file said: not as a column or a test, but in two places, and he approved those two.
  1. A line in a company's detail: what it pays a year and what share of the price that is, how many years it has
     been paid and raised in a row, how much of the company's spare cash it takes ("Not covered" when that is more
     than all of it, or when there is none), "Lower" when it is lower than a year ago, and the next ex-dividend date.
  2. On the put desk, a tag "Ex-dividend in N days" when the date has been declared and is within `put_earn` days.
     Its note says why a put seller cares: once assigned and holding, a call sold in the money is often exercised
     just before that date. The put seller's line in the detail names the date too.
  Rules, each for a reason found on his file:
  - Dividends feed no test, list or order (a check asserts it). The A-list is not an income list (most of it pays
    one, but the typical yield is small), and the entry ceiling already counts the cash a dividend is paid from.
  - The file gives the next ex-dividend date only once the company has declared it; until then the column holds the
    last one. Prism shows the last date and how often the company pays, and never guesses the next.
  - "Lower" is said only when the file's one-year growth is negative and its count of growth years is zero. The two
    columns disagree for about a third of the lower ones (a special payment the year before, a late date, a currency).
  - The share of spare cash is the file's `FCF Payout`; where that is blank, the dividend over Prism's own
    free-cash-flow yield. On his file the two agree closely.
  - `Last Div.` is not read: it can be a special payment. A typical payment is the yearly amount over the number of
    payments a year.
  Offered and not built: an ex-dividend alert under "What changed" for companies he follows, a yield column in the
  rows, dividends in the scorecard (the typical yield is about the same on both sides, so leaving them out distorts
  little).
- **A stored file from before a column was added.** The file kept in the browser holds only the columns Prism read
  when it was loaded, so after Prism learns new columns their facts are missing until the file is loaded again. The
  owner looked for the new dividend line in three companies on 2026-11-24 and found nothing: the only word about it
  was a grey sentence in the file card. So now (`OLDER`, `#olderNote`) an amber note in the file card says "Load your
  file again" and names what is missing, and a company's detail says the same in the place where the dividend line
  would be. **Whenever a column is added, say so where the reader will look for its result, not only in small print.**
  The signs do the same: with such a file, "Is the business winning?" opens with "Load your file again".
- **Several users, one file (the owner's direction, 2026-11-24; not built).** He wants the screener file loaded once,
  by him as admin, and used by several people, each at their own level. The data provider's terms decide the shape.
  The clause he pasted forbids republishing the provider's content in full without explicit permission, and allows
  snippets that are unchanged and name the source. He then proposed that Prism be the only window, with no access to
  the full file at any time. That is the right shape, on one condition that the platform imposes:
  - **There is no server.** A claude.ai page runs in each person's browser, and whatever a shared store holds can be
    read out by anyone the page is shared with. So the full download must never go into a shared store, not even
    hidden behind the page. The file is read only in the admin's browser, and his Prism publishes only what the
    others may see.
  - **How wide the window can be** (sized on his file): the lists and what each row says are about 0.2% of the
    file's cells, clearly a snippet. The lists plus the full detail of every listed company (about 400 companies in
    5,600) are under 2%, small but systematic and daily, so get the provider's yes first. "Look up any stock" for
    the whole market cannot be offered to others: it needs every company's figures in the shared store.
  - The page others see must name the data source, and quote the provider's figures unchanged.
  - Paying customers, or anything fuller, need the provider's written permission or a data licence.
  - Where it would live: an owner-only shared store on the claude.ai link (`db` rules, with each person's verdicts,
    A-list choices and signs under `data/users/<id>/`). The standalone site has no store, so it stays "bring your
    own file". The provider's site is outside this session's network policy: rely on what the owner pastes.
- **Signs that a business is winning (`SIGNS`, `KINDS`, `trackStep`, `signsRead`, `signBox`).** The owner asked
  on 2026-11-24 how to follow, quarter by quarter, the indicators that would convince him a company is winning
  (his example, for a consultancy: organic revenue growth, revenue per employee, gross margin, managed-services
  bookings, outcome-based contracts, free cash flow per share). He then said: "Lets do a solid tracker", and that
  one company's metrics "are relevant perhaps only for" that company: "you have to divine similar metrics for
  others."
  - **The box.** A company's detail has "Is the business winning?", after the A-list box. It is open for a company
    he follows (a Watch, Act or Own verdict) or has given a sign of his own, and closed, with the count in its
    heading, for any other. One line per sign: the figure now, what it is compared with, a reading in one word
    (Better, Worse, The same, Too early), and what happened since the report before. "Report by report" at the
    foot shows every report on record side by side.
  - **Signs fit the kind of business.** `KINDS` has fifteen kinds, each with four or five of the thirteen `SIGNS`
    and a sentence on what winning looks like. `KIND_OF` files the provider's 145 industry labels under them; a
    label it does not know gets the general signs. "Read it as" lets him choose another kind for a company
    (`S.kind`). On his file every label is covered and every A-list company has a figure for each of its signs.
  - **A reading from the first file.** A sign is set against the figure a year before. Until Prism has a year of
    its own record, that figure is worked out from the same file's growth columns (`signAgo`): for a margin, this
    year's margin times the growth in sales over the growth in profit. Sales growth is the latest quarter against
    the year as a whole; return on capital and on equity are set against their five-year average. Turnover, debt
    and book value have nothing to be set against on the first day and say "Too early".
  - **An allowance, so that noise is not read as news.** Each sign has one (`tol`): a third of a point for a
    margin, a point for growth and returns, one to three percent for the rest. A change inside it is "The same".
    A sign's note shows the company's two figures and says when the gap is inside the allowance.
  - **The record (`S.track`).** `Last Report Date` says which reported period the figures cover, so Prism files
    one set of figures per company per report: daily files are not needed. It keeps twelve reports for a company
    he follows or has given a sign of his own, five for the rest of the A-list (`sign_keep`, `sign_keep_other`).
    It only moves forward: an older file changes nothing. A period still on show is refreshed, because a figure
    can be corrected. After a share split, the per-share figures already recorded are dropped. `Last Earnings`
    is the day the results came out. "Start the record of signs again" is under Settings.
  - **His own signs (`S.own`).** Bookings, same-store sales, orders in hand: no download carries them. Each kind
    suggests two or three, and he can name his own, as "Higher is better", "Lower is better" or "I will judge it
    myself" (a judgement per report instead of a figure). He types the figure for the latest report and the one a
    year before from the same report. They are kept as he types them (`ownSet`), and `signPatch` redraws only the
    readings, so a field being typed in is never replaced.
  - **What tells him to look.** "What changed" says when a followed company has new results and how its signs
    stand, and when a sign of his own is waiting for a figure. "Your verdicts" has a "Signs" column with the count
    and a "New report" tag.
  - **Rules.** No combined score, no forecast, no "winning" or "losing" from Prism (a check holds the page to it);
    the signs feed no test, list or order (a check asserts it). The figures are the file's trailing-twelve-month
    ones, and sales growth is as reported, not organic: the box and the notes say so. Headcount comes from the
    annual report, so sales per employee is compared only with a year before (`yearly`). Keep `track` apart from
    `own` and `kind`: it is the part that could one day be filled by one person for several.
  - Offered and not built: a download of the record as a CSV; filling in the past from a per-company
    financial-history download or from the regulator's filings (needs a sample, or network access); own signs
    that Prism works out from two typed figures.
- **Research from the filings (`tools/research/`; `RESEARCH`, `cleanBrief`, `standBox`).** On 2026-11-24 he asked
  how hard it would be to analyze 10-Ks "and such filings" for the companies that come through the filters and for
  their main competitors: where each stands, what the competition thinks of it, and whether its management can
  "steer the company towards greatness", by Buffett's two tests (how well they run the business, and how well they
  treat their owners). When told that the reading needs AI and that Prism's page has none, he answered: "Let us
  firstly make it a solution that only I ... will use. That takes care of the AI problem for now. So yes go ahead
  with the build. And I think you can build both halves."
  - **The shape.** Prism's page reads no filing and works without research. The reading is done by Claude in a
    session of his, and comes back as a research file that the page only displays. Three steps, each a tool:
    1. `edgar.js fetch <reading list>` fetches from the regulator's EDGAR system the latest annual report and proxy
       statement, cuts out the parts worth reading (business, risk factors, the year's discussion; pay, the pay
       tables, who owns the shares, dealings with insiders), works out a ten-year table of where the cash went from
       the company's own tagged figures, and collects what other companies' annual reports say of it (Prism's
       rival picks in full where they speak of competition, plus whoever names it while speaking of competing,
       found by the regulator's full-text search). No AI. Everything is cached under `RESEARCH_DIR`.
    2. A reader (a Claude agent per company) follows `READING.md` and writes `brief.json`: eight sections of
       findings, each with a passage copied word for word and the filing it is from. Since 2026-12-29 the
       section on where the company stands also asks for what the filing says on his first question, why the
       company needs to exist: who pays it and for what, whether a few customers make up much of its sales,
       what they would use instead, and what keeps them from switching. The same day it gained one more
       sentence, for the list of boring businesses: where the filing says how large its product is in its
       customers' costs, what the product does in their operations, or that it raised its prices, the reader
       gives that too, in the filing's own words. The shape of a brief did not change.
    3. `brief.js check` looks every passage up in the filing's text and throws away a finding whose passage is not
       there; it takes sources only from the folder, and flags anything that reads like advice. `brief.js pack`
       makes the research file. **Nothing a reader wrote reaches Prism without passing the check.**
  - **In Prism.** A company that was read gets a third box, "Where does it stand?", and its two management boxes
    gain "Ten years of cash, from its filings", "From its filings" and "From its proxy statement". Rivals the
    company names itself replace Prism's size-based picks, unless he chose his own. "A newer annual report is out"
    appears when the file's annual-report date is later than the one read, and "What changed" says so for a
    followed company. Under each brief: "Read by an AI", what did the reading when the brief says, and the date.
  - **The queue ("Deeper dive"; `S.queue`, `queueSet`, `diveLine`, `readingList`).** On 2026-11-24 he assumed
    "something like 'Deeper dive' next to a company", or a queue, and the same day gave the go-ahead for "the
    queue and the online route". At the top of an opened company (not in the rows, which stay tight on a phone)
    is **Deeper dive**. Pressed, it reads "In the queue", with "Take it out". A company that was read shows
    "Read" with the date, and **Read again**. "Research from the filings" (under "Your verdicts") lists the queue,
    each symbol with a × that takes it out, and has "Download the queue", "Load a research file" and "Forget the
    research". The queue is the reading list: symbols, names, the regulator's numbers, Prism's rival picks and
    when each was asked; no figures. A made-up company cannot be queued, nor one whose row has no regulator's
    number. The earlier "Download the reading list" (the whole list on show and every followed company) is gone:
    a reading costs him money, so he chooses each company.
  - **Two ways the queue gets read.**
    1. *Online, on the claude.ai link* (`DESK`, `deskStart`, `deskPush`, `deskAdopt`, `deskRead`). The page keeps
       the reading list in his private part of the link's store, `data/users/<id>/prism-queue`, and listens to
       `data/users/<id>/prism-read`, the index that a session writes: `{v, at, done: {SYMBOL: {at, read, by, k,
       n}}}`. For each entry it does not hold yet (`RESEARCH.at[symbol]` is not that `at`) it fetches
       `data/users/<id>/prism-read/briefs/<SYMBOL>` (`{v, sym, at, by, brief}`), cleans the brief like any research
       file and keeps it in IndexedDB. A company whose index entry is later than the moment it was queued leaves
       the queue. Nobody else can read that part of the store, the link's owner included. Rules, each of which was
       a bug waiting to happen: the queue is written whole, one write at a time; a change that did not reach the
       store (`S.qd`) wins on the next visit, otherwise the stored queue does, because it may come from his other
       device; a form being typed in is not redrawn when research arrives; "Forget the research" deletes the
       briefs and the index online before it forgets them here, or they would all come back. The encrypted-copies
       panel lists the same collection and ignores these documents (they carry no `ct`).
    2. *A file*, on the standalone site and as the fallback: "Download the queue", then "Load a research file".
  - **A research file is text from elsewhere.** `cleanBrief` keeps only the shapes it knows, when the file is
    loaded and again when it is read back from the browser; every word is escaped; a link is made only to
    `https://www.sec.gov/`. It is kept in IndexedDB beside the screener file (key `research`), not in
    `prism-v1`, so it is not in the encrypted copy: he keeps the file.
  - **How to run it for him: "read my queue"** (a future session). Everything goes in a scratch folder, never in
    the repository.
    1. *Get the queue.* Online: `ArtifactData` `get` on the collection link, with `collection: "data/users/me"`,
       `doc_id: "prism-queue"` and an `out_dir`; then `node tools/research/desk.js list <that file>
       <reading-list.json>`. (`me` is him: the session's tool acts as the owner.) By file: he sends the downloaded
       queue, which is already a reading list.
    2. Tell him how many companies it holds. **If it holds more than eight, give him the rough cost and ask before
       reading.**
    3. Ask him for the contact to give the regulator (see below), then
       `SEC_CONTACT="..." RESEARCH_DIR=<scratch> node tools/research/edgar.js fetch <reading-list.json>`.
    4. One reading agent per company (see "The reader" below), with the brief in `READING.md`, the company's
       folder and the output path. Have it run `node tools/research/brief.js check <folder> <brief.json> <reader>`
       until nothing is thrown away. `<reader>` is one word for what did the reading; Prism prints it under the
       brief.
    5. *Hand it back.* Online: `ArtifactData` `list` on `data/users/me/prism-read/briefs` and `get` on
       `data/users/me` / `prism-read`, for the versions (a write to a document that exists must be pinned to the
       version read). Then `node tools/research/desk.js docs <out> <reader> <company folders...> --index <the index
       as read>`, and one `batch`: `set` each `<out>/briefs/<SYMBOL>.json` at `data/users/me/prism-read/briefs` /
       `<SYMBOL>`, and last `<out>/prism-read.json` at `data/users/me` / `prism-read`. When he opens Prism on the
       link, the research arrives and the companies leave the queue by themselves. By file: `brief.js pack`, and
       send him the file.
    A company costs one annual report, one proxy statement, up to six rivals' reports and up to 25 searched
    reports to fetch (about 70 MB cached) and roughly 70,000 tokens, about 50,000 words, to read: a quarter of an
    hour for a reader.
  - The online route was first used on 2026-11-24, the day it was built: the three briefs of the pilot were
    written to his private space on the collection link (three documents and the index), so that Prism shows
    them there without a file. A document the tool reads comes back as `{id, data, version, updatedAt}`;
    `desk.js` takes it wrapped or bare.
  - **The reader** (his choice, 2026-11-24): the Agent tool's `model: "sonnet"` for now, because it costs about a
    quarter as much. He asked whether he can switch to the larger model later, should he "think we do better than
    Sonnet's deepdive". He can: the reader is chosen at each reading, and a company read again replaces its
    earlier brief. That is why each brief says what read it, and why **Read again** exists. Do not change the
    reader without his word.
  - **Never commit** a reading list, a research file or the fetched filings (`.gitignore` blocks them, and a check
    holds the three lines): they show which companies he is looking at. Briefs go to him as a file.
  - **The regulator asks every automated reader to say who it is**, in each request. He gave a name and an email
    address for this on 2026-11-24, to be shared "as minimum as must": they go in `SEC_CONTACT` at run time and
    nowhere else. They are not in this repository, and must never be: ask him again in a new session, or let him
    put `SEC_CONTACT` in the environment's settings himself. Send nothing else about him.
  - **Access.** A personal cloud environment named `retirement-runway`, made on 2026-11-24 with his approval,
    allows `www.sec.gov`, `data.sec.gov` and `efts.sec.gov`. The Default environment does not.
  - **Limits, said to him and on the page.** Filings mostly list rivals by name; frank views of a rival are in
    earnings calls, which are not filings. Management is shown as evidence, clear strengths and clear warnings,
    never as a verdict or a score ("most managers sit in a murky middle"). A company that files a 20-F or 40-F has
    no parts to cut and no proxy statement of the American kind, so its brief is thinner. The passages are
    checked; the reader's summaries of them are not. It is research, not advice.
  - The pilot (2026-11-24) read three companies he had been looking at, with four rivals each: 121 findings, none
    thrown away by the check. The readers' own "what the filings cannot tell" lists showed where the fetch tool
    fell short, and it was changed the same day: more of the risk factors and of the pay discussion, legal
    proceedings and the report on controls cut out too, and a fuller name to search rivals' reports for. Still
    open: a proxy statement whose pay section has a picture for its title gives the reader its summary pages
    instead; the balance sheet, the notes and the auditor's report are not cut out; and a company that names no
    rival leaves Prism with its size-based picks, which for a software company can be the wrong companies.
  - A reader that is stopped by a usage limit keeps its work: resume it with a message when the limit resets,
    and do not start a new one.
  - Offered and not built: a nightly run that reads the queue unattended (he was told it would come only after a
    few real readings have shown what a company costs him, and then with a cap such as five companies a night);
    one button that queues a whole list; reading the earlier year's report to say what changed in the risk
    factors; reading current reports and insider filings; a scheduled re-read when a new annual report is filed;
    the same ten-year figures as history for the signs.
- **Banks and insurers on the A-list (`gradeLender`, `L_TESTS`).** He said on 2026-11-24 that every good company
  should come through the filters, "including banks etc.". A lender cannot take the usual six tests (debt is its raw
  material, and its cash flow says little), so it has six of its own, price left out: return on the owners' money
  over five years and now (`a_roe5`, `a_roe`), years of profit, sales growth, return on assets (`a_roa`), share
  count, and the owners' money as a share of assets (`a_equity`). Everything else follows the A-list: on sale (with
  what the price implies read from earnings alone), slipping (on the return on the owners' money and profit per
  share), the put desk, pins, the next tier. It has no entry ceiling, and is still not asked the five questions.
  - On his file 39 of the 253 large lenders pass, so the A-list went from 132 to 171 and the on-sale list from 27
    to 34. The pass marks are starting points like every other: none is tested.
  - The file cannot show bad loans, the mix of deposits or reserves. The page says so, and the reading of the
    filings is where those belong.
  - Property companies stay set aside: the download's funds-from-operations column is empty.
  - `RULES_V` (now 2) is stored with each file's lists. Two files are compared ("What changed", the New tag) only
    when both were read under the same rules, so that this change did not show up as 39 companies "joining".
    **Raise it whenever a rule change moves companies on or off the A-list by itself.**
- **How well is it run? How does it treat its owners? (`runRead`, `cashUse`, `ownersRead`; `runBox`, `ownBox`).**
  On 2026-11-24 he quoted Buffett's two tests of a management: compare what they have accomplished with what
  their competitors have done, consider the hand they were dealt, and look at how they have allocated capital; and
  read the proxy to compare how managers treat themselves with how they treat shareholders. The figures half of
  both is in two boxes in a company's detail, closed until tapped, with the gist in the heading.
  - **How well is it run?** Six measures (`RUN_MEASURES`; a lender has its own six) for the company, for the
    typical company of its industry in the file (the median: "the hand the whole industry was dealt") and for its
    rivals. Under each measure: Ahead (better than two thirds of the others), Middle or Behind, and how many of the
    others it beats. An industry with fewer than `peer_min` companies is not ranked. Ordinary companies are set
    beside ordinary companies and lenders beside lenders (`peerKey`).
  - **Rivals.** Prism picks the `rivals_n` nearest in market value in the industry. The provider's labels are
    rough (a computer reseller is filed with the consultancies), so he can type his own symbols (`S.rivals`), and
    the research file can supply the rivals a company names itself.
  - **Where a year's cash went.** For every $100 of cash from operations: back into the business, acquisitions
    and other investments, dividends, buybacks (or new shares sold), debt repaid (or borrowed), with stock pay
    noted as the cost the cash figures hide. Not shown for a lender.
  - **How does it treat its owners?** What insiders own (beside the industry's typical figure), the change in the
    share count, what was handed back as a share of spare cash (of profit, for a lender), and stock pay.
  - One file gives one year and some five-year averages; the boxes say so. No score, no flag thresholds, no part
    in any test, list or order (a check asserts it for ordinary companies).
- **Fee businesses in financial industries.** In Credit Services, Asset Management, Capital Markets and Financial
  Conglomerates, a company is scored like any other when the file gives it EBITDA-based figures (a card network,
  a fund manager); a lender gets none and stays set aside from the five questions. Banks and insurers are never asked the five
  questions; since 2026-11-24 they are graded for the A-list on tests of their own (see the bullet just above on
  banks and insurers).
- **Unknown is never a pass.** Missing data gives "unknown", which fails a required question.
- **Verdicts and the owner's put selling.** He mostly gets in by selling cash-secured puts, and sells a near call
  if he is assigned and doesn't want to hold. The record for that: Act while a put is open (strike and expiry
  under "Entry", the expiry as "Review by", which turns into a Due mark), then Own once assigned, with any call
  noted the same way. The verdict form says so, and "Your verdicts" shows the review date and entry first. The
  five verdict names come from his case-notes headings: don't add trade types as verdicts. Since 2026-12-01 a
  company with listed options has "A put on it: the sums" (see the premium desk), which keeps a strike, a premium
  and an expiry for the company and sets the strike against each new price. It is not tied to the verdict.
- `CONTROLS` are editable starting points, none tested against later returns: say so wherever results are shown.
- `FIELDS`: the first spelling of each of the 125 columns was checked against the owner's real downloads (a
  20-column file dated 2026-11-04 and the full 336-column file dated 2026-11-20); a check holds the 125 headings.
  Twenty-seven were added on 2026-11-24: eight dividend columns, eleven for the signs, and eight for the
  banks' tests, the record against rivals and the use of cash. Nine more on 2026-11-28, for "What is the price
  counting on?": the year's low and high with their dates, the 50- and 200-day averages, and analysts' forecasts
  for this financial year (sales, profit per share) and the next (profit per share; next year's sales was read
  already). Two more the same day, for the two cautions: the tax rate, and the latest quarter's growth in
  operating profit. Eight on 2026-12-01, for the premium desk: beta over five, two and one years, the current
  ratio, debt to equity, the RSI, and the change over three and six months. Ten on 2026-12-02, for "Trading and
  price range": the day's volume and how it compares with the usual, the day's low and high, the 20-day average,
  and the change in the price alone over a week, a month, three months, six months and a year. Three on
  2026-12-03, for the mark on that tile's line for today: the change on the day, the close of the day before and
  the open.
  Later spellings are guesses for other files, and a match on one is reported on the page as "matched by name
  only". What the full file taught us, so nobody has to find it twice:
  - Statement figures are already in US dollars, whatever currency the company reports in.
  - Percentages carry a `%` sign; in the 20-column file they were plain fractions. Both are read.
  - Its `FCF Yield` column is worked out on one share class, so it overstates the yield for about 340 companies
    with several classes or partnership units. `derive` therefore uses free cash flow ÷ market value when the file
    has both, keeps the file's figure in `fcfy_file`, and the row's detail says when they differ.
  - Its `Primary` column means "listed first in the US", not "main share class": it is false for foreign
    companies such as large ADRs. Do not use it to drop rows. Share classes are still matched by CIK, then name.
  - `Change 1W` to `Change 1Y` are the change in the price alone; the `Return` columns count dividends. `Low`,
    `High` and `Volume` are the day's own, and `Dollar Vol.` is the day's volume times the price. The year's low
    and high count prices during the day, not only closes. There is no low or high for a week, a month, three or
    six months, and `Pos. Range` is the place in the day's range, not the year's.
  - `% Change` is the day's change against `Prev. Close` (the two agree for all but a handful of rows), and `Open`
    always lies inside the day's low and high. A share often opens away from its last close (by over 2% for a
    fifth of the file on one day), so "down on the day" and "down since the open" can differ. The after-hours
    columns (`Afterhr. Price` and the like) and `Gap (%)` are not read.
  - `Is SPAC` agrees with the shell lane. A negative `Int. Cov.` is an operating loss, and fails the strength
    question when there is net debt.
  - Strength still uses `Debt / EBITDA` before subtracting cash, which is stricter than the owner's Claude-chat
    version (net debt ÷ EBITDA; the file has `ND / EBITDA`). Switching changes the answer for about 126 large
    companies, so ask him first.
- Sources: the owner's Prism requirements document, his "Investment Opportunity Atlas" workbook, and the
  "Atlas & Prism latest" workbook that his Claude-chat Prism produces (none is in the repo). That last one has 20
  tabs and 106 coded column names, and its watchlist is empty: he finds it too complex. Do not rebuild its boards
  (changes since the last run, decade divergence, leader league, specialist lane) unless he asks. Its dashboard
  says the full screener export has 336 fields. The page's case-notes file uses the owner's existing column headings exactly (`NOTE_HEAD`); keep them.
- "Columns found in the file" has a list of every column heading in the loaded file (`colText`), to copy or save.
  It holds headings only, never figures, so the owner can send it when asking for more columns to be read.
- State: `localStorage` key `prism-v1` (settings, verdicts, A-list choices, the scorecard, last two list
  memberships, the three parts of the signs: `track`, `kind`, `own`, `rivals`, his own choice of companies to
  set a company beside, `myp`, the prices of his own for a company, `rng`, his own range for a company on the premium
  desk, `puts`, a put he is weighing, `noCountry`, the countries he leaves out, and `queue` with `qd`, the companies waiting to be read; `v: 2` marks state saved since the A-list
  became the opening view); IndexedDB `prism` keeps the last file in that browser only, the research with the
  mark of each brief that came from the store (`RESEARCH.at`), and what Claude wrote about a company at his tap
  (key `about`, see "Ask Claude"); `ftol-summary-prism` feeds the home page. The vault copy holds the same things except the file: the scorecard carries entry prices and the
  last prices of the large companies, and the record of signs a few figures per report for the A-list and the
  followed companies. On the owner's file the saved state is about 90 KB on the first day (the scorecard is two
  thirds of it) and the record of signs grows to about 50 KB.
- The built-in example carries made-up values for the newer columns too. Each batch of columns has its own random
  stream (eleven so far), so every earlier figure stays as it was. The eleventh (2026-12-29) gives each company an
  analyst count that follows its size and a growth in profit per share that follows its operating profit less its
  new shares. Nothing is forced: seven quiet growers arise by themselves, two of them too small to be asked the
  five questions, so the example shows a small company on a moonshot list. Because profit per share feeds the
  growth rank, one more company answers yes to all five questions (five where there were four); every other
  list is as it was. In the ninth, the made-up changes in the price
  are kept inside the year's low and high, so that no stretch begins outside its own year; for some made-up
  companies they therefore differ from the made-up returns. It includes a few young fast growers so the
  moonshot list has something to show (every third of them is made to run, so that each of the first five ways
  has a company), and a made-up record of five earlier reports for every company
  (`DATA.track`, built by running the real `trackStep` on made-up earlier figures), so the signs have a history to
  show. Adding an operating margin moved one company off one named list; the main lists did not change.
- **The guide** (`prism/guide/index.html`, asked for on 2026-11-20) has a lesson for each list and each thing the
  owner asked about along the way: the entry ceiling, the order, how to note a put, what the columns list is for.
  When a name on this page changes, the guide changes in the same commit (see "The guides").
- **The cheat sheet (`tools/cheatsheet.js`, `tools/cheatsheet.css`).** He asked on 2026-11-24 for "a simple cheat
  sheet for me to download", to refresh his memory "on the 'show' and 'order' and whatever else you are doing":
  "a moron's guide to Prism". It is a two-page US Letter PDF. Page 1 is the lists: what to do with each new file,
  Show, Order, what counts, the tags. Page 2 is one company: a row, the boxes inside (in the order they keep on
  every list, with the line that the list's own box is the open one), verdicts and how to note a put, further
  down the page, "Past what a file can say" (Ask Claude and the chat in one paragraph, then the Deeper dive),
  saving, three things to remember.
  - `node tools/cheatsheet.js <out.pdf>` builds it, with Playwright. It stops if a name on the sheet is not on
    Prism's page, if a list, an order or a verdict has no line on the sheet, or if the text no longer fits two
    pages. The pass marks come from the page's `CONTROLS`. The row it pictures is a made-up company of the example.
  - The PDF is never committed (`*.pdf` is ignored): send it to him as a file. It is not part of the checks or of
    the workflow, so nothing fails when the page moves on.
  - **He keeps the copy he was sent. When a name, a list, an order or the way research is asked for changes,
    build it again and send him the new one.** (Last sent 2026-12-29, when a company's page was laid out again, the
    moonshot list gained its sixth way and the brief its two questions. Page 2 was full: the line for "Is it a
    moonshot?" went in, and "Ways in", the two marks under each way and a few words elsewhere came out. Sent
    again the same day with "Ask Claude": it went in, and what the brief asks came out. And a third time that
    day with the list of boring businesses: its line under Show, its order and its box went in, and words came
    out of the lines for the A-list on sale, the put desk and the moonshots.)
  - Keep it to two pages: when a line goes in, another comes out. The guide teaches; the sheet only reminds.
- Not built yet (ask the owner): scoring property companies (the figure they are judged on, funds from
  operations, is an empty column in the download), asking banks the five questions, ten-year divergence, adjusting for
  share splits (the scorecard drops a split company instead), the owner's industry and override maps. (The "copy a
  research brief" button of his requirements is built: see "Take it to a chat". Put arithmetic, offered on 2026-11-20,
  is built too: see the premium desk.) Offered on 2026-11-20 and not chosen then: a one-line market thermometer
  (share of the A-list on sale, tracked across files), and a "heavily shorted" caution tag.
- **What is the price counting on? (`needsAt`, `earnAt`, `priceLadder`, `priceStand`, `forecastRead`; `priceBox`,
  `pricePatch`, `S.myp`).** On 2026-11-28, after reading two companies with the sheets (one he owns that is priced
  above its entry ceiling and below his cost, one he would buy at a lower price), he wrote: "Wish Prism could do
  deeper analysis and take me further down each direction before I go manual." Of the directions Prism opens, the
  business and its management had something further behind them (the notes, the signs, "Deeper dive"); the price
  had only the entry ceiling and one line on what today's price implies. He said "go ahead" to three additions, and
  they are one box in a company's detail, right after the A-list box (see "A company's page follows the list" for
  the order). It took the place of the small box "What the price implies", which is gone. It is open for a company
  he follows or has typed a price for, and closed, with the gist in its heading, for any other.
  - **The ladder ("What each price counts on").** A line for each price, from the highest down: the year's high,
    today's price, the entry ceiling, the year's low, and up to four **prices of his own** (`S.myp`: what he paid,
    a price to buy at, a put's strike less its premium). Three columns. "Growth it needs" is the sum behind "Price
    implies" at that price (`needsAt`: at today's price it is exactly the row's figure, a check holds it). "You
    would earn" is the entry ceiling's sum turned round (`earnAt`: at the ceiling it is the hurdle, a check holds
    it). "Counting stock pay" is the same on spare cash after stock pay.
  - **Stock pay.** The entry ceiling is worked out on plain spare cash. On the company he would buy, stock pay took a
    large part of the spare cash, and counting it moved the most to pay from above the price to well below it,
    close to where his own reading had landed. So when counting it lowers the ceiling by `lad_pay` or more, the
    ladder has a line "Ceiling counting stock pay", a sentence under the table says it in words, and the box's
    heading says "above it once stock pay is counted" when the price sits between the two. On his file, 160 large
    scored companies are under their ceiling and 45 of them are not once stock pay is counted. **The entry ceiling
    itself, the Entry ceiling column and the order "Most under the entry ceiling" still use plain spare cash:
    changing that moves a quarter of those companies, so it waits for his word.**
  - "You would earn" is left out wherever there is no entry ceiling (a bank, a cyclical industry, a data warning, no
    spare cash, a price that assumes very fast growth): where that sum cannot be trusted, this one cannot either.
    A bank is read on earnings alone. A company that is set aside gets no sums, only where its price stands.
  - **Cash in hand, or debt**, is said beside the sums when it is `lad_cash` of the market value or more: the sums
    count what the business makes in a year, not what it already holds or owes.
  - **What analysts expect**: sales and profit per share, this financial year and the next, beside the company's
    usual pace and what today's price needs. A forecast under the cautious growth that "You would earn" supposes
    is said to make that column too kind. "Thin" when fewer than three analysts follow it. Forecasts are shown and
    used in no sum. **The three-year forecast columns are not read**: on the two companies checked they only add up
    if counted from the last full year, so they take in the year that is nearly over, and the profit figure then
    misleads (a large rise "over three years" beside a fall next year).
  - **Where the price stands**: the year's range with its days, the 50- and 200-day averages, the change over a
    week, a month and a year. A low set within `res_days` days after the latest results is pointed out, in the
    ladder and in the line: the results are then the first thing to read. A stored file from before these columns
    still gets the high and the 50-day average, worked back from the two "change" columns, and the box says "Load
    your file again".
  - **Typing a price redraws only that box** (`pricePatch`), wherever it is on show, so a verdict being written
    lower down is not lost. One box to a price, because a phone's number pad has no space or comma.
  - Every line and column has its note (the `x_` notes, and `pricebox`); the ladder's hidden names (column heads on
    a phone, the inline names on a wide screen) are `display: none`, not clipped, so the keyboard never lands on
    one. A browser test that opens every note must take only the visible ones.
  - Rules: no fair value, no price target, no price or strike suggested (checks hold the three), and nothing in the
    box feeds a test, a list or an order (a check asserts it). The provider's own "fair value" figures stay out: on
    the company he owns, three of them in his own file ran from under half the price to well above it.
  - **What he showed next (2026-11-28): a chat with another AI about one of the two companies**, as "how I worked
    ... to drill it down further". Ten parts: what the company does, where its sales come from, why the price fell,
    its rivals and its moat, a technology that could replace it, the quality of its figures, its managers, what
    would make it win or lose, a valuation in three cases with prices to buy at and put strikes to look at, and a
    grade. Where each part stands in Prism:
    - *From the file, now in the box*: the fall and when it came (the low was set right after the results), what
      analysts expect next year, the sums at his own prices, stock pay counted as a cost, cash in hand.
    - *In a Deeper dive today*: what the company does, who its rivals are and what they say, what worries it, ten
      years of its cash, how its managers are paid. From the annual report and the proxy statement only.
    - *Nowhere yet*: **why the price fell.** In that chat the answer came from the latest quarter's results and the
      company's outlook for the next year, which are in the quarterly report and the results release, not in the
      annual report. Offered: have the Deeper dive read those two as well (the regulator has both).
    - *Not Prism's to give*: news and press from the web, a grade for the managers, a single fair value. The chat's
      own figures were not checked here.
  - Offered on 2026-11-28 and still waiting for his word: working the entry ceiling itself on spare cash after stock
    pay; a mark under "What changed" when a followed company's price crosses one of his own prices; reading the
    latest quarterly report and the results release in a Deeper dive (he chose the chat instead, see the next
    bullet, so do not build this unless he asks). Put arithmetic (above) would sit beside the box.
- **Take it to a chat (`chatBrief`, `chatBox`): where Prism stops and an AI chat takes over.** Asked whether the
  Deeper dive should read more, he answered (2026-11-28): "Probably cheaper if prism can get me closer to the edge
  and I can use chatGPT or claude chat to interactively dig deeper towards conclusions?" It is: a chat he already
  pays for costs nothing more for each company, and it can read the news and the latest results, which the Deeper
  dive cannot. So the division of labour is now:
  1. **Prism, from the file, at no cost:** everything a file can say, and the questions it cannot answer.
  2. **A chat of his own** (ChatGPT, Claude): the digging, and his conclusions. Unchecked.
  3. **Deeper dive:** for the few companies he wants on record in Prism, with every passage checked.
  Since 2026-12-29 there is a step before the chat, on the claude.ai link: **Ask Claude**, a few lines on what the
  company does and who needs it, in a minute and on the page (its own bullet, below).
  - **The box.** "Take it to a chat" is a fold at the top of an opened company, right under the Deeper dive line:
    the two are the two ways on from what a file can say. It holds a brief in plain text, with "Copy the brief" (the
    browser's clipboard, then the older way, then the text left selected: a claude.ai page may not be allowed the
    first) and "Save it as a file" (a `.txt`). The made-up companies get one too, which says that it is made up.
    Since 2026-12-29 the two buttons stand above the text, where a thumb finds them without scrolling past it.
  - **The brief** is put together on the page, with no AI: who the company is and the date of the file; the six
    tests with its figures and the pass marks; its sector ranks; the signs of a low price and of slipping; what the
    price is counting on (the most to pay, with and without stock pay, cash or debt, the year's range, the
    averages, analysts' forecasts, his own prices); the signs of its latest report; its standing in its industry;
    its owners and dividend; the cautions. Then the questions, and a last paragraph that asks for short answers
    in order, a source and a date for each fact, what could not be checked, and facts kept apart from judgement.
  - **The questions are his own two (2026-12-29).** He wrote: "A typical question I would ask of a stock is: Do a
    deep dive on it, Why does the company they need to exist? And why is it compelling for us?" Until then the
    brief asked up to six questions about what the file had found and four general ones, and neither of his. Now
    it opens "Please do a deep dive on it. Two questions matter most to me", and asks nine questions of every
    company under two headings, in the words of the playbook he brought:
    - **"WHY DOES THIS COMPANY NEED TO EXIST?"** (`exist`, four): who pays it, whether its bill is a small part of
      what those customers spend, and what they would lose and what in their own work would stop if it closed
      tomorrow (the bill and the work were added with the list of boring businesses); what they would use instead, what switching would cost them and what could change
      that within two years; who keeps the profit; and which of four answers fits the evidence (customers could
      not easily do without it, that is becoming true, it is not shown yet, it could be replaced), with the
      strongest fact against the answer given.
    - **"WHY COULD IT BE COMPELLING, AND WHAT WOULD MAKE THAT WRONG?"** (`caseFor`, five): what has changed and
      why the market might be slow to see it; its three closest listed rivals, and whether one of them or a
      shared supplier is the better business; what must be true for an owner to do well, in a bad, a likely and
      a good case; who runs it and what they have delivered; and what dated event or figure would show the case
      right or wrong. A long shot is asked more under each (see Moonshots).
    - **"WHAT MY FILE POINTS AT"** (`mine`): the questions chosen by what was found, four at most (a low set
      after results, a deep fall, a quarter that turned down, a tax credit, a weak forecast, weak spots, a data
      warning, readings that differ, heavy stock pay, a bank, heavy debt, a cyclical industry; for a company on
      the list of boring businesses, whether its margins held because it can raise its prices; a premium-desk
      company's three come first).
    **"Compelling" is always asked together with what would make it wrong.** His question asks for the case
    for a company; a brief that asked only for that would get a sales pitch back. So the heading, the fourth
    question's "strongest fact against your answer" and the ninth question keep the other side in. The brief
    still asks for no recommendation, price target or fair value, and the guide says "The case, not a verdict".
  - **Rules** (checks hold them): the brief leaves out his verdict, his notes and his own signs; it asks for no
    recommendation, no price target and no fair value (what he asks the chat next is his business); the brief
    goes nowhere by itself, he carries the text over himself; the note says that nothing checks what a chat says. It is
    one company at a time and stays that way: the provider's terms allow snippets, not the file.
  - Typing a price of his own brings the brief up to date as well (`pricePatch`).
  - A brief now has nine to thirteen questions. On the example it runs from about 5,900 to 8,700 characters (on
    his file of 2026-12-05, before the two questions, 2,000 to 6,800).
  - **Two cautions a year's figures hide (`taxcredit`, `qdown`).** His chat with another AI caught both, his file
    shows both, and Prism showed neither. "Profit lifted by a tax credit" (tag "Tax credit"): a tax rate below zero
    in a year of profit, so the P/E flatters the company; 81 large scored companies on his file, one on the A-list.
    "Latest quarter down" (tag "Quarter down"): operating profit down `flag_q` or more in the latest quarter while
    the year is not falling; 98 large scored companies, 8 on the A-list. The Profit line of "Is the business
    slipping?" now gives the latest quarter beside the year. **Both are cautions only: they hide no row and change
    no test, list or order (a check asserts it), and the slipping sign still reads the year.** Making the quarter a
    weak spot would change the mark of about 15 A-list companies, so it waits for his word.
  - Offered and not built: the reading's findings, where a company was read, added to its brief; a brief for a
    company he owns that asks what has changed since he bought.
- **Ask Claude (`askBox`, `askPrompt`, `askParse`, `cleanAbout`, `aboutAsk`, `askStart`; `ABOUT`, `ASK`).** On
  2026-12-29, the day the brief got his two questions, he wrote: "Why don't we enrich it by connecting to AI? From
  here through an API or send it back to Claude chat? I would like a short summary about the company, what makes
  it (potentially) indispensable..." The first of his two routes exists, and needs no API key: on the claude.ai
  link a page may ask Claude itself, on the reader's own Claude account (the `sample` capability), and where the
  link offers it Claude may search the web first and hand back the pages it found. So:
  - **The button.** An opened company has **Ask Claude** right under its name and its cautions, above the Deeper
    dive line. One tap asks one question about one company. The answer opens in a box, "Why does it need to
    exist?", with four short parts ("What it does", "Why its customers might not do without it", "How big a
    bill it is for them", "What could change that"; the third was added the same day, see the list of boring
    businesses), the pages Claude found as links, and a line that says an AI wrote it, that nothing checked it
    and that it is not advice. **Ask again** asks afresh. **Forget it**, pressed twice, removes the answer.
  - **It is the one place where Prism's page reaches outside the browser**, and the page, its notes, "How this
    works" and the guide say so. Everything else is as it was: every list and every figure is worked out with no
    AI, and Prism works the same where there is nobody to ask. The standalone site, and a page opened outside
    claude.ai, show nothing (a hidden mark keeps the place). On the made-up companies the button is switched off.
  - **Rules** (checks hold them):
    - Claude is asked only at his tap, one company at a time: never as the page loads, never for a whole list,
      never again by itself after a failure. `aboutAsk` is called from the click handler and nowhere else.
    - What is sent is who the company is and nothing else: its name, symbol, exchange, sector, industry, country
      and market value. No other figure from the file (the provider's terms; and a search passes words on to a
      search engine). Nothing of his: no verdict, note, sign or price of his own.
    - The answer is text from elsewhere. It is asked for as five labelled lines (`SURE`, `DOES`, `NEEDED`,
      `BILL`, `AGAINST`) and read by the page (`askParse`). `BILL` may say "not known". An answer kept from
      before the fifth line has no such part and is shown with the other three. Only the shapes the page knows are kept (`cleanAbout`), each
      no longer than it may be, when the answer arrives and again when it is read back from the browser. Every
      word is escaped, and a link is made only to an `https://` address.
    - Claude is told not to guess: it answers `SURE: no` when it does not recognise the company, and the box
      then says only that. "Partly" gives the tag "Partly sure". The question asks for no figures, no view of the
      shares, no price, forecast or rating, and an answer that reads like advice all the same (`ASK_ADVICE`) is
      not kept.
    - It feeds no test, list, order or brief: a check holds that nothing outside its own part reads `ABOUT`, and
      that the engine knows nothing of it.
    - A "no" to Claude's consent question (`not_granted`) switches the button off for the visit, with a line that
      says why. Each other failure has one plain sentence (`ASK_SAYS`, `ASK_GONE`). There is no timer and no
      retry: **Stop** ends a wait.
  - **Where answers are kept.** In this browser's IndexedDB, key `about`: `{v, by: {SYMBOL: {at, n, sure, does,
    need, bill, against, src}}}`, the oldest dropped beyond 500. Not in `prism-v1`, so not in the encrypted copy and
    not on his other device: an answer costs one tap to get again. `n` is the company's name on the day it was
    asked; if the symbol later belongs to another company, the box says whom the answer was about.
  - **What it costs him.** Each answer uses his own Claude allowance, as a message in a chat would, and more when
    Claude searches. The first use in a visit asks his consent. He was told, and the note (`HELP.ask`) says it.
  - **The capability.** The collection link declares `sample: {webSearch: true}` beside `downloads`, `db` and
    `user`. It was declared on 2026-12-29 before the page that uses it was published, as the platform asks.
    **Keep all four on every publish.** The page calls `claude.use('sample')` once as it loads, which asks
    nothing and costs nothing, reads `limits()` to learn whether a search is offered (`ASK_WEB`), and passes
    `webSearch: true` only then. With no pages handed back, the box says "It named no sources, so read it as
    written from memory".
  - **How far it was tested.** No session can reach the real Claude through the page. Two things stood in:
    1. A stand-in written to the capability's published contract, in the browser tests: the answer in its four
       parts (and a reply without the line on the bill, in three), hostile text shown as text, https links only, a reload, Ask again, Forget it, "no", a refused
       consent, a rate limit, a reply in the wrong form, advice, Stop, and a link with no search.
    2. The viewer check of the `artifact-emulator` skill, which runs the built `_artifact/prism.html` under the
       real claude.ai viewer and runtime, with stand-ins for its services: `frame-emulator serve <page>
       --contract 0.2.96 --caps user,db,downloads,sample --cap-config sample='{"webSearch":true}'`, driven by the
       skill's own script. There the page was handed the way to ask; the tap brought up the viewer's own
       question ("Give this artifact access? ... Use Claude. Counts toward your usage limits", with Decline and
       Allow); Allow let the call through; Decline switched the button off for the visit, with its line; a
       stopped call came back `cancelled`; and a reply holds `text`, `truncated` and `modelTierApplied`. The stand-in's reply is a canned sentence, so the page said "did not
       come in the form Prism asked for", as it should.
    Seen nowhere: a real answer, and a real search. In the viewer check `limits()` offered no search, and a call
    that asked for one was answered without it (the runtime logs `option "webSearch" ignored: not available in
    this view`). The check has no switch for a search, so that says nothing about his link. **His first tap is
    the first real call**, and the box says which kind it was: pages listed, or "It named no sources". If a real
    reply does not come in the four lines, the page says so and keeps nothing: look at `askPrompt` and
    `askParse` first.
  - **On a phone** the "?" of the line stands beside its button, and the Deeper dive line was changed to match,
    so that each of the two lines takes two rows and not three.
  - Left as they were: "Take it to a chat" and the Deeper dive. The three stand in this order at the top of a
    company: a few lines in a minute, the filings read and checked, his own questions in a chat.
  - Offered and not built: a link that opens a Claude chat with the brief already typed (his second route; it
    could not be tried from a session); asking about a whole list at once (it would spend his allowance without
    his tap); keeping the answers online for his other device; the button on the standalone site (it would need
    an API key in the page, where a key must never be); an answer that also draws on a Deeper dive's findings;
    the brief's second question, why a company could be compelling, answered on the page.
- **Boring businesses whose margins hold (`boringRead`, `B_MARKS`, `sellsTo`, `TO_PUBLIC`; `boringBox`, `BO`, the
  `b_` notes, `BORING_V`).** On 2026-12-29, the day of "Ask Claude", he asked: "Is it possible to add the ability to
  find boring businesses where the product represents an insignificant portion of the customer's costs but is
  disproportionately important to its operations, making price increases relatively painless? Don't know if that's
  within Prism's capability..." The answer he was given: **partly.** The two facts that define such a business, how
  small its bill is to its customer and what stops for the customer without it, are in no file. What a file can show
  is the trace such a business leaves in its accounts. So a list was built from the file, the facts a file cannot
  see were put where an answer can come from, and a route through the filings was offered.
  - **The list "Boring, with margins that hold"** (view `boring`), under "Businesses worth owning" in the Show
    menu. Eight marks, all needed, and a mark the file cannot answer is not a pass (`B_MARKS`, each result in
    `r.bo.t`):
    - *Is it boring?* `steady`: sales growth over one year and over five, and over three and ten where the file
      gives them, every one between `bo_lo` and `bo_hi` a year (no fall, no boom). `years`: `bo_years` years of
      profit in a row. `calm`: a beta of `bo_beta` or less (five years, else two, else one). `trade`: not a
      cyclical industry (`CYCLICAL`).
    - *Do its margins hold?* `margin`: a gross margin of `bo_gm`. `held`: no more than `bo_slip` lower than a
      year before. The file has no margin for the year before, so it is worked back from the growth in sales
      and in gross profit (`gm × (1 + revg) / (1 + gpg)`), as the signs do, and the note says so. `keeps`: an
      operating margin of `bo_om`. `returns`: a return on capital of `bo_roic`.
    - The business alone is judged: no price and no forecast (a check holds that the engine reads only figures
      of the business for it). The list ignores the five-question blocks, follows the reader's company-size
      setting, and feeds no other list (a check asserts it). A lender is never on it: it is not scored, and a
      file gives it no gross margin.
    - **Why a return on capital, and not a debt mark.** A first draft asked for little debt. Power, water and
      telephone companies would then have come through on wide, steady margins, though their prices are set
      for them. They earn little on the large sums tied up in them, so the return on capital keeps them out by
      their own accounts. Its note says so.
    - **Who it sells to is a tag and the order, never a mark** (`sellsTo`, `r.bo.to`). `TO_PUBLIC` holds the 47
      industry labels whose end customer is mostly a household or a patient; any other label Prism knows is
      "business". A row's first tag is "Sells to businesses" or "Sells to the public" (`t_tobiz`, `t_topub`), and
      the list's own order puts those that sell to businesses first, then the widest gross margin. His idea
      fits a supplier to other businesses best. Among companies that sell to the public the same marks more
      often come from a famous name, a patent or a regulated price. The provider's labels are rough, so no
      company is hidden on its label.
  - **The box "Can it raise its prices?"** (`boringBox`). The lead box on this list. On any other list it is a
    one-line fold, offered for a company that has all eight marks or misses one (`boringShown`), in its place
    after "Is it an A-class business?". It opens "A file cannot say. It can show the trace a business leaves
    when it can", lists the marks under "Is it boring?" and "Do its margins hold?" with the company's figures
    and a note each, says who it sells to, and ends with **"What a file cannot tell"**: how big its bill is for
    its customers, what stops for them without it, and whether it has raised its prices and kept its customers;
    then where to take the three. It also says what else leaves the same trace (a patent, a famous name, a
    regulated price, a lack of rivals), that one year of a margin that held proves little, that no mark has
    been tested and that nothing is added up.
  - **Where the three things a file cannot tell are asked.**
    - *Ask Claude* gained its fourth part, "How big a bill it is for them" (the reply's line `BILL`). It still
      sends who the company is and nothing else, and it is still one company at a tap: never the whole list.
    - *The brief for a chat.* Its first question asks about the bill and about what would stop (see "Take it to
      a chat"). A company on the list gets a section, "AS A BORING BUSINESS WHOSE MARGINS HOLD", with its eight
      marks in a line, and one question first under "WHAT MY FILE POINTS AT": whether its margins held because
      it can raise its prices or for another reason, and what its gross margin was in each of ten years.
    - *The Deeper dive.* `READING.md` asks the reader for what the filing says of it (see "Research from the
      filings").
  - **"What changed" and the scorecard** carry the list like any other, and "Left" gives the mark a company now
    misses. The list has a version of its own, `BORING_V` (now 1), stored with each file's lists as `bv`: two
    files are compared for it only when both were read under the same marks, so a file read before the list
    existed gives no "New" tag and no line under "What changed". **Raise `BORING_V` whenever a change to a mark
    moves companies on or off the list by itself.** `RULES_V` and `MOON_V` did not change.
  - **Settings** has four of the marks ("Boring businesses: ..."): the lowest gross margin, the lowest share of
    sales kept as operating profit, the highest beta and the fastest sales growth. The other four (`bo_lo`,
    `bo_years`, `bo_slip`, `bo_roic`) are in `CONTROLS` only.
  - It needed no new column. Every figure it reads was read already.
  - **The example was left as it arises**: three companies on the list at the default size, one of which sells
    to businesses, six at every size, and 46 scored companies one mark short.
  - **Tested on the made-up example and on invented companies only. His file was not here, so no count for his
    data can be given until he loads one, and every `bo_*` mark is a starting point that nothing has tested.**
    He was asked for three things: how many companies the list holds on his file, how many of the first rows
    sell to businesses, and the list from "Columns found in the file", in case his download has margins for
    earlier years. If it has, `held` need not be worked back, and it could look at more than one year. If the
    list is too thin, look first at `steady`: one year of slightly lower sales takes a company off.
  - Rules: a note for every mark; no score; no advice; the page says "proves little" and never "proven"; and
    the list's opening sentence says that some companies on it cannot raise their prices.
  - **Left out, and he was told why**: any test of "a small part of the customer's costs" or of "important to
    its operations" from the file, because no column says either; and a ranking by pricing power.
  - **Offered and not built.** The first two need his word, and his contact for the regulator again:
    - Ten years of gross margin for each company on the list, from the regulator's tagged figures, with no AI.
      That is the real test of a margin that holds.
    - A search of annual reports, by the regulator's full-text search, for companies that say in their own
      words that their product is a small part of their customers' costs, with every passage checked as a
      Deeper dive's is. It would find the companies no figure points to.
    - A list of the companies one mark short. The other four marks under Settings.
- **The premium desk (`premOf`, `trendRead`, `entryRead`, `putSums`; `premBox`, `putBox`, `PD`, `S.rng`, `S.puts`).**
  On 2026-12-01 he brought a four-page playbook, made in a chat with another AI, and asked: "Can you add this as one
  of the functionalities?" The background, in his words: he has "made decent money" on the options of one volatile
  company, which "seems to cycle between" two prices, "and if done right you keep the premiums without assignments.
  Intent is to set up a ... screener for something like this." It is a different trade from the rest of
  Prism: he does not want to own these companies. The playbook has four parts, and each went a different way:
  1. *A discovery screen* (ten filters). Built: the **Premium desk**, a list under "Long shots". A company is on it
     when it passes ten tests (`P_TESTS`): share price and market value in a range, shares traded a day, listed
     options, beta (five years, else two, else one), current ratio, debt to equity, more cash than debt, share-count
     growth, and cash after debt for `pd_runway` years at today's spending. The last is Prism's own sum, from the
     playbook's "survivability gates". The business is not judged, and the five-question blocks do not apply.
  2. *Entry and risk* ("find oscillation, not deterioration"). Half built, and the page says which half. **A file
     cannot show a range.** So: (a) `trendRead` says what one file can, from the six-month change and the price
     against its 200-day average: "Going sideways", "Sliding", "Climbing", or nothing. It is a first sort, not a
     count of turns. (b) He reads the chart and types **Your range** (`S.rng`: floor, top); from then on each file
     places the price in it, tags "Under your floor" when it breaks, and "What changed" says so for a followed
     company. (c) `entryRead` holds the playbook's three conditions for the moment (place in the range, RSI, the
     week's change): all three give the tag "Low in its range". Short interest is shown and is no condition.
     "One-event risk" marks an industry of single events (`EVENT_IND`).
  3. *Trade selection* (the option chain). Not in any file, so the box lists what to check at the broker, with the
     playbook's marks, and **"A put on it: the sums"** (`putSums`) works the playbook's worked example for a put he
     types: what it pays on the cash set aside, that rate carried over a year (said to be no forecast), the
     break-even and the most he can lose. A check holds the playbook's own example to the cent. The box is offered
     for any company with listed options that is on either desk. Prism has no option prices and suggests no strike.
  4. *A weighted score of five parts.* **Not built, and he was told why**: Prism never adds its answers up, and
     three of the five parts (the premium, the option's liquidity, the management) are in no file.
  - **What his file said** (counts only): 18 companies pass the playbook's ten filters as written, 14 once two
    years of cash are asked for, 11 of them shown by default (three carry a data warning), and 110 are one test
    short. A third of the desk were mining companies, which his setting can leave out; four were in the
    one-event industry. **The company the playbook was written on is on the desk and reads "Sliding"**: it stood at
    a new low for the year, far under its 200-day average. He was told so plainly. The playbook says it too: the
    range he traded "is not a permanent price floor".
  - **Order**: going sideways first, then no reading, then climbing, then sliding; inside each, lowest in its range
    first. The scorecard and "What changed" carry the desk like any other list.
  - **Countries to leave out** (`S.noCountry`, under Settings). The playbook asks for companies of two countries, and
    crypto businesses and miners, to be left out, as his own preferences. Built as a setting for every list, empty
    until he fills it in: **Prism leaves out no country by itself** (a check holds it), and which ones he types is
    not written here. Miners: the setting that was there. Crypto: the provider files most such companies with the
    capital-markets lenders, which Prism does not score, so they are not on the desk; for any other he has
    "Symbols to leave out".
  - Typing a range draws the page again (rows change too), so `redrawKeepingForms` puts back a verdict that was
    being written. Typing a put draws only its own box (`putPatch`).
  - Rules: a note for every line (the `d_` and `u_` notes, `PD_WHY`); no score; no strike; the risk said on the
    list, in the box and in the guide ("a range holds until it breaks, and one break can cost more than many
    premiums"); the desk feeds no other list (a check asserts it). **The repository never names the company he
    trades, nor the screener the playbook names.**
  - The example has two made-up companies on the desk: the tests need a low share price and heavy trading, which
    few made-up companies have, and the earlier columns are not changed for it.
  - **Trading and price range (`tradeRead`, `tradeBox`, the `g_` notes).** On 2026-12-02 he asked: "I would quickly
    like to see volume, low to high range over 52 weeks/3 months/1month/... to take a deeper dive into the 'premium
    desk' listings. Idea is to check if there is enough liquidity and that I am getting in at the low or close to
    the low and not vice-versa. Anyways you can show this info in the 'always open' top tile?" So a company on the
    desk or close to it (wherever the premium box is offered: `premShown`) has a box of that name, the first of
    the boxes. **On the premium desk it is a tile, always open: he wants it without a tap. Since 2026-12-29 it
    is a fold on every other list** (`tradeBox(r, tile)`), with its gist in the heading (what changes hands in a
    day, and how far up its year's range the price stands): there it was two phone screens above the box the
    reader had come for.
    - *Trading:* the shares traded on an average day, what they are worth at today's price, the desk's pass mark,
      and the day's trading against the usual.
    - *Low to high:* a line for each stretch, longest first (the past year, six months, three months, month, week,
      today), then his own range when he has typed one, then the 20-, 50- and 200-day averages. Each line gives the
      low and the high, where today's price stands between them (in words, with a small bar that pictures the
      words), and the price the stretch began at with the change since.
    - **A file gives a low and a high for today and for the past year only.** For the four stretches between, it
      gives the change in the price and nothing else. So the tile shows the least each range can be: the lowest and
      the highest of the prices known to lie inside the stretch (where it began, where the shorter stretches began,
      the day's low and high, and the 20-day average for a month or the 50-day for three months), reading "or
      lower" and "or higher". An end is the figure itself when the year's low or high was set inside the stretch
      (its day is at most 6, 27, 88 or 180 days back: just short of the shortest week, month, three months and six
      months), or when a limit reaches it. On his file 31% of those lows and 24% of those highs are the figures
      themselves. The place of the price is given only when both ends are. The tile and each line's note say what a
      limit is, and that the chart has the rest.
    - The price a stretch began at comes from the "Change" columns, which are the price alone. The "Return" columns
      count dividends, so they stand in only where a file has no "Change" column: the start is then marked "about"
      and kept out of the limits. On his file the two differ only for companies that pay a dividend. A stretch's
      start lies outside the year's low and high for 3 companies in 5,500; a year's start does for about 65,
      because "52 weeks" and "a year" are a day apart.
    - **Up or down on the day (`dayMark`).** On 2026-12-03 he asked: "Would you be able to mark if the stock dipped
      or rose in today's trading day?" The line for today now starts with a tag, "▼ Down 2.5% today" or "▲ Up 1.5%
      today" (or "Unchanged today"): the file's own change against the close of the day before. Under the day's low
      and high it says where the share closed the day before and where it opened. The tag opens the line's note,
      which adds the change since the open and says to read the mark beside the place of the price in the day's
      range. The tag is the same quiet colour either way: on this desk a fall is no fault. A file stored before
      these three columns says "Load your file again" on that line. The brief for a chat says how the day ended.
      On his file of that day, ten of the eleven desk companies were down: the whole market fell.
    - One line carries the caution: a price near its low is where this trade begins, and also what every day of a
      long fall looks like, with the tag "Going sideways", "Sliding" or "Climbing" beside it. On the company the
      playbook was written on, the price sat at the low of every stretch and every stretch had begun higher.
    - Rules: a note for every line; nothing in it feeds a test, a list or an order (a check holds that the engine
      reads the ten columns in `tradeRead` and nowhere else); no advice, no score, no price to act at. A stored file
      from before the columns gets "Load your file again" in the tile.
    - The brief for a chat ("Take it to a chat") says the same for a desk company, in two lines: the price each
      stretch began at (only a start the file gives), the day's low and high, and the day's trading.
    - Left as they were: the rows of the list (he asked for the tile), the order of the other boxes, and the cheat
      sheet (no name on it changed, and the desk's boxes were never in its list of boxes). Offered on 2026-12-03
      and not built: the same up-or-down mark in the rows of the desk's list.
    - The checks' two sample shares are invented, like every figure in the tests. **A first draft had borrowed the
      low, the high and their dates from a company on his desk: do not do that, however handy the figures are.**
  - Offered and not built: keeping each desk company's price from every file he loads, so that after some months
    Prism can count the turns itself and give the true low and high of a month or three (offered again on
    2026-12-02: no file has them); a list of the companies one test short; the same sums for a call sold on
    shares he was assigned; a line under "What changed" when an open put nears its expiry.
- Deliberately left out, and said so to the owner: estimated option premiums (not in the file; a guess would
  mislead), analyst ratings and price targets, more chart indicators, any combined score.

## Coming soon: Open This First (`open-this-first/index.html`)

**Status (the owner, 2026-11-20): "still in a very formative stage".** He moved it out of the list of tools and
into "Coming soon" on the home page, and moved Prism up to no. 2. So: the home page shows it in its own "Coming
soon" section, as a quieter card with a plain link, "Open the early version", and no button; "Next steps" never
points to it; its own page says "Early version" above the title; it has no guide yet. Its page is still published
and still works, so answers already given are kept and the owner can go on shaping it. Do not give it a number,
a guide or a place among the tools until he says it is mature. He has not asked for the page to be taken down or
for the link to be removed; ask before doing either.


A family handoff guide: a short interview that produces a one-page "Open This First" cover sheet and a fuller map
(who to call, where things are, what not to do yet, what doesn't exist). Same page format and rules as Runway:
single file, no backend, answers stay in the browser (localStorage key `open-this-first-v1`) and in a save file.

- **A map, not a vault.** Never add fields for passwords, account numbers, SSNs or combinations. The page warns
  when an answer looks like one.
- Content lives in the `Q` list (id, area, kind, essential, title, question, why, "doesn't exist" label), `INDIA`
  hints, `DONT` and `FIRST`. These are general prompts, not legal advice; keep jurisdiction-specific claims soft
  ("a lawyer there can confirm") unless verified.
- claude.ai pages cannot open the print dialog: the packet downloads as a print-ready HTML file (`downloads`
  capability); the standalone site also shows a Print button.
- Published at https://claude.ai/artifact/8LVuAhJux3rvysgJx8Fw2H (owner's private link) and on GitHub Pages under
  `/open-this-first/` (built by `tools/build-pages.js`). The example is the fictional "Dan Rivera".
- Source: the owner's business requirements document (pilot stage). Accounts, sharing, payments and assisted
  setup are deliberately out of scope until the free local version shows demand.

## Encrypted and online copies (shared by all tools)

`tools/vault-snippet.js` is the single source for the "Encrypted copies" feature. `node tools/sync-vault.js` copies
it into each tool, the home page and the guides, between the `VAULT:START` / `VAULT:END` markers; the workflow fails
if a page is out of date. Never edit the copy inside a page. The same snippet carries what every page of the
collection shares: the link back to the home page (and to a tool's guide), the note that lets a refresh return to
the page that was open, and `ftolShow` / `ftolSpot`, which open a tool at the place a guide asks for. The same
command also copies the two guide snippets (see "The guides").

- The state is encrypted in the browser (PBKDF2-SHA256, 310,000 rounds, AES-GCM 256) with a passphrase that is
  held in memory only. There is no recovery: say so plainly wherever it is offered.
- Online copies use the claude.ai `db` capability under `data/users/<viewer id>/` (private per signed-in person),
  one document per saved version: `{app, name, at, enc, kdf, salt, iv, ct}`, with `z: 1` when the text was
  squeezed before it was encrypted (see below). Name and date are not encrypted.
- **Copies are squeezed (gzip) before they are encrypted**, since 2026-11-24, wherever the browser has
  `CompressionStream`. Why: an online copy may be no larger than 256 KiB, the home page keeps every tool's state in
  one copy, and Prism's state grows (the scorecard, and now the record of signs). On the owner's file the home
  page's copy was 140 KB on the first day and is 36 KB squeezed. A copy from before has no `z` and opens as it
  always did. A browser without the stream makes plain copies, and when handed a squeezed one says the browser is
  too old, not that the passphrase is wrong. A copy still over 250,000 characters is refused with a plain message
  that points to the encrypted file, which has no limit. All three artifacts must carry the same snippet, or a
  file saved by one page will not open in another: republish all of them when the snippet changes.
- Both artifacts declare `capabilities: {downloads: true, db: {}, user: {}}`; keep all three on redeploys. The
  collection link declares a fourth since 2026-12-29, `sample: {webSearch: true}`, for Prism's "Ask Claude": keep
  it too.
  Each artifact has its own store, so Runway versions and Open This First versions are kept separately.
- On the standalone site there is no online store: only encrypted files are offered.

## The collection: Financial Tools of Life (FTOL)

The tools are published together behind a home page (`home/index.html`): tool cards with each person's status,
next steps, and one "Your data" panel that saves every tool's state as a single encrypted copy. The cards are in
tool order: Retirement Runway (no. 1), then Prism (no. 2). Under them, "Coming soon" holds Open This First (see its
section). The encrypted copy still includes Open This First's answers.

- **One link, linked pages.** On claude.ai the collection is one artifact: the home page plus `runway.html`,
  `runway-guide.html`, `open-this-first.html`, `prism.html` and `prism-guide.html` beside it. Pages of one artifact share browser storage and the `db` store, and each keeps
  its capabilities. Collection link (owner's private link): https://claude.ai/artifact/MjYUrdnkLTLMZDNKJbgThE
- **To publish the collection:** `node tools/build-pages.js`, then publish `home/index.html` to that `url` with
  `files: {"runway.html": "_artifact/runway.html", "runway-guide.html": "_artifact/runway-guide.html",
  "open-this-first.html": "_artifact/open-this-first.html", "prism.html": "_artifact/prism.html",
  "prism-guide.html": "_artifact/prism-guide.html"}` and
  `capabilities: {downloads: true, db: {}, user: {}, sample: {webSearch: true}}`. The two single-tool links above
  are the earlier homes;
  keep them working until the owner says the collection link has replaced them.
- **To publish it with the `claude-artifacts` tools** (some sessions have these and no Artifact tool; first done on
  2026-12-29, the collection's 34th version). `get_artifact` on the link gives the live version. `list_files`
  gives each served file's sha256: compare with `sha256sum _artifact/*.html`, because the build is repeatable and
  a page that did not change has the same hash, which also shows that nobody else changed the artifact. Then
  `publish_files` with `mode: "patch"`, the `slug`, that `base_version`, and **only the files that changed**
  (`as`: the served name, such as `prism.html`; `path`: the built file in `_artifact/`). The other files and the
  capabilities are kept; the result lists the capabilities, so check them. **A page that gains a capability:
  declare first, then publish the code.** `read_declaration` gives what is stored and the live version;
  `declare_capabilities` takes the whole declaration (anything left out is no longer declared) and that version,
  and makes a new version with the files carried over; `publish_files` then goes on top of that one. Done this
  way on 2026-12-29 for `sample` (versions 35 and 36). The artifact's `index.html` is
  the home page inside the few lines of document the Artifact tool wrapped it in. So when `home/index.html`
  changes, read the live `index.html`, keep everything up to and including `<body>`, put the new home page
  after it, close with `</body></html>`, and publish that file as `index.html`.
- **Standalone site:** the home page is at the top, tools at `/retirement-runway/`, `/open-this-first/` and `/prism/`,
  and the guides at `/retirement-runway/guide/` and `/prism/guide/`.
- The build tells each page where the others are: `window.FTOL_LINKS` (home), `window.FTOL_HOME` (tools and
  guides, which then show a link back), `window.FTOL_GUIDE` (a tool that has a guide) and `window.FTOL_TOOL` (a
  guide). A tool opened on its own has none of them and works unchanged.
- **A refresh must not throw the reader back to the home page.** On claude.ai the address belongs to the whole
  collection, so refreshing the browser reloads `index.html` whatever tool was on show (the owner hit this on
  2026-11-20). The build gives each collection page its own file name (`window.FTOL_SELF`); the shared snippet
  makes a tool write `localStorage` key `ftol-at` (`{p: file, t: time}`) on load, every 20 seconds, when it becomes
  visible and as it is left; the home page, when the note is under three minutes old, goes straight back with
  `location.replace`. It does not when the reader came home on purpose: the link back clears the note, and the
  browser's Back button is recognised by its navigation type. Only the three tool file names and the two guides' are accepted. The
  standalone site and a tool opened on its own have their own addresses and do none of this.
- Tools tell the home page their status through `localStorage` keys `ftol-summary-runway`, `ftol-summary-otf` and
  `ftol-summary-prism`.
  The home page's encrypted copy holds each tool's own storage key verbatim (`app: 'ftol'`).
- Planned next: a shared profile (names, birth dates, state) and hand-offs between tools, starting with Runway's
  account types shaping Open This First's money questions.

## Roadmap ideas (ask the owner before starting)

Survivor benefit switching; a "best plan" optimizer button; health costs rising faster than inflation;
PolicyEngine-based rules sync; verifying low-confidence entries (DC, LA, SC, NM, AZ deductions; 2027
Part D surcharges; the ACA applicable-percentage table). Later, if the owner wants it: "Where to live in retirement",
which should hand its results to Runway through the scenario file.
