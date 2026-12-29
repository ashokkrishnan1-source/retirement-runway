# Retirement Runway rules check

A set of checks that compare the app's calculations with hand-worked answers.
Run it after every change to the tax rules or the engine, and before republishing.

## How to run

You need [Node.js](https://nodejs.org) installed (version 18 or newer). From the
`retirement-runway` folder:

```bash
node tests/check-rules.js
```

Each line prints `PASS` or `FAIL` with the expected and actual value, followed by
a total. The run ends with an error code if anything fails.

## What it checks

- **Federal tax:** worked examples ($150k from the IRA, the
  0% capital-gains line, filling the 12% bracket), single filers, and large gains
  with the 15%/20% rates and the 3.8% investment income tax.
- **State tax:** Illinois, Pennsylvania and California recomputed by hand from
  each year's figures; Florida has none; New Jersey single-filer limits; Georgia
  exclusions, including one-spouse ownership.
- **Social Security:** spousal top-ups, survivor benefits after early claims,
  the earnings test (including on a spouse's benefit), claim-age rounding.
- **Required withdrawals and payroll tax:** prior-year balance, the 0.9%
  Medicare surtax.
- **Simulation:** today's-dollar balances, Social Security saved while working,
  care costs before retirement, the 10% early-withdrawal penalty, conversion tax
  paid from brokerage with gains taxed, big one-time expenses, edge cases, and a
  fuzz test of 1,500 random plans for negative balances or missing numbers.
- **The guide:** every button, heading, view and calculator that the guide
  (`guide/index.html`) names must be on the page, word for word, and the guide
  must carry no tax figures of its own. If you rename something on the page, this
  check tells you which line of the guide to change.
- **A note for every line:** each row of the comparison, each line beside the tax
  building and each column of the conversion and year-by-year tables has a name
  that opens a note. The check fails if one is added without its note.

Prism has its own file, run the same way: `node tests/check-prism.js`. It checks
Prism's engine on invented companies, and holds Prism's guide
(`prism/guide/index.html`) to the same rule: every menu choice, tag, heading and
named list it mentions must be on Prism's page, word for word.
It also works through the signs that a business is winning by hand: the figure a
year before, the allowance, the record kept from report to report, a share split,
and the reader's own signs. It does the same for the tests of a bank, for a
company's standing against its industry and for where a year's cash went, and
it checks the research tools in `tools/research/` on invented filings, without
touching the network. That includes the queue of companies waiting to be read: the
reading list holds names and the regulator's numbers only, and what comes back
from the online store is cleaned like any research file. And it checks that every
test, sign and measure in a company's detail has a note that explains it.
The sums of "What is the price counting on?" are worked by hand too: the growth a
price needs, what a buyer at that price would earn, the same with stock pay
counted as a cost, where the price stands against the year's low and high, and
what analysts expect. A check holds that none of it moves a company on or off
any list. The same goes for the two cautions (a profit lifted by a tax credit, a
latest quarter that turned down), and the brief that an opened company prepares
for an AI chat is held to its rules: it leaves out the reader's verdict and
notes, asks for sources, asks for no recommendation, and goes nowhere by itself.
The button "Ask Claude" is held to its rules as well, with its own functions
run on an invented company and on replies written for the test: the question
names the company and carries no other figure from the file and nothing of the
reader's; a reply is read only in the five lines asked for (an older answer,
which has no line on how big the company's bill is for its customers, is still
read); what is kept is cut to the shapes the page knows, with https links only and every word escaped;
a reply that reads like advice is not kept; Claude is asked from the button's
tap and from nowhere else, never as the page opens and never again by itself;
and the answer plays no part in any list, order or brief.
The moonshot lists are checked on an invented company: the four tests every
moonshot must pass, each at its mark; the six ways in, each at its marks, with
the three signs of "turning the corner" one by one and the nine marks of
"growing quietly" one by one, each at its edge; and the sums of a double
worked by hand (what sales growth would do it alone, what a dollar of sales must
fetch at the company's own pace, what it must keep as profit, what it must earn
in a year, the same double with half as many shares again, and where the
share would stand if the market paid half as much). The size floor of the
moonshot lists is checked a dollar either side of it, and so is how long a
company's cash lasts at today's spending, at one and a half times that and at
twice. Checks hold that the reading moves no company on or off any other list,
that a company too small to be asked the five questions gets no rank and no
entry ceiling, that a missing analyst count is a pass only in a file that counts
analysts, that every line of the box has its note, that the box gives no odds,
target or advice, and that the scorecard counts who doubled and who lost half.
A company's page is checked too: which box leads on each list, the one order the
others keep, that a box drawn open by default is not remembered as the reader's
choice, and that the brief for a chat asks its two questions of every company
(why it needs to exist, and the case for it with what would make that wrong)
before the questions the file points at.
The list of boring businesses whose margins hold is checked on an invented
company: each of its eight marks at its edge (sales that grow steadily over
every stretch the file gives, years of profit, a calm share, a trade that is
not cyclical, a wide gross margin, a margin that held against the one worked
back for a year before, what it keeps as operating profit, and its return on
capital), with a missing figure never a pass. Whom a company sells to is read
from its industry label and is checked to be a tag and an order, not a mark.
Checks hold that the list moves no company on or off any other list, that the
engine reads only figures of the business for it (no price, no forecast), that
two files are compared only when both were read under the same marks, that
every mark has its note with the pass mark taken from the settings, that the
box says what a file cannot tell and gives no advice, and that the brief for a
chat asks how big the company's bill is for its customers.
The premium desk has its ten tests checked at each pass mark, the reading of a
price's drift, the conditions for the low end, and the sums of a put, which must
give the worked example of the owner's playbook to the cent. Checks hold that the
desk moves no company on or off any other list, that Prism leaves out no country
unless the reader names one, and that the page adds nothing up into a score.
The tile "Trading and price range" is worked by hand on two invented shares, one
at its low for the year and one going sideways: where each stretch began, which
lows and highs the file gives and which are only limits ("or lower", "or
higher"), and the number of days back that decides it for a week, a month, three
months and six. The mark for the day (up or down against the close of the day
before) is worked by hand too, with the case of a share that opens higher than it
closed and still ends the day lower. A check holds that the engine reads the
columns behind the tile in that one reading and nowhere else, so they move no
company on or off any list.

## After the yearly update

The federal reference figures are for the **2027** rules. When you update the
`RULES` block for a new tax year, those expected values change. Work out the new
answers (or confirm that the differences match the new brackets) and update the
expected numbers in `check-rules.js` before relying on a pass. All other checks
should keep passing unchanged.
