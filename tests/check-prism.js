// Prism: engine check.
// Run after any change to the engine in prism/index.html:   node tests/check-prism.js
// Every check has a hand-worked expected value. Exit code is 1 if anything fails.
// The companies below are invented; no screener data is stored in this repository.
// It also checks that the guide (prism/guide/index.html) names only what is really on the page.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'prism', 'index.html'), 'utf8');
const eng = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const E = new Function(eng + '\nreturn {CONTROLS,FIELDS,VERIFIED,LENS,LISTS,MINING,normHeader,parseCSV,toNumber,toDate,mapTable,derive,strengthOf,annuity,impliedGrowth,bucketOf,laneOf,rankGroup,run,memberships,gradeOf,saleOf,moonRead,doubleRead,stressRead,M_WAYS,Q_MARKS,judge,daysBetween,median,cardStep,cardStats,slipOf,slipState,crowd,changes,dividendOf,SIGNS,KINDS,KIND_OF,kindOf,signNow,signAgo,signsFor,signKeys,monthsBack,trackStep,signSeries,signCompare,readSign,signFromFile,readOwn,ownYearKey,signTally,signsRead,A_TESTS,L_TESTS,gradeLender,RUN_MEASURES,runFig,debtFig,peerKey,peerGroups,standing,rivalsOf,runRead,cashUse,paidOut,ownersRead,cautiousGrowth,needsAt,earnAt,priceLadder,priceStand,forecastRead,P_TESTS,premOf,trendRead,entryRead,putSums,tradeRead,B_MARKS,boringRead,sellsTo,TO_PUBLIC,CYCLICAL,FIN_STD,FIN_FEE};')();
let pass = 0, fail = 0;
const check = (name, actual, expected, tol) => {
  const ok = typeof expected === 'number' ? Math.abs(actual - expected) <= (tol == null ? 1e-6 : tol) : JSON.stringify(actual) === JSON.stringify(expected);
  ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + ': expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
};

console.log('--- Reading a download ---');
check('header: punctuation and case ignored', E.normHeader('Shares Ch. (YoY)'), 'shareschyoy');
check('CSV: quotes, commas and doubled quotes', E.parseCSV('a,b\n"x,1","y ""q"""\n'), [['a', 'b'], ['x,1', 'y "q"']]);
check('CSV: Windows line ends and a blank last line', E.parseCSV('a,b\r\n1,2\r\n\r\n'), [['a', 'b'], ['1', '2']]);
check('CSV: semicolons and a byte-order mark', E.parseCSV('\uFEFFa;b\n1;2'), [['a', 'b'], ['1', '2']]);
check('CSV: empty last cell kept', E.parseCSV('a,b\n1,'), [['a', 'b'], ['1', '']]);
// The case-notes file keeps a note's line breaks inside a quoted cell; the row must not split there.
check('CSV: a line break inside quotes stays in the cell', E.parseCSV('a,b\n"line one\nline two",2\n'), [['a', 'b'], ['line one\nline two', '2']]);
check('number: thousands separators', E.toNumber('1,234'), 1234);
check('number: $5.2B', E.toNumber('$5.2B'), 5.2e9, 1);
check('number: 3.4M', E.toNumber('3.4M'), 3.4e6, 1e-3);
check('number: 12.5% is 0.125', E.toNumber('12.5%'), 0.125);
check('number: dash is unknown', E.toNumber('-'), null);
check('number: n/a is unknown', E.toNumber('n/a'), null);
check('number: text is unknown, never zero', E.toNumber('abc'), null);
// Excel day 25569 is 1970-01-01. 46330 - 25569 = 20761 days = 56 years (20454 days, 14 of them leap days) + 307 days = November 4, 2026
check('date: Excel serial 46330 is 2026-11-04', E.toDate(46330), '2026-11-04');
check('date: text date', E.toDate('2026-11-04'), '2026-11-04');
{ // aliases must not be claimed by two fields
  const seen = {}; let dup = 0, bad = 0;
  E.FIELDS.forEach(f => f.slice(2).forEach(a => { if (seen[a]) dup++; seen[a] = 1; if (a !== E.normHeader(a)) bad++; }));
  check('columns: no header spelling claimed twice', dup, 0); check('columns: spellings are letters and digits only', bad, 0);
}
{ const H = ['Symbol', 'Company Name', 'Sector', 'Industry', 'Market Cap', 'Stock Price', 'FCF Yield', 'Return 1Y', 'Mystery Column'];
  const m = E.mapTable(H, [['abc', 'Abc Co', 'Technology', 'Software - Application', '$5.2B', '10', '6%', '-20%', 'x'], ['', 'blank symbol', '', '', '', '', '', '', ''], ['ABC', 'duplicate', '', '', '', '', '', '', '']]);
  check('map: symbol upper-cased, blank and duplicate rows dropped', m.rows.map(r => r.sym), ['ABC']);
  check('map: market cap read from "$5.2B"', m.rows[0].cap, 5.2e9, 1);
  check('map: "6%" read as 0.06', m.rows[0].fcfy, 0.06);
  check('map: unknown column reported', m.report.unknown, ['Mystery Column']);
  check('map: no Symbol column is an error', !!E.mapTable(['Name'], [['x']]).error, true);
  // percentages written as whole numbers (12 for 12%) are detected for the whole file
  const rows = []; for (let i = 0; i < 40; i++) rows.push(['S' + i, 'Co ' + i, 'Technology', 'Software - Application', 1e9, 10, 4 + i / 10, -30 + i * 2, '']);
  const p = E.mapTable(H, rows);
  check('map: whole-number percentages detected', p.report.percentUnits, true);
  check('map: 4.0 becomes 0.04', p.rows[0].fcfy, 0.04); check('map: -30 becomes -0.30', p.rows[0].ret1y, -0.30);
  const f = E.mapTable(H, rows.map(r => r.slice(0, 6).concat([r[6] / 100, r[7] / 100, ''])));
  check('map: fractions left alone', f.report.percentUnits, false); check('map: 0.04 stays 0.04', f.rows[0].fcfy, 0.04);
}

console.log('--- The provider\'s full download ---');
// The headings of the 125 columns Prism reads, spelled as the provider's full download (336 columns, 2026-11-20) spells
// them. Headings only: the values below are invented.
{ const FULL = ['Symbol', 'Company Name', 'Sector', 'Industry', 'Stock Price', 'Market Cap', 'Avg. Volume', 'Revenue', 'PE Ratio', 'EV/EBITDA',
    'Debt / EBITDA', 'Total Cash', 'Total Debt', 'Net Cash', 'FCF Yield', 'ROIC', 'Rev. Growth', 'FCF Growth', 'Shares Ch. (YoY)', 'Return 1Y',
    'Country', 'Exchange', 'CIK Code', 'Price Date', 'Last Split Date', 'Ent. Value', 'FCF', 'SBC', 'Shares', 'Forward PE', 'EV/FCF', 'PB Ratio',
    'Int. Cov.', 'Z-Score', 'F-Score', 'Analysts', 'Earnings Yield', 'ROIC (5Y)', 'ROE', 'Gross Margin', 'Oper. Margin', 'FCF Margin',
    'Rev. Growth 3Y', 'Rev. Growth 5Y', 'EPS Growth', 'Buyback Yield', '52W High Chg', 'Shares Insiders', 'Short % Float',
    'Profit Years', 'Rev. Growth 10Y', 'Operating CF', 'Net Income', 'ND / EBITDA', 'PE (5Y)', 'PE (10Y)', 'Return 1W', 'Return 1M', '50MA Chg %', 'ATR',
    'Options', 'Next Earnings', 'Rev Gr. Next Y', 'Rev. Growth (Q)', 'OpInc Growth', 'EPS Growth (Q)',
    'Div. Yield', 'Dividend', 'Div. Years', 'Div. Gr. Years', 'FCF Payout', 'Div. Growth', 'Ex-Div Date', 'Payout Freq.',
    'Rev / Employee', 'Empl. Growth', 'FCF / Share', 'GP Growth', 'Asset Turnover', 'Inv. Turnover', 'BV / Share', 'EPS', 'ROE (5Y)', 'Last Report Date', 'Last Earnings',
    'ROA', 'Equity', 'Assets', 'CapEx', 'Investing CF', 'Debt Growth (YoY)', 'Goodwill', '10K Date',
    '52W Low', '52W Low Date', '52W High', '52W High Date', '50 MA', '200 MA', 'Rev Gr. This Y', 'EPS Gr. This Y', 'EPS Gr. Next Y',
    'Tax Rate', 'OpInc Growth (Q)', 'Beta (5Y)', 'Beta (2Y)', 'Beta (1Y)', 'Current Ratio', 'Debt / Equity', 'RSI', 'Return 3M', 'Return 6M',
    'Volume', 'Rel. Volume', 'Low', 'High', '20 MA', 'Change 1W', 'Change 1M', 'Change 3M', 'Change 6M', 'Change 1Y', '% Change', 'Prev. Close', 'Open'];
  // look-alike headings that are also in the download and must not be mistaken for the ones above
  const DECOYS = ['Shares Ch. (QoQ)', 'FCF Growth 3Y', 'EPS Growth 3Y', 'Rev. Growth (QoQ)', 'OpInc Growth 3Y', 'EPS Growth (QoQ)', 'Return 3Y', 'PE (3Y)', 'Short % Shares', 'FCF / EV', 'ND / Equity', '200MA Chg %', 'Rev Gr. Next Q', 'Earnings Date',
    'Div. Growth 3Y', 'Div. Growth 5Y', 'Div. Growth 10Y', 'Payout Ratio', 'Payment Date', 'Last Div.', 'Shareh. Yield',
    'Prof / Employee', 'Empl. Change', 'Employees', 'FCF Growth (Q)', 'GP Growth 3Y', 'GP Growth (Q)', 'WC Turnover', 'TBV / Share', 'EPS Growth (Qtrs)', 'Est. EPS', 'ROA (5Y)', 'Earnings Time',
    'Debt Growth (QoQ)', 'Debt Growth (3Y)', 'Financing CF', 'LT Assets', 'Curr. Assets', 'ND / FCF', 'ROCE', 'TBV',
    '52W Low Chg', 'ATH', 'ATH Date', 'ATL', '150 MA', '50vs200 MA', '20MA Chg %', 'Rev Gr. Next 3Y', 'Rev Gr. This Q', 'EPS Gr. Next 3Y', 'EPS Gr. Next Q', 'EPS Gr. This Q', 'Est. Rev. Growth', 'Est. EPS Growth',
    'Income Tax', 'Tax / Revenue', 'Pretax Margin', 'OpInc Growth 5Y',
    'RSI (W)', 'RSI (M)', 'Quick Ratio', 'Debt / FCF', 'Return YTD', 'Return 5Y', 'Sharpe', 'Short Ratio', 'Pos. Range',
    'Dollar Vol.', 'Float', 'Float (%)', 'Change YTD', 'Change 3Y', 'Change 5Y', 'Change 10Y', '150MA Chg %', 'Gap (%)', 'Afterhr. Price', 'Afterhr. Close', 'Afterhr. Chg%'];
  const row = FULL.map(() => ''), set = (h, v) => { row[FULL.indexOf(h)] = v; };
  set('Symbol', 'zzz.x'); set('Stock Price', '40'); set('Market Cap', '2000000000'); set('FCF Yield', '9.00%'); set('FCF', '100000000'); set('ROIC', '12.50%');
  set('Shares Ch. (YoY)', '-0.21%'); set('CIK Code', '0000123456'); set('Price Date', '2026-11-19'); set('Ent. Value', '2500000000'); set('Int. Cov.', '-4.5');
  set('Z-Score', '2.75'); set('F-Score', '7'); set('52W High Chg', '-10.88%'); set('Short % Float', '0.82%');
  set('Profit Years', '35'); set('50MA Chg %', '-4.18%'); set('Options', 'Yes'); set('Next Earnings', '2027-01-27'); set('ND / EBITDA', '-0.0356');
  set('Div. Yield', '2.50%'); set('Dividend', '1'); set('Div. Years', '12'); set('Div. Gr. Years', '5'); set('FCF Payout', '40.00%'); set('Div. Growth', '-11.80%'); set('Ex-Div Date', '2026-12-01'); set('Payout Freq.', 'Semi-Annual');
  set('Rev / Employee', '250000'); set('Empl. Growth', '2.00%'); set('FCF / Share', '4.125'); set('GP Growth', '-3.50%'); set('Asset Turnover', '0.85'); set('Inv. Turnover', '6.2'); set('BV / Share', '18.75'); set('EPS', '-1.2'); set('ROE (5Y)', '14.00%'); set('Last Report Date', '2026-09-30'); set('Last Earnings', '2026-11-05');
  set('ROA', '1.25%'); set('Equity', '900'); set('Assets', '10000'); set('CapEx', '-200'); set('Investing CF', '-500'); set('Debt Growth (YoY)', '10.00%'); set('Goodwill', '300'); set('10K Date', '2026-02-13');
  set('52W Low', '31.5'); set('52W Low Date', '2026-10-29'); set('52W High', '44.88'); set('52W High Date', '2026-05-14'); set('50 MA', '41.745'); set('200 MA', '38.2'); set('Rev Gr. This Y', '12.50%'); set('EPS Gr. This Y', '145.25%'); set('EPS Gr. Next Y', '-8.75%');
  set('Tax Rate', '-6.50%'); set('OpInc Growth (Q)', '-18.25%');
  set('Beta (5Y)', '2.25'); set('Beta (2Y)', '1.9'); set('Beta (1Y)', '1.6'); set('Current Ratio', '12.5'); set('Debt / Equity', '0.065'); set('RSI', '31.4'); set('Return 3M', '-41.50%'); set('Return 6M', '-52.25%');
  set('Volume', '1250000'); set('Rel. Volume', '0.625'); set('Low', '39.2'); set('High', '41.05'); set('20 MA', '42.31'); set('Change 1W', '-3.25%'); set('Change 1M', '-6.50%'); set('Change 3M', '4.75%'); set('Change 6M', '-12.00%'); set('Change 1Y', '-20.00%');
  set('% Change', '-1.85%'); set('Prev. Close', '40.75'); set('Open', '40.9');
  const m = E.mapTable(FULL.concat(DECOYS), [row.concat(DECOYS.map(() => '99'))]), r = m.rows[0];
  check('full download: every column Prism reads is found', Object.keys(m.report.found).length, E.FIELDS.length);
  check('full download: none missing', m.report.missing, []);
  check('full download: none matched on a guessed spelling', m.report.guessed, []);
  check('full download: look-alike columns are left alone', m.report.unknown, DECOYS);
  check('full download: "12.50%" is 0.125', r.roic, 0.125); check('full download: "-0.21%" is -0.0021', r.sh, -0.0021, 1e-12);
  check('full download: "-10.88%" below the 52-week high', r.dd, -0.1088, 1e-12); check('full download: "0.82%" short interest', r.short, 0.0082, 1e-12);
  check('full download: CIK keeps its leading zeros', r.cik, '0000123456'); check('full download: price date', r.pdate, '2026-11-19');
  check('full download: enterprise value', r.ev, 2.5e9); check('full download: interest cover can be negative', r.cov, -4.5);
  check('full download: Altman score', r.altman, 2.75); check('full download: Piotroski score', r.piotroski, 7);
  check('full download: profit years', r.py, 35); check('full download: "-4.18%" against the 50-day average', r.ma50, -0.0418, 1e-12);
  check('full download: options and the next earnings date', [r.opt, r.earn], ['Yes', '2027-01-27']); check('full download: net debt over EBITDA can be negative', r.ndlev, -0.0356);
  check('full download: percentages carry a % sign, so no whole-number conversion', m.report.percentUnits, false);
  check('full download: the dividend columns', [r.dy, r.div, r.dyrs, r.dgyrs, r.fpay, Math.round(r.dg1 * 1e6) / 1e6, r.exdiv, r.dfreq], [0.025, 1, 12, 5, 0.4, -0.118, '2026-12-01', 'Semi-Annual']);
  check('full download: the columns behind the signs', [r.rpe, r.emplg, r.fcfps, Math.round(r.gpg * 1e6) / 1e6, r.ato, r.invt, r.bvps, r.eps, Math.round(r.roe5 * 1e6) / 1e6, r.lastrep, r.lastearn], [250000, 0.02, 4.125, -0.035, 0.85, 6.2, 18.75, -1.2, 0.14, '2026-09-30', '2026-11-05']);
  check('full download: the columns behind a bank\'s tests and the use of cash', [r.roa, r.equity, r.assets, r.capex, r.invcf, Math.round(r.debtg * 1e6) / 1e6, r.goodwill, r.tenk], [0.0125, 900, 10000, -200, -500, 0.1, 300, '2026-02-13']);
  check('full download: where the price stands and what analysts expect', [r.low52, r.low52d, r.high52, r.high52d, r.ma50v, r.ma200v, Math.round(r.revgt * 1e6) / 1e6, Math.round(r.epsgt * 1e6) / 1e6, Math.round(r.epsgn * 1e6) / 1e6], [31.5, '2026-10-29', 44.88, '2026-05-14', 41.745, 38.2, 0.125, 1.4525, -0.0875]);
  check('full download: the tax rate and the latest quarter\'s operating profit', [Math.round(r.tax * 1e6) / 1e6, Math.round(r.oigq * 1e6) / 1e6], [-0.065, -0.1825]);
  check('full download: the columns of the premium desk', [r.beta5, r.beta2, r.beta1, r.cr, r.de, r.rsi, Math.round(r.ret3m * 1e6) / 1e6, Math.round(r.ret6m * 1e6) / 1e6], [2.25, 1.9, 1.6, 12.5, 0.065, 31.4, -0.415, -0.5225]);
  check('full download: a day\'s trading, its low and high, the 20-day average and the change in the price alone', [r.volt, r.relvol, r.dlow, r.dhigh, r.ma20v].concat([r.chg1w, r.chg1m, r.chg3m, r.chg6m, r.chg1y].map(x => Math.round(x * 1e6) / 1e6)), [1250000, 0.625, 39.2, 41.05, 42.31, -0.0325, -0.065, 0.0475, -0.12, -0.2]);
  check('full download: the change on the day, the close of the day before and the open', [Math.round(r.chgd * 1e6) / 1e6, r.pclose, r.dopen], [-0.0185, 40.75, 40.9]);
  check('the engine reads 125 columns', E.FIELDS.length, 125);
  // a spelling that is only a guess is reported as one: "Ticker" and "Enterprise Value" are not the provider's headings
  check('a guessed spelling is reported', E.mapTable(['Ticker', 'Enterprise Value'], [['x', '5']]).report.guessed, ['sym', 'ev']);
  // The yield is free cash flow over the whole company's market value: 100m / 2,000m = 5%, though the file's column says 9%
  E.derive(r); check('yield: company cash flow over company value', r.fcfy, 0.05); check('yield: the file\'s own figure is kept', r.fcfy_file, 0.09);
  E.derive(r); check('yield: unchanged when worked out again', [r.fcfy, r.fcfy_file], [0.05, 0.09]);
  // the owners' money as a share of everything held: 900 / 10,000
  check('owners\' money over assets is 9%', r.eqa, 0.09);
  // with no free-cash-flow column the file's yield is used: 8% of 1,000 is 80
  const y = {fcfy: 0.08, cap: 1000}; E.derive(y); check('yield only: kept', y.fcfy, 0.08); check('yield only: cash flow is yield x value', y.fcf, 80, 1e-9);
  // with no yield column: 30 / 600 = 5%
  const c = {fcf: 30, cap: 600}; E.derive(c); check('cash flow only: yield is 30 / 600', c.fcfy, 0.05); check('cash flow only: no file figure', c.fcfy_file, null);
}
console.log('--- Financial companies that are fee businesses ---');
// In a mixed financial industry, a company with EBITDA-based figures in the file reports like an ordinary company.
check('lane: a card network with debt over EBITDA given is scored', E.laneOf({sector: 'Financials', industry: 'Credit Services', lev: 0.7}), 'standard');
check('lane: a fund manager with EV over EBITDA given is scored', E.laneOf({sector: 'Financials', industry: 'Asset Management', ev_ebitda: 14}), 'standard');
check('lane: a lender in the same industry, with neither figure, is set aside', E.laneOf({sector: 'Financials', industry: 'Credit Services'}), 'financial');
check('lane: a bank stays set aside even with the figure', E.laneOf({sector: 'Financials', industry: 'Banks - Regional', lev: 2}), 'financial');
check('lane: an insurer stays set aside', E.laneOf({sector: 'Financials', industry: 'Insurance - Life', lev: 2}), 'financial');

console.log('--- The A-list: six tests of the business ---');
// Lines: 15% return on capital over five years and 12% now; 10 profitable years; sales up 4% a year over five and ten years;
// cash from operations at least 80% of profit; share count up at most 2%; net cash, or net debt up to 3 x EBITDA with interest covered 5 times.
{ const C = E.CONTROLS, base = {roic5: 0.20, roic: 0.18, py: 12, revg5: 0.06, revg10: 0.05, ni: 100, ocf: 110, sh: 0, netcash: -50, ndlev: 1, cov: 10};
  const G = o => E.gradeOf(Object.assign({}, base, o), C);
  check('A: a company that passes all six', [G({}).yes, G({}).no, G({}).unk], [6, [], []]);
  check('A: 11% return this year is under the 12% line', G({roic: 0.11}).no, ['returns']);
  check('A: no five-year return in the file is unknown, not a pass', [G({roic5: null}).yes, G({roic5: null}).unk], [5, ['returns']]);
  check('A: nine profitable years is one short', G({py: 9}).no, ['profitable']);
  check('A: 3% growth over ten years fails though five years pass', G({revg10: 0.03}).no, ['grows']);
  check('A: with no ten-year figure, five years decide', G({revg10: null}).yes, 6);
  check('A: cash of 70 on profit of 100 is under 80%', G({ocf: 70}).no, ['cash']);
  check('A: a loss fails the cash test', G({ni: -5}).no, ['cash']);
  check('A: share count up 3% is over the 2% line', G({sh: 0.03}).no, ['shares']);
  check('A: net debt of 3.5 x EBITDA is over 3', G({ndlev: 3.5}).no, ['debt']);
  check('A: more cash than debt passes whatever the ratio says', G({netcash: 10, ndlev: 9}).yes, 6);
  check('A: interest covered 4 times is under 5', G({cov: 4}).no, ['debt']);
  check('A: with no net-debt ratio the plain debt ratio is used', [G({ndlev: null, lev: 2}).yes, G({ndlev: null, lev: 4}).no], [6, ['debt']]);
  check('A: net debt with negative EBITDA fails', G({ndlev: -1}).no, ['debt']);
}
console.log('--- On sale: two of three signs ---');
// P/E at most 75% of its own ten-year average; price implies growth at least 5 points under the record; 25% under the high.
{ const C = E.CONTROLS, base = {pe: 12, pe10: 20, revg5: 0.10, revg10: 0.08, impg: 0.02, dd: -0.30}, Z = o => E.saleOf(Object.assign({}, base, o), C);
  check('sale: P/E 12 against a usual 20, growth 2% against a record of 8%, 30% off the high', [Z({}).own, Z({}).implied, Z({}).high, Z({}).n], [true, true, true, 3]);
  check('sale: P/E 16 is above 75% of 20', Z({pe: 16}).own, false);
  check('sale: implied 4% is not 5 points under a record of 8%', Z({impg: 0.04}).implied, false);
  check('sale: the record is the lower of five and ten years', Z({}).rec, 0.08);
  check('sale: 20% off the high is not enough', [Z({dd: -0.20}).high, Z({dd: -0.20}).n], [false, 2]);
  check('sale: with no ten-year average the five-year one is used (12 against 16)', Z({pe10: null, pe5: 16}).own, true);
  check('sale: a loss-making company has no P/E to compare', Z({pe: null}).own, null);
  // its own past is the lower of the two averages: 14 here, so 12 is not a quarter under it (the line is 10.5)
  check('sale: the lower of the five- and ten-year averages is used', [Z({pe10: 30, pe5: 14}).ownPE, Z({pe10: 30, pe5: 14}).own], [14, false]);
  // an average of 138 comes from a few thin years: it counts as 40, so the line is a P/E of 30
  check('sale: an absurd average counts as 40', [Z({pe10: 138, pe: 31}).ownPE, Z({pe10: 138, pe: 31}).own, Z({pe10: 138, pe: 29}).own], [40, false, true]);
  // with no implied growth worked out yet, it comes from the yields: a cash yield that needs no growth implies 0%
  const y0 = 1 / E.annuity(0, C.exp_r, C.exp_gT, C.exp_N);
  check('sale: implied growth worked out from the cash yield when missing', Z({impg: null, fcfy: y0}).imp, 0, 1e-6);
}
console.log('--- Rising or falling, the put desk, pins ---');
{ const C = E.CONTROLS, mk = o => Object.assign({sym: 'X', scored: true, primary: true, price: 10, pool: 'main', roic5: 0.20, roic: 0.18, py: 12, revg5: 0.06, ni: 100, ocf: 110, sh: 0, netcash: 5, pe: 30, pe10: 30, dd: -0.05, impg: 0.08, blocks: [], lists: [], flags: [], hold: false}, o);
  const J = (o, opt) => { const r = mk(o); E.judge([r], C, Object.assign({today: '2026-11-19'}, opt)); return r; };
  check('trend: under its 50-day average and down over a month is falling', J({ma50: -0.02, ret1m: -0.03}).trend, 'down');
  check('trend: above its 50-day average is rising', J({ma50: 0.01, ret1m: -0.03}).trend, 'up');
  check('trend: under the average but up over the month is neither', J({ma50: -0.02, ret1m: 0.01}).trend, 'flat');
  check('trend: unknown without the figures', J({}).trend, null);
  check('earnings: 2026-11-19 to 2026-12-09 is 20 days', J({earn: '2026-12-09'}).earnIn, 20);
  check('A-list: grade A is on it', [J({}).grade, J({}).alist], ['A', true]);
  check('A-list: the reader can take a company off', J({}, {pins: {X: 'out'}}).alist, false);
  check('A-list: the reader can add a company that fails a test', [J({py: 3}).grade, J({py: 3}).alist, J({py: 3}, {pins: {X: 'in'}}).alist], ['B', false, true]);
  check('A-list: one missed test counts only when that option is on', J({py: 3}, {tierB: true}).alist, true);
  check('A-list: two missed tests never count', [J({py: 3, sh: 0.05}).grade, J({py: 3, sh: 0.05}, {tierB: true}).alist], [null, false]);
  check('put desk: A-list but not on sale and not down is off the desk', J({ret1w: -0.02}).put, false);
  check('put desk: A-list and down 9% in a week is on it', J({ret1w: -0.09}).put, true);
  check('put desk: A-list and on sale is on it', [J({pe: 12, dd: -0.30}).onSale, J({pe: 12, dd: -0.30}).put], [true, true]);
  check('put desk: no listed options keeps it off', J({ret1w: -0.09, opt: 'No'}).put, false);
  check('put desk: not on the A-list keeps it off', J({py: 3, ret1w: -0.09}).put, false);
}
console.log('--- Is the business slipping? ---');
// Signs: the latest quarter's sales growth, or next year's forecast, under half the company's own pace and at least 5 points
// under it; return on capital under 80% of its five-year average; operating profit down more than 5%.
{ const C = E.CONTROLS, base = {revg5: 0.12, revg10: 0.10, revgq: 0.11, revgn: 0.09, roic: 0.19, roic5: 0.20, oig: 0.08}, Z = o => E.slipOf(Object.assign({}, base, o), C);
  check('slip: the pace is the lower of five- and ten-year growth', Z({}).pace, 0.10);
  check('slip: nothing wrong', [Z({}).n, Z({}).known, E.slipState(Z({}))], [0, 4, 'steady']);
  // pace 10%: half is 5%, five points under is 5%, so the line is 5%
  check('slip: 4% in the latest quarter against a 10% pace is a sign', Z({revgq: 0.04}).s.growth, true);
  check('slip: 6% is not', Z({revgq: 0.06}).s.growth, false);
  // pace 20%: half is 10%, five points under is 15%: the line is the lower, 10%
  check('slip: against a 20% pace, 12% is fine and 9% is a sign', [Z({revg5: 0.20, revg10: null, revgq: 0.12}).s.growth, Z({revg5: 0.20, revg10: null, revgq: 0.09}).s.growth], [false, true]);
  // pace 4%: half is 2%, five points under is -1%: only shrinking sales count
  check('slip: a slow grower is flagged only when sales shrink', [Z({revg5: 0.04, revg10: 0.04, revgq: 0}).s.growth, Z({revg5: 0.04, revg10: 0.04, revgq: -0.02}).s.growth], [false, true]);
  check('slip: return of 15% against a five-year 20% is under 80% of it', [Z({roic: 0.15}).s.returns, Z({roic: 0.17}).s.returns], [true, false]);
  check('slip: a 3% forecast against a 10% pace is a sign', Z({revgn: 0.03}).s.forecast, true);
  check('slip: operating profit down 6% is a sign, down 4% is not', [Z({oig: -0.06}).s.profit, Z({oig: -0.04}).s.profit], [true, false]);
  check('slip: without operating profit, quarterly earnings per share stand in', [Z({oig: null, epsgq: -0.10}).s.profit, Z({oig: null}).s.profit], [true, null]);
  check('slip: two signs is slipping', [Z({revgq: 0.04, revgn: 0.03}).n, E.slipState(Z({revgq: 0.04, revgn: 0.03}))], [2, 'slipping']);
  check('slip: one sign is one weak spot', E.slipState(Z({roic: 0.15})), 'one');
  check('slip: too little to judge says nothing', [Z({revgq: null, revgn: null}).known, E.slipState(Z({revgq: null, revgn: null}))], [2, null]);
}
console.log('--- One worry, many names; what changed ---');
{ const C = E.CONTROLS, mk = (sec, ind) => ({sector: sec, industry: ind});
  const ten = [mk('Technology', 'Software - Application'), mk('Technology', 'Software - Application'), mk('Technology', 'Software - Application'), mk('Technology', 'Semiconductors'),
    mk('Healthcare', 'Medical Devices'), mk('Healthcare', 'Medical Devices'), mk('Healthcare', 'Biotechnology'), mk('Industrials', 'Railroads'), mk('Industrials', 'Railroads'), mk('Industrials', 'Airlines')];
  check('crowd: four of ten in one sector, three of them one industry', E.crowd(ten, C), {sector: 'Technology', count: 4, of: 10, inds: [['Software - Application', 3]]});
  check('crowd: three in a sector is under the minimum of four', E.crowd(ten.slice(1), C), null);
  check('crowd: four of twenty is under the 30% share', E.crowd(ten.concat(Array.from({length: 10}, (_, i) => mk('Sector ' + i, 'x'))), C), null);
  check('crowd: an empty list', E.crowd([], C), null);
  check('changes: who joined and who left, only for lists both files have', E.changes({x: ['A', 'B'], y: ['C']}, {x: ['B', 'D'], z: ['E']}), {x: {in: ['D'], out: ['A']}});
  check('changes: nothing to compare without an earlier file', E.changes(null, {x: ['A']}), {});
  const row = o => Object.assign({sym: 'S', scored: true, pool: 'main', hold: false, blocks: [], lists: [], g: {}}, o);
  const m = E.memberships([row({sym: 'S1', slipping: 'slipping'}), row({sym: 'S2', slipping: 'one'}), row({sym: 'U1', ceiling: 50, price: 40}), row({sym: 'U2', ceiling: 50, price: 60})], []);
  check('members: slipping companies and those under their ceiling are remembered', [m.slip, m.under], [['S1'], ['U1']]);
}

console.log('--- Moonshots ---');
// A share that could multiply. Four tests every company must pass, and sales enough for a growth figure to mean
// something; then six ways in. An invented company that passes the tests: worth $2 billion, $20 a share and 500,000
// shares a day ($10 million changing hands), sales of $200 million, 100 more cash than debt, cash of 300 against 50
// spent beyond its income in a year (six years), share count up 3%.
{ const C = E.CONTROLS, base = {scored: true, hold: false, cap: 2e9, price: 20, vol: 5e5, rev: 2e8, netcash: 1e8, cash: 3e8, fcf: -5e7, sh: 0.03, industry: 'Auto Parts'};
  const R = o => E.moonRead(Object.assign({}, base, o), C), t = (k, o) => R(o).t[k], w = (k, o) => R(o).w[k], r6q = v => v == null ? v : Math.round(v * 1e6) / 1e6;
  check('moon: there are six ways in', E.M_WAYS, ['grow', 'turn', 'fall', 'run', 'bet', 'quiet']);
  check('moon: the invented company passes the four tests, has sales enough, and its cash lasts six years', [R({}).t, R({}).runway], [{size: true, trade: true, last: true, shares: true, sales: true}, 6]);
  check('moon: with the marks of no way, it is on no list', [R({}).on, R({}).w.grow], [[], null]);
  // the tests, each at its mark
  check('size: $20 billion is in and a dollar more is out; a company Prism does not score, or one with a data warning, is out', [t('size', {cap: 2e10}), t('size', {cap: 2e10 + 1}), t('size', {scored: false}), t('size', {hold: true})], [true, false, false, false]);
  // the moonshot lists have a floor of their own, $100 million, under the smallest size Prism asks the five questions
  check('size: $100 million is in and a dollar less is out', [t('size', {cap: 1e8}), t('size', {cap: 1e8 - 1})], [true, false]);
  check('size: a company set aside for its size alone counts; one set aside for any other reason does not', [t('size', {scored: false, aside: 'micro', cap: 2e8}), t('size', {scored: false, aside: 'financial', cap: 2e8}), t('size', {scored: false, aside: 'class', cap: 2e8}), t('size', {scored: false, aside: 'micro', cap: 2e8, hold: true})], [true, false, false, false]);
  check('trade: $1 a share and $1 million a day pass; 99 cents, or a dollar less a day, do not; no volume, no answer', [t('trade', {price: 1, vol: 1e6}), t('trade', {price: 0.99, vol: 2e6}), t('trade', {price: 2, vol: 499999}), t('trade', {vol: null})], [true, false, false, null]);
  // cash of 100 against 50 a year is exactly two years; 99.9 is a little under
  check('last: two years of cash pass, a little under does not', [t('last', {cash: 1e8}), R({cash: 1e8}).runway, t('last', {cash: 9.99e7})], [true, 2, false]);
  check('last: a company with spare cash coming in passes even with more debt than cash, and is marked 99', [t('last', {fcf: 1e7, netcash: -5e8}), R({fcf: 1e7}).runway], [true, 99]);
  check('last: spending more than it takes in, with more debt than cash, fails however much cash it holds', [t('last', {netcash: -1, cash: 1e9}), R({netcash: -1, cash: 1e9}).runway], [false, 20]);
  check('last: with no cash-flow figure the file cannot say', [t('last', {fcf: null}), t('last', {fcf: null, netcash: null}), t('last', {cash: null})], [null, null, null]);
  check('shares: 10% more shares pass, 11% do not, and no figure is no answer', [t('shares', {sh: 0.10}), t('shares', {sh: 0.11}), t('shares', {sh: null})], [true, false, null]);
  check('sales: $25 million pass, $24 million do not', [t('sales', {rev: 2.5e7}), t('sales', {rev: 2.4e7}), t('sales', {rev: null})], [true, false, null]);

  // growing fast: sales up 20% in the latest quarter, 15% expected next year, gross margin 30%
  const G = {revgq: 0.35, revgn: 0.25, gm: 0.60};
  check('grow: at the three marks it passes', [w('grow', {revgq: 0.20, revgn: 0.15, gm: 0.30}), R(G).on], [true, ['grow']]);
  check('grow: a point under any mark fails', [w('grow', {revgq: 0.19, revgn: 0.25, gm: 0.60}), w('grow', {revgq: 0.35, revgn: 0.14, gm: 0.60}), w('grow', {revgq: 0.35, revgn: 0.25, gm: 0.29})], [false, false, false]);
  check('grow: no forecast in the file is no answer, and no answer is not a pass', [w('grow', Object.assign({}, G, {revgn: null})), R(Object.assign({}, G, {revgn: null})).on], [null, []]);
  check('grow: the marks are not enough if a test fails', [R(Object.assign({}, G, {sh: 0.15})).w.grow, R(Object.assign({}, G, {sh: 0.15})).on, R(Object.assign({}, G, {rev: 1e7})).on, R(Object.assign({}, G, {cash: 5e7})).on, R(Object.assign({}, G, {hold: true})).on], [true, [], [], [], []]);

  // turning the corner: gross margin 30%, an operating margin of -20% to 10%, and one of three signs
  const U = {gm: 0.45, om: 0.04};
  const turn = o => { const x = R(Object.assign({}, U, o)); return [x.w.turn, x.sign, x.arm.turn]; };
  check('turn: operating profit up 25% in the quarter and over the year is a sign', turn({oigq: 0.25, oig: 0.25, gpg: 0.02, revg: 0.02, py: 6, ni: 5}), [true, 'profit', 'profit']);
  check('turn: the quarter alone is not', turn({oigq: 0.60, oig: 0.24, gpg: 0.02, revg: 0.02, py: 6, ni: 5}), [false, null, null]);
  // gross profit up 15% on sales up 5% is 10 points ahead; 14% is 9
  check('turn: gross profit 10 points ahead of sales is a sign, 9 is not', [turn({oigq: 0, oig: 0, gpg: 0.15, revg: 0.05, py: 6, ni: 5}), turn({oigq: 0, oig: 0, gpg: 0.14, revg: 0.05, py: 6, ni: 5})], [[true, 'gross', 'gross'], [false, null, null]]);
  check('turn: gross profit that shrinks less than sales is no sign', turn({oigq: 0, oig: 0, gpg: -0.02, revg: -0.30, py: 6, ni: 5}), [false, null, null]);
  check('turn: a first profitable year is a sign, a second is not, and a loss is not', [turn({oigq: 0, oig: 0, gpg: 0, revg: 0, py: 1, ni: 5}), turn({oigq: 0, oig: 0, gpg: 0, revg: 0, py: 2, ni: 5}), turn({oigq: 0, oig: 0, gpg: 0, revg: 0, py: 1, ni: -5})], [[true, 'first', 'first'], [false, null, null], [false, null, null]]);
  check('turn: the margin must be thin: 10% and -20% are in, 11% and -21% are out', ['0.10', '0.11', '-0.20', '-0.21'].map(v => turn({om: +v, py: 1, ni: 5, oigq: 0, oig: 0, gpg: 0, revg: 0})[0]), [true, false, true, false]);
  check('turn: a sign with a margin that is no longer thin is still named, and is not a pass', turn({om: 0.30, py: 1, ni: 5, oigq: 0, oig: 0, gpg: 0, revg: 0}), [false, 'first', null]);
  check('turn: with no figures for the signs the file cannot say', turn({ni: null}), [null, null, null]);

  // fallen by half, still growing
  const fall = o => { const x = R(o); return [x.w.fall, x.arm.fall]; };
  check('fall: 50% under its high with sales up 20% passes; 49% under does not', [fall({dd: -0.50, revg: 0.20}), fall({dd: -0.49, revg: 0.20})], [[true, 'grew'], [false, null]]);
  check('fall: slower sales pass only with spare cash coming in and 10% expected', [fall({dd: -0.60, revg: 0.05, fcf: 1e7, revgn: 0.10}), fall({dd: -0.60, revg: 0.05, fcf: -1e7, revgn: 0.10}), fall({dd: -0.60, revg: 0.05, fcf: 1e7, revgn: 0.09})], [[true, 'earns'], [false, null], [false, null]]);
  check('fall: no high in the file is no answer', fall({dd: null, revg: 0.5}), [null, null]);

  // running
  check('run: up 20% in a month and 30% in three with sales up 20% passes; a point under any does not', [w('run', {ret1m: 0.20, ret3m: 0.30, revgq: 0.20}), w('run', {ret1m: 0.19, ret3m: 0.30, revgq: 0.20}), w('run', {ret1m: 0.20, ret3m: 0.29, revgq: 0.20}), w('run', {ret1m: 0.20, ret3m: 0.30, revgq: 0.19}), w('run', {ret1m: 0.20, revgq: 0.20})], [true, false, false, false, null]);

  // a funded long shot: spending, more cash than debt, two years of cash, share count up at most 25%, and a big move
  const bet = o => { const x = R(Object.assign({cash: 1e8, sh: 0.25, ret3m: 0.25, dd: -0.10, ni: -4e7}, o)); return [x.w.bet, x.arm.bet, x.on]; };
  check('bet: at every mark it passes, and it is on the list by that way alone', bet({}), [true, 'up', ['bet']]);
  check('bet: half under its high will do in place of the rise', bet({ret3m: 0, dd: -0.50}), [true, 'down', ['bet']]);
  check('bet: no big move, no long shot', bet({ret3m: 0.24, dd: -0.49})[0], false);
  check('bet: 26% more shares, under two years of cash, more debt than cash, or a company that earns its own cash: each fails', [bet({sh: 0.26})[0], bet({cash: 9e7})[0], bet({netcash: 0})[0], bet({fcf: 1})[0]], [false, false, false, false]);
  check('bet: a profitable company whose spare cash dipped below nothing is no long shot, and no profit figure is no answer', [bet({ni: 1})[0], bet({ni: 0})[0], bet({ni: null})[0]], [false, false, null]);
  check('bet: it needs no sales, but it must still be of a size and trade enough', [bet({rev: null})[2], bet({rev: 0})[2], bet({vol: 100})[2], bet({cap: 3e10})[2]], [['bet'], ['bet'], [], []]);
  check('moon: a company can come in several ways, in the order of the list', R(Object.assign({}, G, {dd: -0.55, revg: 0.40, ret1m: 0.30, ret3m: 0.50, ni: -1e7})).on, ['grow', 'fall', 'run', 'bet']);
  // sales "up 5,000%" mean next to none a year before: a growth figure above 300% counts in no way
  check('moon: growth of 300% counts, growth past belief does not, in any way', [w('grow', {revgq: 3, revgn: 0.25, gm: 0.60}), w('grow', {revgq: 3.01, revgn: 0.25, gm: 0.60}), w('run', {ret1m: 0.3, ret3m: 0.5, revgq: 50}), R({dd: -0.6, revg: 9}).w.fall, R({dd: -0.6, revg: 3}).w.fall], [true, false, false, false, true]);
  check('moon: an industry of single events is marked', [R({industry: 'Biotechnology'}).event, R({}).event], [true, false]);

  // growing quietly: a small, profitable, steady grower that few analysts follow. Nine marks, each at its edge here:
  // worth $5 billion or less, sales up 10%, profit per share up 15%, an operating margin no more than half a point
  // lower than a year before, spare cash coming in, a 15% return on capital, more cash than debt or debt of no more
  // than twice EBITDA, a share count up 2% at most, and five analysts or fewer.
  const Q = {fcf: 4e7, sh: 0.02, revg: 0.10, epsg: 0.15, om: 0.12, oig: 0.10, roic: 0.15, analysts: 5}, qw = o => w('quiet', Object.assign({}, Q, o));
  check('quiet: there are nine marks', E.Q_MARKS, ['small', 'sales', 'profit', 'margin', 'cash', 'returns', 'debt', 'shares', 'few']);
  check('quiet: at every mark it passes, and it is on the list by that way alone', [qw({}), R(Q).on, Object.keys(R(Q).q)], [true, ['quiet'], E.Q_MARKS]);
  check('quiet: a step past any mark fails', [qw({cap: 5e9 + 1}), qw({revg: 0.09}), qw({epsg: 0.14}), qw({fcf: 0}), qw({roic: 0.14}), qw({sh: 0.03}), qw({analysts: 6})], [false, false, false, false, false, false, false]);
  check('quiet: and the mark it fails is the one named', [['small', {cap: 5e9 + 1}], ['sales', {revg: 0.09}], ['profit', {epsg: 0.14}], ['cash', {fcf: 0}], ['returns', {roic: 0.14}], ['shares', {sh: 0.03}], ['few', {analysts: 6}]].map(([k, o]) => E.Q_MARKS.filter(m => R(Object.assign({}, Q, o)).q[m] !== true).join()), ['small', 'sales', 'profit', 'cash', 'returns', 'shares', 'few']);
  // the margin a year before: today's 20%, times sales growth over profit growth. Sales +12% and operating profit
  // +10%: 0.20 x 1.12 / 1.10 = 20.36%, a third of a point higher, which is allowed. Sales +14%: 20.73%, which is not.
  check('quiet: the margin a year before is worked out from the two growth figures', [r6q(R(Object.assign({}, Q, {om: 0.20, revg: 0.12})).omAgo), r6q(R(Object.assign({}, Q, {om: 0.20, revg: 0.14})).omAgo)], [0.203636, 0.207273]);
  check('quiet: a margin a third of a point lower passes, three quarters of a point lower does not, and a higher one passes', [qw({om: 0.20, revg: 0.12}), qw({om: 0.20, revg: 0.14}), qw({om: 0.20, oig: 0.40})], [true, false, true]);
  check('quiet: a loss that turned into a profit gives no margin to compare, so no answer', [qw({oig: null}), qw({oig: -1.5}), R(Object.assign({}, Q, {oig: null})).on], [null, null, []]);
  check('quiet: more cash than debt passes; so does debt up to twice EBITDA; more does not; a loss before interest does not', [qw({netcash: 0}), qw({netcash: -1, ndlev: 2}), qw({netcash: -1, ndlev: 2.1}), qw({netcash: -1, ndlev: -3}), qw({netcash: null, lev: 1.5}), qw({netcash: -1})], [true, true, false, false, true, null]);
  // a blank where the file has the column means that nobody follows the company; a file without the column cannot say
  const qf = file => E.moonRead(Object.assign({}, base, Q, {analysts: null}), C, file);
  check('quiet: no analyst at all counts as few; a file without the column cannot say, and that is not a pass', [qf({analysts: true}).w.quiet, qf({analysts: true}).on, qf({analysts: false}).w.quiet, qf({analysts: false}).on], [true, ['quiet'], null, []]);
  check('quiet: with no figure for profit per share the file cannot say', [qw({epsg: null}), R(Object.assign({}, Q, {epsg: null})).on], [null, []]);
  check('quiet: growth past belief does not count here either', [qw({revg: 3.5}), qw({epsg: 3.01}), qw({epsg: 3})], [false, false, true]);
  check('quiet: the four tests and the sales still apply', [R(Object.assign({}, Q, {rev: 1e7})).on, R(Object.assign({}, Q, {vol: 100})).on, R(Object.assign({}, Q, {cap: 9e7})).on, R(Object.assign({}, Q, {hold: true})).on], [[], [], [], []]);
  check('quiet: a company can grow quietly and be on another way too', R(Object.assign({}, Q, G)).on, ['grow', 'quiet']);

  // If things go worse. The invented company holds 300 and spends 50 a year more than it takes in: six years at that
  // rate, four at one and a half times the spending (75 a year), three at twice (100). Two more years of today's
  // spending is 100: 5% of its $2 billion market value, and 6.67% if the new shares go at a quarter under the price.
  { const S0 = E.stressRead(base, C);
    check('worse: what it spends beyond its income, and the years its cash lasts at one, one and a half and two times that', [S0.burn, S0.y1, S0.y15, S0.y2], [5e7, 6, 4, 3]);
    check('worse: the first figure is the same sum as the test of cash to last', S0.y1, R({}).runway);
    check('worse: two more years of that spending, and what raising it would add to the share count', [S0.need, S0.add, r6q(S0.addLow)], [1e8, 0.05, 0.066667]);
    check('worse: no such sum for a company that earns its own cash, breaks even, or whose cash or cash flow the file lacks', [E.stressRead(Object.assign({}, base, {fcf: 1e7}), C), E.stressRead(Object.assign({}, base, {fcf: 0}), C), E.stressRead(Object.assign({}, base, {cash: null}), C), E.stressRead(Object.assign({}, base, {fcf: null}), C)], [null, null, null, null]);
    check('worse: with no market value the years are still given, and the new shares are not', [E.stressRead(Object.assign({}, base, {cap: null}), C).y2, E.stressRead(Object.assign({}, base, {cap: null}), C).add], [3, null]); }

  // What a double would take. An invented company worth $1.2 billion on sales of $300 million: the market pays $4
  // for each dollar of sales. Its share count grows 4% a year. Sales grew 60% and are expected to grow 25%: its pace
  // is 25%. Over three years: new shares 1.04^3 = 1.124864; sales 1.25^3 = 1.953125.
  const D = (o, y) => E.doubleRead(Object.assign({cap: 1.2e9, rev: 3e8, sh: 0.04, revg: 0.60, revgn: 0.25, ni: -1.5e7}, o), C, y), r6 = v => v == null ? v : Math.round(v * 1e6) / 1e6, d = D({});
  check('double: three years by default; $4 for a dollar of sales; pace the lower of the two; it loses 5% of its sales', [d.years, d.ps, d.pace, d.dil, d.keeps, d.noSales], [3, 4, 0.25, 0.04, -0.05, false]);
  // twice $1.2 billion times 1.124864
  check('double: the whole company must be worth $2.70 billion', Math.round(d.rows[0].worth), 2699673600);
  // 2^(1/3) x 1.04 - 1 = 31.03%; 3^(1/3) x 1.04 - 1 = 49.99%; 5^(1/3) x 1.04 - 1 = 77.84%; 10^(1/3) x 1.04 - 1 = 124.06%
  check('double: the sales growth that would do it alone, for 2, 3, 5 and 10 times', d.rows.map(x => r6(x.grow)), [0.310318, 0.49994, 0.778375, 1.240612]);
  // 2 x 1.124864 / 1.953125 = 1.151861 times today's $4, which is $4.61; 10 times needs 5.759304
  check('double: what a dollar of sales must fetch at its own pace', [d.rows.map(x => r6(x.psx)), r6(d.rows[0].ps)], [[1.151861, 1.727791, 2.879652, 5.759304], 4.607443]);
  // $4.607 for a dollar of sales, at 25 times profit, is 18.43 cents of profit in each dollar; tenfold needs 92 cents
  check('double: what it must keep of its sales, at 25 times profit', [r6(d.rows[0].keep), r6(d.rows[3].keep)], [0.184298, 0.921489]);
  check('double: its own pace of 25% is short of the 31.03% needed', d.covered, false);
  // half of 1.953125 / 1.124864
  check('double: if the market paid half as much, the share would stand at 86.8% of today\'s price', r6(d.half), 0.86816);
  check('double: a pace of 32% covers it', [D({revgn: 0.32}).covered, D({revgn: 0.32}).rows[0].psx < 1], [true, true]);
  check('double: with no new shares it takes 25.99% a year over three years and 14.87% over five', [r6(D({sh: 0}).rows[0].grow), r6(D({sh: 0}, 5).rows[0].grow), D({sh: 0}, 5).years], [0.259921, 0.148698, 5]);
  // 2^(1/3) x 0.95 - 1
  check('double: buybacks lower the figure', r6(D({sh: -0.05}).rows[0].grow), 0.196925);
  check('double: a forecast can lower the pace and cannot raise it', [D({revg: 0.20, revgn: 0.60}).pace, D({revg: 0.60, revgn: 0.20}).pace, D({revg: 0.35, revgn: null}).pace, D({revg: null}).pace, D({revg: null, revgn: null}).pace], [0.20, 0.20, 0.35, 0.25, null]);
  check('double: the pace is held to 40%, however fast the past year', [D({revg: 0.90, revgn: 0.80}).pace, D({revg: 0.5, revgn: null}).pace], [0.40, 0.40]);
  check('double: with no pace only the first column is worked', [D({revg: null, revgn: null}).rows[0].psx, r6(D({revg: null, revgn: null}).rows[0].grow), D({revg: null, revgn: null}).covered, D({revg: null, revgn: null}).half], [null, 0.310318, null, null]);
  check('double: sales too small to hang a sum on, yet the new shares still count', [D({rev: 1e7}).noSales, D({rev: 1e7}).ps, D({rev: 1e7}).rows[0].grow, Math.round(D({rev: 1e7}).rows[0].worth)], [true, null, null, 2699673600]);
  check('double: no figure for the share count is said, and counted as none', [D({sh: null}).dil, r6(D({sh: null}).rows[0].grow)], [null, 0.259921]);
  // twice $1.2 billion, times 2 x 2 x 2
  check('double: a share count that tripled is counted as doubling each year', [D({sh: 2}).dil, r6(D({sh: 2}).rows[0].worth / 1e9)], [1, 19.2]);
  check('double: no market value, no sums', D({cap: null}).rows, []);
  // $2.70 billion at 25 times profit is $108 million a year; today it loses $15 million
  check('double: the profit a year that the new worth would need, at 25 times profit', [Math.round(d.rows[0].profit), Math.round(d.rows[3].profit)], [107986944, 539934720]);
  // with half as many shares again, each share doubles only if the whole company triples: $3.6 billion, which
  // sales alone would reach in three years at 3^(1/3) - 1 = 44.22% a year
  check('double: with half as many shares again the company must triple', [d.more.by, d.more.worth, r6(d.more.grow)], [0.5, 3.6e9, 0.44225]);
  // 15% more shares a year is already 52% more over three years (1.15^3 = 1.520875)
  check('double: that line is left out where the past year\'s rate already adds as many', [D({sh: 0.15}).more, D({sh: 0.14}).more === null], [null, false]);
  check('double: too few sales for a sum on sales, and the worth is still given', [D({rev: 1e7}).more.grow, D({rev: 1e7}).more.worth, Math.round(D({rev: 1e7}).rows[0].profit)], [null, 3.6e9, 107986944]);
}
console.log('--- The scorecard ---');
check('days: 2026-11-10 to 2026-12-10 is 30', E.daysBetween('2026-11-10', '2026-12-10'), 30);
check('median of 3, 1, 2', E.median([3, 1, 2]), 2); check('median of 1, 2, 3, 10', E.median([1, 2, 3, 10]), 2.5); check('median of nothing', E.median([]), null);
{ // 25 large companies at $10 on day one. Thirty days later C0 is $12, C1 is $9 and the other 23 are $11.
  const day = (px, extra) => Array.from({length: 25}, (_, i) => Object.assign({sym: 'C' + i, scored: true, pool: 'main', price: px(i)}, (extra || {})['C' + i]));
  const d1 = day(() => 10), d2px = i => i === 0 ? 12 : i === 1 ? 9 : 11, d2 = day(d2px);
  let card = E.cardStep(null, '2026-11-10', d1, {x: ['C0', 'C1']});
  check('card: the index starts at 100', card.idx, [['2026-11-10', 100, 0]]);
  check('card: the entry price is remembered', card.ent.x, {C0: ['2026-11-10', 10], C1: ['2026-11-10', 10]});
  check('card: nothing to report after one file', E.cardStats(card, d1), null);
  const c2 = E.cardStep(card, '2026-12-10', d2, {x: ['C0', 'C1', 'C2']});
  // the typical company: the median of 25 changes, 23 of which are +10%
  check('card: the typical company rose 10%, so the index is 110', c2.idx[1][1], 110, 1e-9); check('card: same run of the index', [c2.idx[1][0], c2.idx[1][2]], ['2026-12-10', 0]);
  check('card: a company joining later is entered at that day\'s price', c2.ent.x.C2, ['2026-12-10', 11]);
  check('card: the first card is left untouched', [card.idx.length, Object.keys(card.ent.x).length], [1, 2]);
  const st = E.cardStats(c2, d2).lists.x;
  // C0 +20% and C1 -10%: median +5%. Against +10% for the typical company: +10 and -20 points, median -5. One of two ahead.
  check('card: two measured, the newcomer not yet', [st.n, st.dropped], [2, 0]);
  check('card: median change since joining is +5%', st.ret, 0.05, 1e-9); check('card: the typical company over the same days: +10%', st.bench, 0.10, 1e-9);
  check('card: behind by 5 points', st.excess, -0.05, 1e-9); check('card: one of two ahead', st.ahead, 0.5); check('card: thirty days', st.days, 30);
  check('card: the same file again changes nothing', E.cardStep(c2, '2026-12-10', d2, {x: ['C5']}).idx.length, 2);
  check('card: an older file changes nothing', E.cardStep(c2, '2026-11-01', d1, {x: ['C5']}).ent.x.C5, undefined);
  // a share split after joining makes the two prices incomparable: the company is dropped from the count
  const sp = day(d2px, {C0: {split: '2026-12-01'}}), cs = E.cardStep(card, '2026-12-10', sp, {x: []});
  check('card: a split since joining drops the company', [E.cardStats(cs, sp).lists.x.n, E.cardStats(cs, sp).lists.x.dropped], [1, 1]);
  check('card: an older split does not', E.cardStats(E.cardStep(card, '2026-12-10', day(d2px, {C0: {split: '2020-01-01'}}), {x: []}), d2).lists.x.n, 2);
  const gone = d2.filter(r => r.sym !== 'C1');
  check('card: a company that left the file is dropped', [E.cardStats(E.cardStep(card, '2026-12-10', gone, {x: []}), gone).lists.x.n, E.cardStats(E.cardStep(card, '2026-12-10', gone, {x: []}), gone).lists.x.dropped], [1, 1]);
  // with too few companies to compare, the typical company can't be carried forward: no comparison is claimed
  const few = d2.slice(0, 10), cf = E.cardStep(card, '2026-12-10', few, {x: []}), sf = E.cardStats(cf, few).lists.x;
  check('card: too few companies starts a new run of the index', cf.idx[1][2], 1); check('card: and no comparison is made across it', [sf.n, sf.bench, sf.excess], [2, null, null]);
}
console.log('--- Membership of the newer lists ---');
{ const row = o => Object.assign({sym: 'S', scored: true, pool: 'main', hold: false, blocks: [], lists: [], g: {Q: true, V: true, S: true, P: true, T: true}}, o);
  const m = E.memberships([row({sym: 'A1', alist: true}), row({sym: 'A2', alist: true, onSale: true, put: true}), row({sym: 'M1', moon: true, pool: 'small'}), row({sym: 'H1', alist: true, hold: true}), row({sym: 'S1', alist: true, pool: 'ext'}), row({sym: 'B1', alist: true, blocks: ['burn']})], ['Q', 'V', 'S', 'P', 'T']);
  check('members: the A-list keeps large companies without data warnings, blocked or not', m.A, ['A1', 'A2', 'B1']);
  check('members: on sale and put desk', [m.sale, m.put], [['A2'], ['A2']]);
  check('members: a moonshot can be small', m.moon, ['M1']);
  check('members: the all-five list still leaves out blocked companies', m.all, ['A1', 'A2']);
}

console.log('--- Strong enough to wait: interest cover ---');
// Limits: debt up to 3 x EBITDA, share count up to +3%, and with net debt, profit must cover interest 3 times.
{ const C = E.CONTROLS, S = o => E.strengthOf(Object.assign({netcash: -100, lev: 2, sh: 0}, o), C, C.s_lev).ok;
  check('cover 5 times with net debt: yes', S({cov: 5}), true);
  check('cover 2 times with net debt: no', S({cov: 2}), false);
  check('negative cover (an operating loss) with net debt: no', S({cov: -2}), false);
  check('cover unknown: judged on debt and share count alone', S({}), true);
  check('negative cover but more cash than debt: yes', S({cov: -2, netcash: 50}), true);
}

console.log('--- What the price implies ---');
// value of 1 growing at g for 10 years then 2.5% for ever, discounted at r
// g=0, r=10%: (1-1.1^-10)/0.1 = 6.144567, plus 1.1^-10 x 1.025/0.075 = 5.269092  ->  11.413659
check('annuity: no growth at 10%', E.annuity(0, 0.10, 0.025, 10), 11.413659, 1e-5);
// g=10%, r=10%: ten payments of 1, plus 1.025/0.075 = 13.666667  ->  23.666667
check('annuity: 10% growth at 10%', E.annuity(0.10, 0.10, 0.025, 10), 23.666667, 1e-5);
// g=6%, r=12%: q = 1.06/1.12 = 0.946429; sum = 7.479969; q^10 x 1.025/0.095 = 6.221274  ->  13.701243
check('annuity: 6% growth at 12%', E.annuity(0.06, 0.12, 0.025, 10), 13.701243, 1e-5);
const C = E.CONTROLS;
check('implied growth: yield 8.7614% needs none', E.impliedGrowth(1 / 11.413659, C), 0, 1e-5);
check('implied growth: yield 4.2254% needs 10% a year', E.impliedGrowth(1 / 23.666667, C), 0.10, 1e-5);
check('implied growth: capped at 40%', E.impliedGrowth(0.001, C), 0.40);
check('implied growth: floored at -15%', E.impliedGrowth(0.5, C), -0.15);
check('implied growth: no positive yield, no answer', E.impliedGrowth(-0.02, C), null);
check('bucket: -1% is decline', E.bucketOf(-0.01, C), 'decline'); check('bucket: 3% is stagnation', E.bucketOf(0.03, C), 'stagnation');
check('bucket: 8% is moderate', E.bucketOf(0.08, C), 'moderate'); check('bucket: 15% is high', E.bucketOf(0.15, C), 'high'); check('bucket: 25% is perfection', E.bucketOf(0.25, C), 'perfection');

console.log('--- Ranking and routing ---');
{ const g = [{x: 1, pc: {}}, {x: 2, pc: {}}, {x: 2, pc: {}}, {x: 4, pc: {}}, {x: null, pc: {}}];
  E.rankGroup(g, 'x', false);
  // four known values: 1 -> (0+0.5)/4 = 12.5; the two 2s share (1+1)/4 = 50; 4 -> (3+0.5)/4 = 87.5; unknown gets no rank
  check('rank: ties share the middle rank', g.map(r => r.pc.x === undefined ? null : r.pc.x), [12.5, 50, 50, 87.5, null]);
  E.rankGroup(g, 'x', true); check('rank: lower-is-better reverses', g.slice(0, 4).map(r => r.pc.x), [87.5, 50, 50, 12.5]);
}
const lane = (sector, industry, extra) => E.laneOf(Object.assign({sym: 'T', sector, industry}, extra || {}), null, null);
check('lane: bank is set aside as financial', lane('Financials', 'Banks - Regional'), 'financial');
check('lane: insurance broker is scored', lane('Financials', 'Insurance Brokers'), 'standard');
check('lane: REIT is property', lane('Real Estate', 'REIT - Retail'), 'property');
check('lane: shell company', lane('Financials', 'Shell Companies'), 'shell');
check('lane: health insurer is financial', lane('Healthcare', 'Healthcare Plans'), 'financial');
check('lane: software is standard', lane('Technology', 'Software - Application'), 'standard');
check('lane: no sector or industry', lane(null, null), 'unknown');
check('lane: industry left out by the user', E.laneOf({sym: 'T', sector: 'Materials', industry: 'Gold'}, null, {Gold: 1}), 'excluded');
check('lane: symbol override wins', E.laneOf({sym: 'T', sector: 'Technology', industry: 'Software - Application'}, {T: 'financial'}, null), 'financial');

console.log('--- The five questions on an invented sector ---');
// 30 ordinary companies with values spread evenly, plus special cases. All in one sector, all $5B.
const mk = (sym, o) => Object.assign({sym, name: sym + ' Inc', sector: 'Technology', industry: 'Software - Application', cap: 5e9, price: 100, vol: 1e6,
  rev: 2e9, pe: 20, ev_ebitda: 12, lev: 1, cash: 2e8, debt: 5e8, netcash: -3e8, fcfy: 0.04, roic: 0.10, revg: 0.05, fcfg: 0.05, sh: 0.00, ret1y: 0.10}, o || {});
const universe = () => { const a = [];
  for (let i = 0; i < 30; i++) a.push(mk('F' + i, {roic: 0.02 + i * 0.005, fcfy: 0.01 + i * 0.002, pe: 40 - i, ev_ebitda: 25 - i * 0.5, revg: -0.02 + i * 0.004, fcfg: i * 0.005, sh: 0.02 - i * 0.001, ret1y: -0.10 + i * 0.02}));
  a.push(mk('STAR', {roic: 0.40, fcfy: 0.06, pe: 10, ev_ebitda: 6, revg: 0.10, fcfg: 0.30, sh: -0.05, ret1y: -0.30, netcash: 5e8, cash: 6e8, debt: 1e8, lev: 0.2}));
  a.push(mk('DEBT', {netcash: -4e9, lev: 7}));                       // debt above 6x EBITDA
  a.push(mk('DILU', {sh: 0.20}));                                    // share count +20%
  a.push(mk('BURN', {fcfy: -0.03}));                                 // negative free cash flow
  a.push(mk('SHRK', {revg: -0.25}));                                 // sales down 25%
  a.push(mk('ODD', {fcfy: 0.40}));                                   // implausible cash yield
  a.push(mk('BANK', {sector: 'Financials', industry: 'Banks - Regional'}));
  a.push(mk('TINY', {cap: 1e8}));
  a.push(mk('TWOA', {name: 'Two Class Co', vol: 5e6})); a.push(mk('TWOB', {name: 'Two Class Co', vol: 1e5}));
  a.push(mk('NODATA', {roic: null, rev: null}));
  return a; };
const res = E.run(universe(), {}, {}), by = {}; res.rows.forEach(r => { by[r.sym] = r; });
check('scored: 30 ordinary + 8 special', res.scored, 38);
check('set aside: bank', by.BANK.aside, 'financial'); check('set aside: under $300M', by.TINY.aside, 'micro');
check('share classes: the more traded line is scored', [by.TWOA.aside, by.TWOB.aside], [null, 'class']);
check('STAR passes all five', by.STAR.g, {Q: true, V: true, S: true, P: true, T: true}); check('STAR: five of five', by.STAR.n5, 5);
// STAR: free cash flow = 6% x $5B = $300M; sales $2B -> margin 15%. Enterprise value = 5B - 0.5B = 4.5B -> 6.667%.
check('STAR: free-cash-flow margin 15%', by.STAR.fcfm, 0.15); check('STAR: cash flow / enterprise value 6.667%', by.STAR.fcf_ev, 0.3e9 / 4.5e9);
// STAR: growth per share = 1.30/0.95 - 1 = 36.84%
check('STAR: FCF per share growth 36.84%', by.STAR.fcfps_g, 1.30 / 0.95 - 1);
// STAR ceiling: sales growth 10% is capped at 6%; 100 x 0.06 x 13.701243 = 82.21
check('STAR: entry ceiling $82.21', by.STAR.ceiling, 82.2075, 0.001);
// conservative value / price at a 10% return: 0.06 x annuity(6%, 10%) = 0.06 x 17.639234 = 1.0584
check('STAR: conservative value is 1.058 x price', by.STAR.vp, 1.058354, 1e-5);
// what the price implies: average of the cash-flow reading (yield 6%) and the earnings reading (yield 10%)
check('STAR: implied growth is the average of two readings', by.STAR.impg, (E.impliedGrowth(0.06, C) + E.impliedGrowth(0.10, C)) / 2);
check('STAR: is on "quality on sale" and "fallen quality"', ['qos', 'fallen'].every(id => by.STAR.lists.includes(id)), true);
check('STAR: shrinking share count list', by.STAR.lists.includes('cannibal'), true);
check('blocked: heavy debt', by.DEBT.blocks, ['lev']); check('blocked: dilution', by.DILU.blocks, ['dil']);
check('blocked: negative cash flow', by.BURN.blocks, ['burn']); check('blocked: shrinking sales', by.SHRK.blocks, ['shrink']);
check('blocked companies are on no list', [by.DEBT, by.DILU, by.BURN, by.SHRK].every(r => r.lists.length === 0), true);
check('data warning: 40% cash yield is held back', [by.ODD.flags.includes('fcf_hi'), by.ODD.hold, by.ODD.ceiling], [true, true, null]);
check('unknown is not a pass: no return on capital, no answer on quality', by.NODATA.g.Q, null);
check('strength: debt 7x EBITDA fails', by.DEBT.g.S, false); check('strength: +20% shares fails', by.DILU.g.S, false);
// F29 is the best ordinary company on every measure but has not fallen: timing must be "no"
check('F29: good business yes, out of favor no', [by.F29.g.Q, by.F29.g.T], [true, false]);
check('F0: weakest ordinary company fails quality', by.F0.g.Q, false);
{ const m = E.memberships(res.rows, ['Q', 'V', 'S', 'P', 'T']); check('memberships: STAR is the only all-five name', m.all, ['STAR']); }
{ // a stricter bar changes answers; settings are honoured
  const strict = E.run(universe(), {gate: 99.9}, {}); let star = strict.rows.find(r => r.sym === 'STAR');
  check('settings: a bar of 99.9 fails STAR on progress', star.g.P, false);
  const out = E.run(universe(), {}, {overrides: {STAR: 'excluded'}}); check('settings: a left-out symbol is set aside', out.rows.find(r => r.sym === 'STAR').aside, 'excluded');
}
{ // cyclical industries lose 15 points on quality and price, and get no entry ceiling
  const u = universe(); u.forEach(r => { if (r.sym === 'STAR') r.industry = 'Steel'; });
  const a = E.run(universe(), {}, {}).rows.find(r => r.sym === 'STAR'), b = E.run(u, {}, {}).rows.find(r => r.sym === 'STAR');
  check('cyclical: quality rank 15 points lower', a.Q - b.Q, 15); check('cyclical: no entry ceiling', b.ceiling, null);
}
{ // a weak business with fast-rising cash flow is a repair candidate, but not when its sales figure is missing
  const u = universe(); u.push(mk('FIXA', {roic: 0.01, fcfy: 0.07, pe: 60, ev_ebitda: 30, fcfg: 0.40, revg: 0.00})); u.push(mk('FIXB', {roic: 0.01, fcfy: 0.07, pe: 60, ev_ebitda: 30, fcfg: 0.40, revg: null}));
  const rr = E.run(u, {}, {}).rows; check('repair list: weak returns, cash flow up 40%', rr.find(r => r.sym === 'FIXA').lists.includes('repair'), true);
  check('repair list: unknown sales growth is not a pass', rr.find(r => r.sym === 'FIXB').lists.includes('repair'), false); }
check('engine has no reference to the page', /\b(document|window|localStorage)\b/.test(eng), false);

console.log('--- What each price counts on ---');
{ // Three values worked by hand above: 1 a year is worth 11.413659 with no growth at 10%, 23.666667 growing 10% at 10%,
  // and 13.701243 growing 6% at 12% (the entry ceiling's own terms).
  const A0 = 11.413659, A10 = 23.666667, A6 = 13.701243, C = E.CONTROLS, r6 = x => Math.round(x * 1e6) / 1e6;
  // the growth a price needs: a scored company with $1 of spare cash a share and no other reading
  const co = () => ({sym: 'ONE', scored: true, price: 20, cap: 1000, fcf: 50, fcfy: 0.05, ey: null, owner: null, sbc: null, histg: 0.10, ceiling: A6});
  check('needs: at 23.67 times the cash, 10% a year', E.needsAt(co(), A10, C), 0.10, 1e-5);
  check('needs: at 11.41 times the cash, none', E.needsAt(co(), A0, C), 0, 1e-5);
  check('needs: a lower price needs less', E.needsAt(co(), 15, C) < E.needsAt(co(), 20, C) && E.needsAt(co(), 20, C) < E.needsAt(co(), 30, C), true);
  // two readings are averaged, as in "price implies": at a price of 200, cash asks for 10% and earnings for none
  const two = {scored: true, price: 100, fcfy: 2 / A10, ey: 2 / A0, owner: null};
  check('needs: the readings the file has are averaged', E.needsAt(two, 200, C), 0.05, 1e-5);
  check('needs: at today\'s price it is the row\'s own "price implies"', E.needsAt(two, 100, C), (E.impliedGrowth(2 / A10, C) + E.impliedGrowth(2 / A0, C)) / 2, 1e-12);
  // a bank or an insurer is read on its earnings alone; a company that is set aside is not read at all
  check('needs: a bank is read on earnings alone', E.needsAt({scored: false, a: {lender: true}, price: 50, fcfy: 1 / A0, ey: 1 / A10}, 50, C), 0.10, 1e-5);
  check('needs: a company that is set aside has no answer', E.needsAt({scored: false, a: null, price: 50, fcfy: 0.05, ey: 0.05}, 50, C), null);
  check('needs: no price, no answer', [E.needsAt(co(), 0, C), E.needsAt(Object.assign(co(), {price: null}), 20, C)], [null, null]);
  // what you would earn: the same three values, turned round
  check('earn: pay 11.41 for 1 a year that does not grow, and earn 10%', E.earnAt(1, A0, 0, C), 0.10, 1e-6);
  check('earn: pay 23.67 for 1 a year growing 10%, and earn 10%', E.earnAt(1, A10, 0.10, C), 0.10, 1e-6);
  check('earn: pay 13.70 for 1 a year growing 6%, and earn 12%', E.earnAt(1, A6, 0.06, C), 0.12, 1e-6);
  check('earn: twice the cash at twice the price earns the same', E.earnAt(2, 2 * A6, 0.06, C), 0.12, 1e-6);
  check('earn: a lower price earns more', E.earnAt(1, 10, 0.06, C) > E.earnAt(1, A6, 0.06, C), true);
  check('earn: never shown under 3%', E.earnAt(1, 1e6, 0, C), 0.03, 1e-12); check('earn: or over 60%', E.earnAt(1, 0.5, 0, C), 0.6, 1e-12);
  check('earn: no spare cash or no price, no answer', [E.earnAt(0, 10, 0, C), E.earnAt(-1, 10, 0, C), E.earnAt(1, 0, 0, C)], [null, null, null]);
  check('cautious growth: the slowest recent growth, between -5% and 6%', [E.cautiousGrowth({histg: 0.10}, C), E.cautiousGrowth({histg: 0.03}, C), E.cautiousGrowth({histg: -0.2}, C), E.cautiousGrowth({histg: null}, C)], [0.06, 0.03, -0.05, 0]);
  // the ladder: the year's high at 23.67, the entry ceiling at 13.70, the year's low at 11.41, a price of the reader's own at 10
  const base = Object.assign(co(), {high52: A10, high52d: '2026-03-02', low52: A0, low52d: '2026-10-29', dd: 20 / A10 - 1});
  let L = E.priceLadder(base, C, [10]);
  check('ladder: from the highest price down', L.rungs.map(x => x.k), ['high', 'now', 'ceil', 'low', 'mine']);
  check('ladder: the prices', L.rungs.map(x => r6(x.p)), [A10, 20, A6, A0, 10]);
  check('ladder: the days of the high and the low', L.rungs.map(x => x.d), ['2026-03-02', null, null, '2026-10-29', null]);
  check('ladder: the high needs 10% a year and the low none', [r6(L.rungs[0].needs), Math.abs(L.rungs[3].needs) < 1e-5], [0.1, true]);
  check('ladder: at the entry ceiling you would earn 12%', L.rungs[2].earn, 0.12, 1e-6);
  check('ladder: each price against today\'s', L.rungs.map(x => Math.round(x.gap * 1e4) / 1e4), [0.1833, 0, -0.3149, -0.4293, -0.5]);
  check('ladder: $1 of spare cash a share, growing 6%', [L.cash, L.g, L.canEarn, L.basis], [1, 0.06, true, 'three']);
  check('ladder: no stock pay in the file, no second column', [L.payShare, L.payCash, L.ceilPay, L.rungs.every(x => x.pay === null)], [null, null, null, true]);
  // stock pay of 20 against spare cash of 50: 40% of it, which leaves 60 cents a share and a ceiling of 0.6 x 13.701243
  const paid = Object.assign({}, base, {sbc: 20, owner: 0.03});
  L = E.priceLadder(paid, C, [10]);
  check('stock pay: its share of the spare cash, and what is left a share', [L.payShare, r6(L.payCash)], [0.4, 0.6]);
  check('stock pay: the ceiling on that count', L.ceilPay, 8.220746, 1e-5);
  check('stock pay: it gets its own line, below the reader\'s price of 10', L.rungs.map(x => x.k), ['high', 'now', 'ceil', 'low', 'mine', 'ceilpay']);
  check('stock pay: at that line you would earn 12% with it counted', L.rungs[5].pay, 0.12, 1e-6);
  check('stock pay: counted, every price earns less', L.rungs.every(x => x.pay < x.earn), true);
  // stock pay of 2 is 4% of the spare cash: the ceiling moves by less than 5%, so it gets no line of its own
  L = E.priceLadder(Object.assign({}, base, {sbc: -2, owner: 0.048}), C, []);
  check('stock pay: a small one is counted but gets no line', [L.payShare, L.rungs.map(x => x.k), r6(L.ceilPay)], [0.04, ['high', 'now', 'ceil', 'low'], r6(0.96 * A6)]);
  // stock pay larger than the spare cash leaves nothing
  L = E.priceLadder(Object.assign({}, base, {sbc: 60, owner: -0.01}), C, []);
  check('stock pay: more than all the spare cash leaves nothing to count', [L.payAll, L.payCash, L.ceilPay, L.payShare], [true, null, null, 1.2]);
  // no entry ceiling (a cyclical industry, say): the growth each price needs is still given, what you would earn is not
  L = E.priceLadder(Object.assign({}, base, {ceiling: null}), C, [10]);
  check('no ceiling: no line for it and nothing earned', [L.canEarn, L.rungs.map(x => x.k), L.rungs.every(x => x.earn === null && x.pay === null), L.rungs.every(x => x.needs != null)], [false, ['high', 'now', 'low', 'mine'], true, true]);
  // an older file has no high: it is worked back from how far the price is below it (50% below is twice the price)
  L = E.priceLadder(Object.assign(co(), {dd: -0.5}), C, []);
  check('older file: the high is worked back from the fall, with no day', [L.rungs[0].k, L.rungs[0].p, L.rungs[0].d, L.rungs.length], ['high', 40, null, 3]);
  check('ladder: prices of the reader\'s own that are not prices are left out', E.priceLadder(base, C, [0, -5, NaN, 12, Infinity]).rungs.filter(x => x.k === 'mine').map(x => x.p), [12]);
  check('ladder: no price in the file, no ladder', E.priceLadder(Object.assign(co(), {price: null}), C, [10]).rungs, []);
  // a bank: what each price needs, read on earnings; no entry ceiling, so nothing earned
  L = E.priceLadder({scored: false, a: {lender: true}, price: 50, ey: 1 / A10, ceiling: null, high52: 100, low52: 40}, C, []);
  check('bank: read on earnings alone, with no "you would earn"', [L.basis, L.canEarn, r6(L.rungs[1].needs), L.rungs.map(x => x.k)], ['earnings', false, 0.1, ['high', 'now', 'low']]);
  check('set aside: prices but no sums', [E.priceLadder({scored: false, price: 50, fcfy: 0.05, high52: 100}, C, []).basis, E.priceLadder({scored: false, price: 50, fcfy: 0.05, high52: 100}, C, []).rungs.map(x => x.needs)], [null, [null, null]]);

  // where the price stands. 14 May to 12 November: 17 + 30 + 31 + 31 + 30 + 31 + 12 = 182 days. 29 October to 12 November: 14 days.
  const sr = {price: 25, high52: 50, high52d: '2026-05-14', low52: 20, low52d: '2026-10-29', lastearn: '2026-10-28', ma50v: 40, ma200v: 50}, DAY = '2026-11-12';
  let st = E.priceStand(sr, C, DAY);
  check('stands: half below the high, a quarter above the low', [st.below, st.above, st.atLow], [0.5, 0.25, false]);
  check('stands: the days since the high and the low', [st.highAgo, st.lowAgo], [182, 14]);
  check('stands: the low was set the day after the results', st.afterResults, 1);
  check('stands: against the two averages', [st.ma50, st.vs50, st.ma200, st.vs200], [40, -0.375, 50, -0.5]);
  check('stands: a low set on the day of the results counts, and one set three days after', [E.priceStand(Object.assign({}, sr, {lastearn: '2026-10-29'}), C, DAY).afterResults, E.priceStand(Object.assign({}, sr, {lastearn: '2026-10-26'}), C, DAY).afterResults], [0, 3]);
  check('stands: a low four days after the results, or before them, does not', [E.priceStand(Object.assign({}, sr, {lastearn: '2026-10-25'}), C, DAY).afterResults, E.priceStand(Object.assign({}, sr, {lastearn: '2026-11-03'}), C, DAY).afterResults, E.priceStand(Object.assign({}, sr, {lastearn: null}), C, DAY).afterResults], [null, null, null]);
  // 24.6 against a low of 24.2 is 1.65% above it, inside the 2% that counts as "at the low"; 25 against 24.2 is 3.3%
  check('stands: within 2% of the low is at the low', [E.priceStand(Object.assign({}, sr, {price: 24.6, low52: 24.2}), C, DAY).atLow, E.priceStand(Object.assign({}, sr, {low52: 24.2}), C, DAY).atLow], [true, false]);
  // an older file: 20% below the high puts the high at 31.25; 10% below the 50-day average puts that at 27.78
  st = E.priceStand({price: 25, dd: -0.2, ma50: -0.1}, C, DAY);
  check('stands: an older file gives the high and the 50-day average, worked back', [st.high, st.below, Math.round(st.ma50 * 100) / 100, st.vs50, st.low, st.ma200, st.highD], [31.25, 0.2, 27.78, -0.1, null, null, null]);
  check('stands: no price, nothing', E.priceStand({price: null, high52: 50}, C, DAY).high, null);

  // what analysts expect, beside a price that needs 10% a year (cash at 1/23.67 of the price)
  const fr = x => Object.assign({scored: true, price: A10, fcfy: 1 / A10, ey: null, owner: null, histg: 0.10, ceiling: A6, analysts: 7}, x);
  let f = E.forecastRead(fr({revgt: 0.14, revgn: 0.12, epsgt: 0.45, epsgn: -0.09}), C);
  check('forecast: the four figures and the count are passed on', [f.salesNow, f.salesNext, f.epsNow, f.epsNext, f.n, f.any], [0.14, 0.12, 0.45, -0.09, 7, true]);
  check('forecast: 12% next year is more than the 10% the price needs', [r6(f.needs), f.vsNeeds], [0.1, 'more']);
  check('forecast: 10.5% is about the same, 8% is less', [E.forecastRead(fr({revgn: 0.105}), C).vsNeeds, E.forecastRead(fr({revgn: 0.08}), C).vsNeeds], ['same', 'less']);
  check('forecast: 4% next year is under the 6% that "you would earn" supposes; 8% is not', [E.forecastRead(fr({revgn: 0.04}), C).underCautious, E.forecastRead(fr({revgn: 0.08}), C).underCautious], [true, false]);
  check('forecast: with no entry ceiling there is no cautious rate to fall under', E.forecastRead(fr({revgn: 0.04, ceiling: null}), C).underCautious, false);
  check('forecast: none in the file', [E.forecastRead(fr({}), C).any, E.forecastRead(fr({}), C).vsNeeds], [false, null]);

  // none of it plays a part in any test, list or order: the same companies, with and without the columns, land in the same places
  const T = '2026-11-19', plain = E.run(universe(), {}, {today: T}), rich = E.run(universe().map((r, i) => Object.assign(r, {low52: r.price * 0.2, low52d: '2026-11-18', high52: r.price * 9, high52d: '2025-12-01', ma50v: r.price * (i % 2 ? 3 : 0.3), ma200v: r.price * 5, revgt: i % 2 ? -0.9 : 0.9, epsgt: 5, epsgn: -0.9, lastearn: '2026-11-17'})), {}, {today: T});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.put, r.moon, r.slipping, r.trend, r.impg, r.ceiling, r.blocks, r.flags];
  check('price box: every company is graded and listed the same with or without its columns', rich.rows.map(key), plain.rows.map(key));
  check('price box: the lists are the same', E.memberships(rich.rows, ['Q', 'V', 'S', 'P', 'T']), E.memberships(plain.rows, ['Q', 'V', 'S', 'P', 'T']));
  check('price box: the file is known to give the low and the averages, or not', [rich.can.stand, plain.can.stand], [true, false]);
  // on every scored company of that file: the ladder agrees with the row. Today's price needs what "price implies" says,
  // and the entry ceiling earns the 12% it is set for.
  const withCeil = plain.rows.filter(r => r.ceiling), off = plain.rows.filter(r => r.scored && r.impg != null && Math.abs(E.needsAt(r, r.price, plain.C) - r.impg) > 1e-12);
  check('price box: the invented file has companies with an entry ceiling', withCeil.length > 5, true);
  check('price box: at today\'s price the ladder says what the row says', off.map(r => r.sym), []);
  check('price box: at every entry ceiling the ladder earns the hurdle', withCeil.filter(r => { const L = E.priceLadder(r, plain.C, []), c = L.rungs.find(x => x.k === 'ceil'); return !c || Math.abs(c.earn - plain.C.exp_hurdle) > 1e-6; }).map(r => r.sym), []);
  // the page: a note for each line and each column of the ladder, and for each of the lines under it
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const RUNG = new Function(ui.match(/const RUNG = \{[^\n]*\};/)[0] + '\nreturn RUNG;')(), LADCOL = new Function(ui.match(/const LADCOL = \[[^\n]*\];/)[0] + '\nreturn LADCOL;')();
  check('page: the ladder has a name for each kind of line the engine makes', ['high', 'now', 'ceil', 'ceilpay', 'low', 'mine'].filter(k => !RUNG[k]), []);
  const notes = Object.keys(RUNG).map(k => RUNG[k][0]).concat(LADCOL.map(c => c[0]), ['pricebox', 'x_myp', 'x_cash', 'x_fsales', 'x_feps', 'x_range', 'x_ma50', 'x_ma200', 'x_chg']);
  check('page: every line and column of the price box has its note', notes.filter(k => !new RegExp('\\n  ' + k + ': (b|\\(\\)) =>').test(ui)), []);
  check('page: and every one of those notes is used', ['x_fsales', 'x_feps', 'x_range', 'x_ma50', 'x_ma200', 'x_chg', 'x_myp', 'x_cash', 'pricebox'].filter(k => !new RegExp("(tipFor\\(r, |hbs?\\()'" + k + "'").test(ui)), []);
  check('page: the reader\'s prices are kept, and saved in the encrypted copy', /myp: \{\}/.test(ui) && /myp: S\.myp/.test(ui) && /\['track', 'kind', 'own', 'rivals', 'myp'[,\]]/.test(ui), true);
  check('page: the box names no fair value and no price target', /fair value|price target|analysts' target/i.test(ui.slice(ui.indexOf('function priceBox'), ui.indexOf('/* ---------- ask Claude:'))), false);
  check('page: Prism suggests no price or strike of its own', /Prism does not suggest a price or a strike/.test(ui), true);
}

console.log('--- Two cautions a year\'s figures hide ---');
{ // A tax rate below zero in a year of profit: the profit is larger than it was before tax. And operating profit down
  // 10% or more in the latest quarter while the year as a whole is not falling (not down more than 5%).
  const T = '2026-11-12', plain = E.run(universe(), {}, {today: T});
  const set = (sym, o) => E.run(universe().map(r => r.sym === sym ? Object.assign(r, o) : r), {}, {today: T}).rows.find(r => r.sym === sym).flags;
  check('the invented company is scored, so it can carry a caution', plain.rows.find(r => r.sym === 'STAR').scored, true);
  check('tax credit: a tax rate of -5% with a profit', set('STAR', {tax: -0.05, ni: 100}).includes('taxcredit'), true);
  check('tax credit: not with tax paid, not with a loss, not without a figure', [set('STAR', {tax: 0.05, ni: 100}), set('STAR', {tax: -0.05, ni: -100}), set('STAR', {tax: null, ni: 100}), set('STAR', {tax: -0.05})].map(f => f.includes('taxcredit')), [false, false, false, false]);
  check('quarter down: down 12% in the quarter in a year that is up 30%', set('STAR', {oigq: -0.12, oig: 0.30}).includes('qdown'), true);
  check('quarter down: down exactly 10% counts, down 8% does not', [set('STAR', {oigq: -0.10, oig: 0.30}), set('STAR', {oigq: -0.08, oig: 0.30})].map(f => f.includes('qdown')), [true, false]);
  check('quarter down: not said when the year is already falling by more than 5% (that is a weak spot instead)', [set('STAR', {oigq: -0.12, oig: -0.10}), set('STAR', {oigq: -0.12, oig: -0.04})].map(f => f.includes('qdown')), [false, true]);
  check('quarter down: said when the file has no yearly figure', set('STAR', {oigq: -0.12}).includes('qdown'), true);
  check('quarter down: a quarter that is up says nothing', set('STAR', {oigq: 0.4, oig: 0.3}).includes('qdown'), false);
  // cautions only: with both on every company, nothing is hidden, graded or listed differently
  const rich = E.run(universe().map(r => Object.assign(r, {tax: -0.2, ni: 50, oigq: -0.5})), {}, {today: T}), poor = E.run(universe().map(r => Object.assign(r, {ni: 50})), {}, {today: T});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.put, r.moon, r.slipping, r.impg, r.ceiling, r.blocks, r.hold];
  check('cautions: every scored company carries both', rich.rows.filter(r => r.scored).every(r => r.flags.includes('taxcredit') && r.flags.includes('qdown')), true);
  check('cautions: a company set aside for anything but its size carries neither', rich.rows.filter(r => !r.scored && r.aside !== 'micro').every(r => !r.flags.length), true);
  check('cautions: a company set aside only for its size carries both, since it can be on a moonshot list', rich.rows.filter(r => r.aside === 'micro').map(r => [r.sym, r.flags.includes('taxcredit'), r.flags.includes('qdown'), r.scored]), [['TINY', true, true, false]]);
  check('cautions: every company is graded, listed and shown the same with or without them', rich.rows.map(key), poor.rows.map(key));
  check('cautions: the lists are the same', E.memberships(rich.rows, ['Q', 'V', 'S', 'P', 'T']), E.memberships(poor.rows, ['Q', 'V', 'S', 'P', 'T']));
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const FL = new Function(ui.match(/const FL = \{[\s\S]*?\n\};/)[0] + '\nreturn FL;')(), FSHORT = new Function(ui.match(/const FSHORT = \{[^\n]*\};/)[0] + '\nreturn FSHORT;')(), SEVERE = new Function(ui.match(/const SEVERE = \{[^\n]*\};/)[0] + '\nreturn SEVERE;')();
  check('page: each caution has its words and its short tag', ['taxcredit', 'qdown'].filter(k => !FL[k] || FL[k].length !== 2 || !FSHORT[k]), []);
  check('page: neither is a data warning that hides a row', [SEVERE.taxcredit, SEVERE.qdown], [undefined, undefined]);
  check('page: every caution the engine can raise has its words', ['fcf_hi', 'pe_lo', 'nc_hi', 'sh_odd', 'basis', 'peak', 'cyc', 'taxcredit', 'qdown', 'foreign', 'altman'].filter(k => !FL[k] || !FSHORT[k]), []);
}

console.log('--- Take it to a chat ---');
{ // The brief is put together on the page from what the engine found. These checks hold its rules: what it may carry,
  // what it must leave out, and that the page hands it over without sending anything anywhere.
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const fn = ui.slice(ui.indexOf('function chatBrief(r) {'), ui.indexOf('function chatBox(r) {'));
  check('brief: the page has it', fn.length > 2000, true);
  check('brief: it leaves out the reader\'s verdict and notes', /S\.verdicts|verdictOf|\.thesis|\.notes|S\.own\b/.test(fn), false);
  check('brief: it says where the figures come from and asks for them to be checked', /come from one data file dated/.test(fn) && /check them against the company\\'s own reports/.test(fn), true);
  check('brief: it asks for sources with their dates, and for what could not be checked', /Give a source and a date for each fact, the company\\'s own reports first/.test(fn) && /Say plainly what you could not check/.test(fn) && /Keep facts apart from your own judgement/.test(fn), true);
  check('brief: it asks for no recommendation, no price target and no fair value', /recommend|should I buy|buy or sell|price target|fair value|what is it worth/i.test(fn), false);
  check('brief: a made-up company says that it is one', /A made-up company from the example in Prism/.test(fn), true);
  // The owner's own question of a stock: "Do a deep dive on it. Why does the company need to exist? And why is it
  // compelling for us?" The brief asks those two of every company, before the questions the file points at.
  check('brief: it opens by asking for a deep dive around the two questions', /Please do a deep dive on it\. Two questions matter most to me: why does this company need to exist, and why could it be compelling to own\?/.test(fn), true);
  const QS = (m, b) => new Function('ms', 'burns', fn.slice(fn.indexOf('  const exist = ['), fn.indexOf('  const mine = first.slice(0, 4)')) + '\nreturn {exist: exist, caseFor: caseFor};')(m, b), plainQ = QS(false, false), longQ = QS(true, true);
  check('brief: four questions on why the company needs to exist and five on the case for it, for any company', [plainQ.exist.length, plainQ.caseFor.length, longQ.exist.length, longQ.caseFor.length], [4, 5, 4, 5]);
  check('brief: who pays, how big the bill is and what breaks tomorrow, what a customer would use instead, who keeps the profit, and which of four answers fits', [/^Who pays this company, and for what\? Is its bill a small part of what those customers spend, or a large one\? If it closed tomorrow, what would they lose, and what in their own work would stop\?$/, /a rival, doing it themselves, an older way, or going without\? What would switching cost them, and how long would it take\? What could change that within two years\?/, /^Who keeps the profit from what it does: the company, its suppliers, its customers or its rivals\?/, /could not easily do without it; that is becoming true; it is not shown yet; or it could be replaced\? Give the evidence, and the strongest fact against your answer\.$/].map((re, i) => re.test(plainQ.exist[i])), [true, true, true, true]);
  check('brief: what changed, who it is up against, what must be true, who runs it, and what would show the case right or wrong', [/^What has changed, in the company or around it, and why might the market be slow to see it or wrong about it\?$/, /^Name its three closest listed rivals, and anything private, foreign or done in-house that competes with it\./, /^What must be true for an owner to do well from here\?.*for a bad case, a likely one and a good one\.$/, /^Who runs it, and for how long\? What have they promised, and what have they delivered\?.*what do they own, and how are they paid\?$/, /^What dated event or figure, within a year, would show this case to be right, and what would show it to be wrong\? How sure are the dates\?$/].map((re, i) => re.test(plainQ.caseFor[i])), [true, true, true, true, true]);
  check('brief: the questions on why it needs to exist are the same for a long shot', longQ.exist, plainQ.exist);
  check('brief: the sections come in that order, and the questions the file points at come last, four at most', [fn.indexOf("sec('WHY DOES THIS COMPANY NEED TO EXIST?')") > 0, fn.indexOf("sec('WHY COULD IT BE COMPELLING, AND WHAT WOULD MAKE THAT WRONG?')") > fn.indexOf("sec('WHY DOES THIS COMPANY NEED TO EXIST?')"), fn.indexOf("sec('WHAT MY FILE POINTS AT')") > fn.indexOf("sec('WHY COULD IT BE COMPELLING, AND WHAT WOULD MAKE THAT WRONG?')"), /const mine = first\.slice\(0, 4\);/.test(fn)], [true, true, true, true]);
  check('brief: every question has its number, one run through all three parts', /let no = 0; const num = t => L\.push\(\+\+no \+ '\. ' \+ t\);/.test(fn) && /exist\.forEach\(num\)/.test(fn) && /caseFor\.forEach\(num\)/.test(fn) && /mine\.forEach\(num\)/.test(fn), true);
  check('brief: the questions ask for no recommendation, no price target and no fair value', /recommend|price target|fair value|should I|\bbuy\b|what is it worth/i.test(plainQ.exist.concat(plainQ.caseFor, longQ.caseFor).join(' ')), false);
  check('brief: questions chosen by what was found', ['Why did the price fall?', 'in the latest quarter, though it is up over the year', 'lifted by a tax credit', 'Stock pay takes', 'bad loans, its deposits and its reserves', 'cyclical industry'].filter(q => !fn.includes(q)), []);
  check('page: the box is offered right under the Deeper dive line', /diveLine\(r\) \+ chatBox\(r\)/.test(ui), true);
  { const cb = ui.slice(ui.indexOf('function chatBox(r) {'), ui.indexOf('/* After the reader types a price of their own:'));
    check('page: the buttons come before the text of the brief, and the box says what the brief asks', cb.indexOf('data-briefcopy=') > 0 && cb.indexOf('data-briefcopy=') < cb.indexOf('<textarea') && /<b>why does this company need to exist<\/b>, and <b>why could it be compelling<\/b>, with what would make that wrong/.test(cb), true); }
  check('page: it can be copied or saved, and has its note', /data-briefcopy=/.test(ui) && /data-briefsave=/.test(ui) && /\n  chat: \(\) =>/.test(ui) && /hb\('chat'\)/.test(ui), true);
  check('page: the brief goes nowhere by itself (no fetch, no request, in the whole page script)', /\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket/.test(ui.replace(/\/\* VAULT:START[\s\S]*?VAULT:END \*\//, '')), false);
  check('page: the note says nothing checks what a chat says', /nothing checks what it says/.test(ui), true);
}

console.log('--- Ask Claude ---');
{ // On the claude.ai link an opened company has a button that asks Claude what the company does and whether its
  // customers could do without it. These checks hold its rules: asked only at the reader's tap, nothing sent but who
  // the company is, the answer treated as text from elsewhere, no advice, and nothing of it in any list.
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const sec = ui.slice(ui.indexOf('/* ---------- ask Claude:'), ui.indexOf('/* ---------- research from the filings'));
  check('ask: the page has it', sec.length > 3000, true);
  const one = re => ui.match(re)[0];
  const A = new Function('esc', 'isDay', 'money', sec.slice(sec.indexOf('const ASK_LINES'), sec.indexOf('/* kept in this browser;')) + '\nreturn {askPrompt, askParse, cleanAbout, ASK_ADVICE, ASK_SAYS, ASK_GONE, httpsUrl, askHost, escA, ASK_LINES};')(
    new Function(one(/const esc = [^\n]*\n/) + 'return esc;')(), d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d), new Function(one(/const money = [^\n]*\n/) + 'return money;')());
  // an invented company, with things about it that must not be sent
  const co = {sym: 'TBVA.X', name: 'Tessel Brook Valves', exchange: 'NYSE', sector: 'Industrials', industry: 'Specialty Machinery', country: 'United States', cap: 1.8e9, price: 41.27, fcf: 9.1e7, rev: 6.6e8, gm: 0.44, roic: 0.19, cik: '1234567'};
  const pr = A.askPrompt(co);
  check('ask: Claude is told who the company is', ['Tessel Brook Valves (ticker TBVA.X, listed on NYSE).', 'Sector: Industrials.', 'Industry: Specialty Machinery.', 'Country: United States.', 'Worth about $1.8B on the stock market.'].filter(t => !pr.includes(t)), []);
  check('ask: and nothing else from the file: no price, no cash, no sales, no margin, no return, no regulator\'s number', ['41.27', '91', '660', '44', '19', '1234567'].filter(t => new RegExp('(^|[^0-9.])' + t.replace('.', '\\.') + '([^0-9]|$)').test(pr.replace('40 words', '').replace('50 words', '').replace('35 words', ''))), []);
  { const fn = sec.slice(sec.indexOf('function askPrompt(r) {'), sec.indexOf('/* Claude\'s reply, read line by line.'));
    check('ask: the question reads only who the company is, off the row', [...new Set((fn.match(/\br\.[a-zA-Z0-9_]+/g) || []))].sort(), ['r.cap', 'r.country', 'r.exchange', 'r.industry', 'r.name', 'r.sector', 'r.sym']);
    check('ask: it reads nothing of the reader\'s: no verdict, note, sign, price or setting', /\bS\.|verdict|myPrices|DATA\b|RESEARCH|chatBrief/.test(fn), false); }
  check('ask: it asks for five lines by name, and says how long each may be', ['Reply with these five lines and nothing else:', 'SURE: yes, partly or no', 'DOES: what the company sells, and to whom. One or two sentences, 40 words at most.', 'NEEDED: why its customers might not easily do without it', 'BILL: whether what they pay the company is a small part or a large part of what they spend in all, and whether a price rise would be easy for them to bear. Say "not known" if you cannot tell. One sentence, 35 words at most.', 'AGAINST: the strongest reason they could do without it'].filter(t => !pr.includes(t)), []);
  check('ask: it tells Claude not to guess, to say when it does not know, and to give no figures and no view of the shares', ['Do not guess', 'A wrong answer is worse than "no"', 'It is "no" if you do not recognise the company', 'Give no figures. Say nothing on whether the shares are worth owning, and give no price, forecast or rating.', 'so say "might" or "may"'].filter(t => !pr.includes(t)), []);
  check('ask: the question asks for no recommendation, no price target and no fair value', /recommend|should I|price target|fair value|\bbuy\b|what is it worth/i.test(pr), false);
  // reading the reply
  const good = 'SURE: yes\nDOES: It makes valves for water works and sells them to towns.\nNEEDED: A town that loses its supplier might wait months for parts that fit.\nAGAINST: Two larger makers sell valves that fit the same pipes.';
  check('ask: a plain reply of four lines is read, and has nothing on the bill', A.askParse(good), {sure: 'yes', does: 'It makes valves for water works and sells them to towns.', need: 'A town that loses its supplier might wait months for parts that fit.', bill: '', against: 'Two larger makers sell valves that fit the same pipes.'});
  // the fifth line, how big a bill the company is for its customers, wherever it stands in the reply
  check('ask: a reply of five lines is read', A.askParse(good.replace('\nAGAINST:', '\nBILL: Valves are a small part of what a town spends on its water works.\nAGAINST:')), {sure: 'yes', does: 'It makes valves for water works and sells them to towns.', need: 'A town that loses its supplier might wait months for parts that fit.', bill: 'Valves are a small part of what a town spends on its water works.', against: 'Two larger makers sell valves that fit the same pipes.'});
  check('ask: what is kept keeps the bill, no longer than it may be, and an answer kept before there was one is still read', [A.cleanAbout({at: '2026-12-29', sure: 'yes', does: 'a', need: 'b', bill: '  A small   part. '}).bill, A.cleanAbout({at: '2026-12-29', sure: 'yes', does: 'a', need: 'b', bill: 'x'.repeat(900)}).bill.length, A.cleanAbout({at: '2026-12-29', sure: 'yes', does: 'a', need: 'b', bill: {x: 1}}).bill, A.cleanAbout({at: '2026-12-01', sure: 'yes', does: 'a', need: 'b', against: 'c'}).bill], ['A small part.', 500, '', '']);
  check('ask: so is one with a line before it, bold names, reference marks and a line that runs on', A.askParse('I looked it up.\n\n**SURE:** Partly.\n**DOES:** It makes valves [1] for water works\nand sells them to towns.\n- NEEDED: Towns might wait months. 【4†source】\nAGAINST: Larger makers.'),
    {sure: 'partly', does: 'It makes valves for water works and sells them to towns.', need: 'Towns might wait months.', bill: '', against: 'Larger makers.'});
  check('ask: "no" is read as not knowing, and a reply without its first line is no answer', [A.askParse('SURE: no').sure, A.askParse('SURE: No, I cannot tell which company is meant.').sure, A.askParse('It makes valves.'), A.askParse(''), A.askParse(null)], ['no', 'no', null, null, null]);
  // what is kept
  const kept = A.cleanAbout(Object.assign(A.askParse(good), {at: '2026-12-29', n: 'Tessel Brook Valves', src: [{u: 'https://example.com/a', t: 'Annual report'}, {u: 'http://example.com/b', t: 'not https'}, {u: 'javascript:alert(1)', t: 'x'}, {u: 'https://example.com/"onmouseover="x', t: 'quote'}, {u: 'https://example.com/a', t: 'twice'}, {u: 5}, null, {u: 'https://example.org/c', t: 7}]}));
  check('ask: an answer is kept with its day, the company it was about and its pages', [kept.at, kept.n, kept.sure, kept.does.length > 10, kept.need.length > 10, kept.against.length > 10], ['2026-12-29', 'Tessel Brook Valves', 'yes', true, true, true]);
  check('ask: only https pages are kept, each once, with nothing that could break out of a link', kept.src, [{u: 'https://example.com/a', t: 'Annual report'}, {u: 'https://example.org/c', t: ''}]);
  check('ask: at most six pages, and no text longer than it may be', [A.cleanAbout({at: '2026-12-29', sure: 'yes', does: 'x'.repeat(5000), need: 'y'.repeat(5000), against: 'z'.repeat(5000), n: 'n'.repeat(500), src: Array.from({length: 20}, (_, i) => ({u: 'https://example.com/' + i, t: 't'.repeat(900)}))})].map(o => [o.does.length, o.need.length, o.against.length, o.n.length, o.src.length, o.src[0].t.length])[0], [600, 700, 600, 120, 6, 140]);
  check('ask: what is not an answer is refused: no known "sure", a part missing, a part that is not text, no day', [A.cleanAbout(null), A.cleanAbout('yes'), A.cleanAbout({at: '2026-12-29', sure: 'certainly', does: 'a', need: 'b'}), A.cleanAbout({at: '2026-12-29', sure: 'yes', does: 'a'}), A.cleanAbout({at: '2026-12-29', sure: 'yes', does: 5, need: 'b'}), A.cleanAbout({at: 'yesterday', sure: 'yes', does: 'a', need: 'b'}), A.cleanAbout({sure: 'no'})], [null, null, null, null, null, null, null]);
  check('ask: and the least that is one is kept', A.cleanAbout({at: '2026-12-29', sure: 'partly', does: 'a', need: 'b'}), {at: '2026-12-29', n: '', sure: 'partly', does: 'a', need: 'b', bill: '', against: '', src: []});
  check('ask: "does not know" keeps no text, whatever came with it', A.cleanAbout({sure: 'no', does: 'It makes valves.', need: 'x', against: 'y', src: [{u: 'https://example.com/a'}], at: '2026-12-29'}), {at: '2026-12-29', n: '', sure: 'no', does: '', need: '', bill: '', against: '', src: []});
  check('ask: every mark that could start a tag or end an attribute is escaped before the answer is shown', A.escA('<img src=x onerror="a(1)"> & \'q\''), '&lt;img src=x onerror=&quot;a(1)&quot;&gt; &amp; &#39;q&#39;');
  check('ask: a page is named by its site', [A.askHost('https://www.example.com/a/b?c=1'), A.askHost('not a link')], ['example.com', '']);
  check('ask: an answer that reads like advice is not kept', ['Investors should buy before the next report.', 'The shares look undervalued.', 'Analysts have a price target above today.', 'Our fair value is higher.', 'Hold the stock for the long run.'].map(t => A.ASK_ADVICE.test(t)), [true, true, true, true, true]);
  check('ask: but a company that sells, and customers who buy, are not advice', ['It sells pumps to farms, and its customers buy spare parts for years.', 'Hospitals hold its stock of implants on their shelves.', 'Towns might not easily switch.'].map(t => A.ASK_ADVICE.test(t)), [false, false, false]);
  check('ask: each reason to hide the button for the visit, and each reason to say "try later", has its words', [['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].filter(k => !A.ASK_GONE[k]), ['rate_limited', 'session_expired', 'refused', 'form', 'advice', 'other'].filter(k => !A.ASK_SAYS[k])], [[], []]);
  // how the page asks
  const ask = sec.slice(sec.indexOf('async function aboutAsk(sym, again) {'), sec.indexOf('/* On the claude.ai link the way to ask arrives'));
  check('ask: Claude is asked in one place only, and only by a tap on the button', [(ui.match(/\bASK\(/g) || []).length, (ui.match(/\baboutAsk\(/g) || []).length, /if \(ak\) \{ aboutAsk\(ak\.dataset\.ask, !!ak\.dataset\.again\); return; \}/.test(ui)], [1, 2, true]);
  check('ask: nothing asks as the page opens: starting up only finds the way to ask and what it allows', /async function askStart\(\) \{\n  try \{ const f = window\.claude && window\.claude\.use \? await window\.claude\.use\('sample'\) : null; if \(typeof f !== 'function'\) return;\n    let lim = null; try \{ lim = await f\.limits\(\); \} catch \(e\) \{\}\n    ASK = f; ASK_WEB = !!\(lim && lim\.webSearch\); aboutPatchAll\(\); \} catch \(e\) \{ ASK = null; \}\n\}/.test(sec), true);
  check('ask: a made-up company is never asked about, nor one already being asked about', /if \(!ASK \|\| ASK_OFF \|\| !r \|\| ASKING\[sym\] \|\| DATA\.meta\.example\) return;/.test(ask), true);
  check('ask: it can be stopped, it searches only where the link allows, and "Ask again" asks afresh', /const ctl = new AbortController\(\), opt = \{signal: ctl\.signal\}; if \(ASK_WEB\) opt\.webSearch = true; if \(again\) opt\.cache = false;/.test(ask) && /if \(ast\) \{ const c = ASKING\[ast\.dataset\.askstop\]; if \(c\) c\.abort\(\); return; \}/.test(ui), true);
  check('ask: the reply is read, cleaned and tested for advice before it is kept', ask.indexOf('askParse(res && res.text)') > 0 && ask.indexOf('cleanAbout(') > ask.indexOf('askParse(') && ask.indexOf('ASK_ADVICE.test(') > ask.indexOf('cleanAbout(') && ask.indexOf('ABOUT[sym] = a; aboutSave();') > ask.indexOf('ASK_ADVICE.test('), true);
  check('ask: a "no" from the reader hides the button for the visit, and stopping is not an error', /if \(ASK_GONE\[c\]\) ASK_OFF = ASK_GONE\[c\]; else if \(c !== 'cancelled'\) ASK_ERR\[sym\] = ASK_SAYS\[c\] \|\| ASK_SAYS\.other;/.test(ask), true);
  check('ask: the page never asks again by itself (no loop, no timer around the question)', /setTimeout|setInterval|while \(|for \(/.test(ask), false);
  // how the answer is shown
  const box = sec.slice(sec.indexOf('function askBox(r) {'), sec.indexOf('/* Only this company\'s line or box is drawn again'));
  check('page: the line sits right under the company\'s name and its cautions, above the two other ways on', /cautionLine\(r\) \+ askBox\(r\) \+ diveLine\(r\) \+ chatBox\(r\);/.test(ui), true);
  check('page: where the page cannot ask and holds no answer, nothing is shown', /if \(!ASK\) return '<div data-about="' \+ sym \+ '" hidden><\/div>';/.test(box), true);
  check('page: a made-up company has the button, switched off, and a line that says why', /made \? '<button type="button" class="btn sm" disabled>Ask Claude<\/button>' \+ hb\('ask'\) \+ '<span class="note">With your own file, this asks Claude/.test(box), true);
  check('page: every word of the answer, and every page it names, is escaped where it is shown', [/<p class="ans">' \+ escA\(a\[x\[0\]\]\) \+ '<\/p>'/.test(box), /<a href="' \+ escA\(x\.u\) \+ '" target="_blank" rel="noopener noreferrer">' \+ escA\(x\.t \|\| host \|\| 'a page'\) \+ '<\/a>'/.test(box), /' \(' \+ escA\(host\) \+ '\)'/.test(box), /', about ' \+ escA\(a\.n\)/.test(box)], [true, true, true, true]);
  check('page: the four parts have their names, in order', A.ASK_LINES.map(x => x[2]), ['What it does', 'Why its customers might not do without it', 'How big a bill it is for them', 'What could change that']);
  check('page: a part with nothing in it is not shown, so an answer without the bill reads as before', /ASK_LINES\.forEach\(x => \{ if \(a\[x\[0\]\]\) h \+= '<h5>' \+ x\[2\] \+ '<\/h5><p class="ans">' \+ escA\(a\[x\[0\]\]\) \+ '<\/p>'; \}\);/.test(box), true);
  check('page: under every answer it says an AI wrote it, from where, that nothing checked it and that it is not advice', /Written by Claude, an AI, on /.test(box) && /', after searching the web' : '\. It named no sources, so read it as written from memory'/.test(box) && /Nothing checked it\. An AI can be wrong, and can sound sure when it is/.test(box) && /It is a description to start from, not advice\./.test(box), true);
  check('page: "does not know" says so and points to the two other ways on', /if \(no\) h \+= '<p class="note">Asked on ' \+ when \+ '\. Claude does not know this company well enough to say, and it is told not to guess\. <b>Take it to a chat<\/b>, just below, lets you dig with your own questions\. <b>Deeper dive<\/b> has its filings read\./.test(box), true);
  check('page: an answer can be asked for again or forgotten, and forgetting asks twice', /data-again="1">Ask again<\/button>/.test(box) && /data-askdrop="' \+ sym \+ '">Forget it<\/button>/.test(box) && /if \(ad\.dataset\.armed\) \{ delete ABOUT\[ad\.dataset\.askdrop\];[^\n]*\} else \{ ad\.dataset\.armed = '1'; ad\.textContent = 'Press again to forget it'; \}/.test(ui), true);
  check('page: the box is one the reader can close, and it stays as the reader left it', /data-keep="' \+ esc\(key\) \+ '"' \+ keepOpen\(key, true\)/.test(box) && /key = 'ask:' \+ r\.sym/.test(box), true);
  check('page: only that company\'s line or box is drawn again when an answer arrives', /document\.querySelectorAll\('\[data-about\]'\)\.forEach\(el => \{ if \(el\.dataset\.about !== sym\) return;/.test(sec) && /el\.replaceWith\(nb\);/.test(sec), true);
  // where it is kept, and what it touches
  check('page: answers are kept in this browser, and cleaned again when read back', /cachePut\(\{v: 1, by: ABOUT\}, 'about'\);/.test(sec) && /cacheGet\('about'\)/.test(ui) && /const a = SYMOK\.test\(k\) \? cleanAbout\(ab\.by\[k\]\) : null; if \(a\) ABOUT\[k\] = a;/.test(ui), true);
  check('page: they are not in the saved settings, so not in the encrypted copy', /about|ABOUT/.test(one(/const blank = \(\) => \(\{[^\n]*\n/)), false);
  check('page: the answer plays no part in any list, order or brief: outside its own part it is only read back as the page opens and forgotten at a tap', (ui.replace(sec, '').match(/\bABOUT\b/g) || []).length, 2);
  check('engine: it knows nothing of the question or the answer', /\bABOUT\b|\bASK\b|askPrompt|claude\.use/.test(eng), false);
  check('page: it has its note, which says what is sent, what it uses and that nothing checks it', /\n  ask: \(\) =>/.test(ui) && /hb\('ask'\)/.test(box) && /<b>What is sent\.<\/b> Who the company is: its name, symbol, exchange, sector, industry, country and market value\. Nothing else from your file, and nothing about you/.test(ui) && /Each answer takes a little of your own Claude allowance/.test(ui) && /But nothing checks what it writes: open a source before you rely on a line\./.test(ui), true);
  check('page: "How this works" says it is the one place the page reaches outside the browser, and only at a tap', /It is the one place where this page reaches outside your browser, and it does so only when you press the button, for one company\./.test(ui), true);
  check('page: the page still makes no request of its own (no fetch, no socket)', /\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket/.test(ui.replace(/\/\* VAULT:START[\s\S]*?VAULT:END \*\//, '')), false);
  check('page: nowhere does it still say that Prism has no AI or sends nothing anywhere', /Prism has no AI|has no AI\b|Prism sends nothing anywhere/.test(html), false);
}

console.log('--- The premium desk ---');
{ // Ten tests of a company to sell puts on for the premium. An invented company that passes each of them: $3 a share,
  // worth $2 billion, 2 million shares a day, listed options, a beta of 2.8, bills covered 16 times, debt at 7% of the
  // owners' money, 750 of cash after debt against 250 spent beyond its income in a year, share count up 10%.
  const C = E.CONTROLS, ok = () => ({sym: 'SWNG', scored: true, price: 3, cap: 2e9, vol: 2e6, opt: 'Yes', beta5: 2.8, cr: 16, de: 0.07, netcash: 750, fcf: -250, sh: 0.10, industry: 'Auto Parts'});
  const P = o => E.premOf(Object.assign(ok(), o), C), t = (k, o) => P(o).t[k];
  check('desk: there are ten tests', E.P_TESTS, ['price', 'size', 'traded', 'options', 'swings', 'bills', 'debt', 'cash', 'shares', 'runway']);
  check('desk: the invented company passes all ten', [P({}).yes, P({}).on, P({}).no, P({}).unk], [10, true, [], []]);
  // 750 of cash after debt over 250 a year is 3 years
  check('desk: its cash lasts three years', P({}).runway, 3);
  check('price: $2 and $15 are in, $1.99 and $15.01 are out', [t('price', {price: 2}), t('price', {price: 15}), t('price', {price: 1.99}), t('price', {price: 15.01})], [true, true, false, false]);
  check('size: $300 million and $15 billion are in, a dollar either side is out', [t('size', {cap: 3e8}), t('size', {cap: 15e9}), t('size', {cap: 3e8 - 1}), t('size', {cap: 15e9 + 1})], [true, true, false, false]);
  check('traded: a million shares a day, not one fewer', [t('traded', {vol: 1e6}), t('traded', {vol: 999999})], [true, false]);
  check('options: listed, not listed, not known', [t('options', {opt: 'Yes'}), t('options', {opt: 'No'}), t('options', {opt: null})], [true, false, null]);
  check('swings: a beta of 1.5 passes, 1.49 does not', [t('swings', {beta5: 1.5}), t('swings', {beta5: 1.49})], [true, false]);
  check('swings: with no five-year beta the two-year one is used, then the one-year', [P({beta5: null, beta2: 2.1, beta1: 0.9}).beta, P({beta5: null, beta2: null, beta1: 0.9}).beta, t('swings', {beta5: null, beta2: null, beta1: 0.9}), t('swings', {beta5: null})], [2.1, 0.9, false, null]);
  check('bills: covered twice passes, 1.99 times does not', [t('bills', {cr: 2}), t('bills', {cr: 1.99})], [true, false]);
  check('debt: 75% of the owners\' money passes, 76% does not, and owners\' money below zero does not', [t('debt', {de: 0.75}), t('debt', {de: 0.76}), t('debt', {de: -0.3})], [true, false, false]);
  check('cash: more cash than debt is needed, not just as much', [t('cash', {netcash: 1}), t('cash', {netcash: 0}), t('cash', {netcash: -5})], [true, false, false]);
  check('shares: 15% more shares passes, 16% does not', [t('shares', {sh: 0.15}), t('shares', {sh: 0.16})], [true, false]);
  // 500 over 250 is exactly two years; 499 is a little under; a company that earns its own cash has no end date
  check('runway: two years passes, a little under does not', [t('runway', {netcash: 500}), t('runway', {netcash: 499})], [true, false]);
  check('runway: a company that earns its own cash passes, and is marked 99', [t('runway', {fcf: 10}), P({fcf: 10}).runway, P({fcf: 0}).runway], [true, 99, 99]);
  check('runway: no cash after debt while spending is no runway at all', [P({netcash: -5}).runway, t('runway', {netcash: -5})], [0, false]);
  check('runway: unknown without a cash-flow figure', [P({fcf: null}).runway, t('runway', {fcf: null})], [null, null]);
  check('desk: a test the file cannot answer is not a pass', [P({cr: null}).on, P({cr: null}).yes, P({cr: null}).unk], [false, 9, ['bills']]);
  check('desk: a company Prism does not score is not on it', [P({scored: false}).on, P({scored: false}).yes], [false, 10]);
  check('desk: one miss is named', [P({sh: 0.3}).on, P({sh: 0.3}).no], [false, ['shares']]);
  check('desk: an industry of single events is marked', [P({industry: 'Biotechnology'}).event, P({}).event], [true, false]);

  // What one file says of the price. 10 against a 200-day average of 11 is 9.1% below it.
  const tr = o => E.trendRead(o, C);
  check('drift: up 10% in six months and 9% under its average is sideways', [tr({ret6m: 0.10, price: 10, ma200v: 11}).word, Math.round(tr({ret6m: 0.10, price: 10, ma200v: 11}).off * 1e4) / 1e4], ['sideways', -0.0909]);
  check('drift: 25% and 20% are still sideways', tr({ret6m: -0.25, price: 8, ma200v: 10}).word, 'sideways');
  check('drift: down 60% and half its average is sliding', tr({ret6m: -0.60, price: 3, ma200v: 6}).word, 'sliding');
  check('drift: up 50% and above its average is climbing', tr({ret6m: 0.5, price: 12, ma200v: 10}).word, 'climbing');
  check('drift: up over six months but under its average gets no word', tr({ret6m: 0.5, price: 9, ma200v: 10}).word, null);
  check('drift: down 30% but only 10% under its average gets no word', tr({ret6m: -0.3, price: 9, ma200v: 10}).word, null);
  check('drift: a missing figure gets no word', [tr({ret6m: null, price: 9, ma200v: 10}).word, tr({ret6m: 0.1, price: 9, ma200v: null}).word], [null, null]);

  // The low end. A price of 3 between a low of 2 and a high of 6 is a quarter of the way up.
  const en = (o, rng) => E.entryRead(Object.assign({price: 3, low52: 2, high52: 6, rsi: 30, ret1w: -0.10, short: 0.21}, o), C, rng);
  check('low end: a quarter of the way up the year\'s range, a weak RSI and a quiet week', [en({}).pos, en({}).own, en({}).c, en({}).ready], [0.25, false, {low: true, rsi: true, week: true}, true]);
  check('low end: 30% of the way up is not low', [Math.round(en({price: 3.2}).pos * 100) / 100, en({price: 3.2}).c.low, en({price: 3.2}).ready], [0.3, false, false]);
  // the reader's own range, 2.50 to 5: a price of 3 is a fifth of the way up; 2.40 is under the floor
  check('low end: the reader\'s own range is used when there is one', [en({}, [2.5, 5]).own, en({}, [2.5, 5]).pos, en({}, [2.5, 5]).lo, en({}, [2.5, 5]).hi], [true, 0.2, 2.5, 5]);
  check('low end: a price under the reader\'s floor has broken the range, and is not "low"', [en({price: 2.4}, [2.5, 5]).broke, en({price: 2.4}, [2.5, 5]).c.low, en({price: 2.4}, [2.5, 5]).ready], [true, false, false]);
  check('low end: a range with its top under its floor is not a range', [en({}, [5, 2.5]).own, en({}, [0, 5]).own, en({}, null).own], [false, false, false]);
  check('low end: an RSI of 25 to 45', [en({rsi: 25}).c.rsi, en({rsi: 45}).c.rsi, en({rsi: 24}).c.rsi, en({rsi: 46}).c.rsi, en({rsi: null}).c.rsi], [true, true, false, false, null]);
  check('low end: a week between down 20% and up 5%', [en({ret1w: -0.20}).c.week, en({ret1w: 0.05}).c.week, en({ret1w: -0.21}).c.week, en({ret1w: 0.06}).c.week], [true, true, false, false]);
  check('low end: short interest of 8% to 35% is noted, and is no condition', [en({}).shorted, en({short: 0.05}).shorted, en({short: null}).shorted, en({short: 0.5}).ready], [true, false, null, true]);
  check('low end: no range in the file, no place in it', [en({low52: null}).pos, en({low52: null}).c.low, en({low52: null}).ready], [null, null, false]);

  // The playbook's own worked example: a $2.50 strike, 10 cents of premium, 30 days, 10 contracts.
  // 1,000 shares: $100 taken in, $2,500 set aside, 4% of it, 4% x 365 / 30 = 48.67% carried over a year,
  // break-even $2.40, and $2,400 lost if the shares fall to nothing.
  const pu = E.putSums(2.5, 0.10, 30, 10);
  check('put: 10 contracts are 1,000 shares', pu.shares, 1000);
  check('put: $100 taken in', pu.got, 100, 1e-9); check('put: $2,500 set aside', pu.cash, 2500, 1e-9);
  check('put: the premium is 4% of the cash', pu.cycle, 0.04, 1e-12); check('put: 48.67% carried over a year', pu.year, 0.486667, 1e-6);
  check('put: break-even at $2.40', pu.even, 2.40, 1e-9); check('put: $2,400 at most to lose', pu.worst, 2400, 1e-9);
  check('put: no sums without a strike, a premium, days or contracts', [E.putSums(0, 0.1, 30, 1), E.putSums(2.5, null, 30, 1), E.putSums(2.5, 0.1, 0, 1), E.putSums(2.5, 0.1, 30, 0), E.putSums(2.5, 2.5, 30, 1)], [null, null, null, null, null]);
  check('put: a premium of nothing is still a put', E.putSums(10, 0, 30, 1).cycle, 0);

  // on the invented sector: the desk is its own list and moves nobody else
  const T = '2026-11-12', add = (r, i) => Object.assign(r, {beta5: 2.5, beta2: 2, beta1: 1.8, cr: 5, de: 0.1, rsi: 30 + i % 20, ret3m: -0.1, ret6m: i % 2 ? -0.5 : 0.05, low52: r.price * 0.9, high52: r.price * 2, ma200v: r.price * (i % 2 ? 2 : 1), opt: 'Yes', vol: 5e6});
  const plain = E.run(universe(), {}, {today: T}), rich = E.run(universe().map(add), {}, {today: T, ranges: {STAR: [1, 2]}});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.moon, r.slipping, r.impg, r.ceiling, r.blocks, r.hold, r.flags];
  check('desk: every company is scored, graded and listed the same with or without its columns', rich.rows.map(key), plain.rows.map(key));
  const mp = E.memberships(plain.rows, ['Q', 'V', 'S', 'P', 'T']), mr = E.memberships(rich.rows, ['Q', 'V', 'S', 'P', 'T']);
  check('desk: the other lists are the same', Object.keys(mp).filter(k => !['prem', 'ready', 'broke', 'put'].includes(k) && JSON.stringify(mp[k]) !== JSON.stringify(mr[k])), []);
  check('desk: without its columns nobody is on it, and the file is known to lack them', [mp.prem, plain.can.prem, rich.can.prem], [[], false, true]);
  check('desk: every row carries the three readings', rich.rows.every(r => r.prem && r.trend6 && r.entry), true);
  check('desk: a company with a data warning is on no list of it', rich.rows.filter(r => r.hold && mr.prem.includes(r.sym)).map(r => r.sym), []);
  check('desk: "low in its range" is kept only for companies on the desk', mr.ready.filter(s => !mr.prem.includes(s)), []);
  check('desk: the reader\'s own range reaches the engine', [rich.rows.find(r => r.sym === 'STAR').entry.own, rich.rows.find(r => r.sym === 'F3').entry.own], [true, false]);

  // countries the reader leaves out: set aside from every list, however the name is typed
  const land = (r, i) => Object.assign(r, {country: i % 3 === 0 ? 'Atlantis' : 'United States'}), out = E.run(universe().map(land), {}, {today: T, excludeCountry: {atlantis: 1}}), inn = E.run(universe().map(land), {}, {today: T});
  check('countries: a company based in a country left out is set aside', out.rows.filter(r => r.country === 'Atlantis').every(r => r.lane === 'excluded' && !r.scored && !r.alist && !r.prem.on), true);
  check('countries: the others are untouched in their lane', out.rows.filter(r => r.country !== 'Atlantis').map(r => r.lane), inn.rows.filter(r => r.country !== 'Atlantis').map(r => r.lane));
  check('countries: nothing is left out unless the reader says so', inn.rows.some(r => r.lane === 'excluded'), false);

  // the page
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const body = ui.slice(ui.indexOf('function premBox(r) {'), ui.indexOf('function putPatch(sym) {'));
  const lines = ui.slice(ui.indexOf('const PD = {'), ui.indexOf('const premShown')), whys = ui.slice(ui.indexOf('const PD_WHY = {'), ui.indexOf('P_TESTS.forEach(k => { HELP['));
  check('page: each of the ten tests has its line and its note', E.P_TESTS.filter(k => !new RegExp('\\n  ' + k + ": \\['").test(lines) || !new RegExp('\\n  ' + k + ": \\['").test(whys)), []);
  check('page: the notes of the ten tests are made for each of them', /P_TESTS\.forEach\(k => \{ HELP\['d_' \+ k\] = b =>/.test(ui), true);
  const notes = ['premdesk', 'd_drift', 'd_six', 'd_off', 'd_low', 'd_pos', 'd_rsi', 'd_week', 'd_short', 'd_range', 'd_chain', 't_drift', 't_low', 't_floor', 't_event', 'putbox', 'u_got', 'u_cash', 'u_cycle', 'u_year', 'u_even', 'u_worst'];
  check('page: every other line of the desk and of a put has its note', notes.filter(k => !new RegExp('\\n  ' + k + ': (b|\\(\\)) =>').test(ui)), []);
  check('page: and every one of those notes is used', notes.filter(k => !new RegExp("'" + k + "'").test(ui.replace(new RegExp('\\n  ' + k + ': (b|\\(\\)) =>'), ''))), []);
  check('page: the desk adds nothing up into a score', /\bscore\b|weighted|points out of/i.test(body), false);
  check('page: Prism never suggests a strike, and says so in both boxes', (body.match(/never suggests a strike/g) || []).length >= 2, true);
  check('page: the list says a range can break', /A range holds until it breaks, and one break can cost more than many premiums/.test(ui), true);
  check('page: the yearly rate is said to be no forecast', /It is a way to compare puts, not what you will earn/.test(ui), true);
  check('page: the reader\'s ranges, puts and countries are kept, and saved in the encrypted copy', /rng: \{\}, puts: \{\}, noCountry: ''/.test(ui) && /rng: S\.rng, puts: S\.puts, noCountry: S\.noCountry/.test(ui) && /\['track', 'kind', 'own', 'rivals', 'myp', 'rng', 'puts'\]/.test(ui), true);
  check('page: no country is left out by Prism itself', /noCountry: ''/.test(ui) && !/excludeCountry: \{[a-z]/.test(ui), true);
  check('page: the desk is its own entry of the Show menu, and of the scorecard and of what changed', /<option value="prem">Premium desk \(/.test(ui) && /prem: 'Premium desk'/.test(ui) && /\['prem', H\.prev\.can && H\.prev\.can\.prem\]/.test(ui), true);
}

console.log('--- Boring businesses whose margins hold ---');
{ // The owner asked (2026-12-29) for boring businesses whose product is a small part of what their customers spend and
  // something those customers cannot run without, so that price rises are painless. A file can see neither fact. It can
  // see the trace: eight marks, all needed. An invented company that has each of them: a business-services firm whose
  // sales grew 5% over the year (6%, 7% and 4% a year over three, five and ten), in profit for 14 years, with a beta of
  // 0.7, a gross margin of 50% (gross profit up 6%), 20% of sales kept as operating profit and 18% earned on capital.
  const C = E.CONTROLS, ok = () => ({sym: 'QDSL', scored: true, industry: 'Specialty Business Services', revg: 0.05, revg3: 0.06, revg5: 0.07, revg10: 0.04, py: 14, beta5: 0.7, gm: 0.50, gpg: 0.06, om: 0.20, roic: 0.18});
  const B = o => E.boringRead(Object.assign(ok(), o), C), t = (k, o) => B(o).t[k];
  check('boring: there are eight marks, four on whether it is boring and four on whether its margins hold', E.B_MARKS, ['steady', 'years', 'calm', 'trade', 'margin', 'held', 'keeps', 'returns']);
  check('boring: the pass marks are starting points kept in the controls', [C.bo_lo, C.bo_hi, C.bo_years, C.bo_beta, C.bo_gm, C.bo_slip, C.bo_om, C.bo_roic], [0, 0.15, 10, 1, 0.35, 0.005, 0.12, 0.12]);
  check('boring: the invented company has all eight', [B({}).yes, B({}).on, B({}).no, B({}).unk], [8, true, [], []]);
  // the slowest and the fastest of the four stretches: 4% and 7%
  check('boring: its slowest and its fastest stretch of growth', [B({}).lo, B({}).hi], [0.04, 0.07]);
  // the margin a year before is worked back: 50% x 1.05 / 1.06 = 49.528%
  check('boring: the gross margin a year before is worked back from the growth of sales and of gross profit', B({}).ago, 0.50 * 1.05 / 1.06, 1e-12);
  check('boring: 49.528%, to three places', Math.round(B({}).ago * 1e5) / 1e5, 0.49528);
  // steady sales: every stretch the file gives must lie between no growth and 15% a year
  check('steady: no growth passes, a small fall does not', [t('steady', {revg: 0}), t('steady', {revg: -0.001})], [true, false]);
  check('steady: 15% a year passes, 15.1% does not', [t('steady', {revg5: 0.15}), t('steady', {revg5: 0.151})], [true, false]);
  check('steady: a boom or a fall over three or ten years counts too', [t('steady', {revg3: 0.20}), t('steady', {revg10: -0.01})], [false, false]);
  check('steady: three and ten years are not needed, one and five are', [t('steady', {revg3: null, revg10: null}), t('steady', {revg: null}), t('steady', {revg5: null})], [true, null, null]);
  check('years: ten years of profit pass, nine do not, none known is unknown', [t('years', {py: 10}), t('years', {py: 9}), t('years', {py: null})], [true, false, null]);
  check('calm: a beta of 1 passes, 1.01 does not', [t('calm', {beta5: 1}), t('calm', {beta5: 1.01})], [true, false]);
  check('calm: with no five-year beta the two-year one is used, then the one-year', [B({beta5: null, beta2: 0.9, beta1: 1.6}).beta, t('calm', {beta5: null, beta2: 0.9, beta1: 1.6}), B({beta5: null, beta2: null, beta1: 1.6}).beta, t('calm', {beta5: null, beta2: null, beta1: 1.6}), t('calm', {beta5: null})], [0.9, true, 1.6, false, null]);
  check('trade: a cyclical industry misses, any other passes, none is unknown', [t('trade', {industry: 'Steel'}), t('trade', {industry: 'Semiconductors'}), t('trade', {industry: 'Waste Management'}), t('trade', {industry: null})], [false, false, true, null]);
  check('margin: 35% passes, 34.9% does not, no figure is unknown', [t('margin', {gm: 0.35, gpg: 0.05}), t('margin', {gm: 0.349, gpg: 0.05}), t('margin', {gm: null})], [true, false, null]);
  // held: gross profit growing as fast as sales leaves the margin where it was. Growing 4.5% against 5% it was
  // 50% x 1.05 / 1.045 = 50.24%, a quarter of a point higher: inside the half point allowed. Growing 3% it was
  // 50% x 1.05 / 1.03 = 50.97%, nearly a point higher: outside.
  check('held: the same margin passes, a quarter of a point lower passes, nearly a point lower does not', [t('held', {gpg: 0.05}), t('held', {gpg: 0.045}), t('held', {gpg: 0.03})], [true, true, false]);
  check('held: a margin that widened passes', t('held', {gpg: 0.12}), true);
  check('held: with no growth in gross profit, or none in sales, there is nothing to work back from', [t('held', {gpg: null}), t('held', {gpg: -1}), t('held', {revg: null}), B({gpg: null}).ago], [null, null, null, null]);
  check('keeps: 12% of sales passes, 11.9% does not, no figure is unknown', [t('keeps', {om: 0.12}), t('keeps', {om: 0.119}), t('keeps', {om: null})], [true, false, null]);
  check('returns: 12% on capital passes, 11.9% does not, no figure is unknown', [t('returns', {roic: 0.12}), t('returns', {roic: 0.119}), t('returns', {roic: null})], [true, false, null]);
  check('boring: a mark the file cannot answer is not a pass', [B({roic: null}).on, B({roic: null}).yes, B({roic: null}).unk], [false, 7, ['returns']]);
  check('boring: one miss is named', [B({beta5: 1.4}).on, B({beta5: 1.4}).no], [false, ['calm']]);
  check('boring: a company Prism does not score is not on the list, whatever its marks', [B({scored: false}).on, B({scored: false}).yes], [false, 8]);
  // a power company: wide and steady margins, a calm share, and 6% earned on the large sums tied up in it
  check('boring: a regulated power company falls out on its return on capital alone', [B({industry: 'Utilities - Regulated Electric', roic: 0.06}).on, B({industry: 'Utilities - Regulated Electric', roic: 0.06}).no], [false, ['returns']]);
  // who it sells to: a rough label from the industry. It is shown and it orders the list; it is not a mark.
  check('sells to: other businesses, the public, a label Prism does not know, no label', [E.sellsTo({industry: 'Specialty Business Services'}), E.sellsTo({industry: 'Restaurants'}), E.sellsTo({industry: 'Lunar Mining'}), E.sellsTo({}), E.sellsTo(null)], ['business', 'public', null, null, null]);
  check('sells to: it is carried on the reading and changes no mark', [B({}).to, B({industry: 'Packaged Foods'}).to, B({industry: 'Packaged Foods'}).on, B({industry: 'Packaged Foods'}).yes], ['business', 'public', true, 8]);
  check('sells to: every label counted as selling to the public is a label Prism knows', Object.keys(E.TO_PUBLIC).filter(k => !E.KIND_OF[k]), []);
  check('sells to: drug makers, shops, restaurants, household goods, telecoms and regulated utilities sell to the public', ['Drug Manufacturers - General', 'Specialty Retail', 'Restaurants', 'Household & Personal Products', 'Telecom Services', 'Utilities - Regulated Water'].map(i => E.sellsTo({industry: i})), ['public', 'public', 'public', 'public', 'public', 'public']);
  check('sells to: distributors, instrument makers, business software and waste hauliers sell to businesses', ['Industrial Distribution', 'Scientific & Technical Instruments', 'Software - Application', 'Waste Management', 'Financial Data & Stock Exchanges'].map(i => E.sellsTo({industry: i})), ['business', 'business', 'business', 'business', 'business']);

  // In a file. Five invented companies beside the invented sector, which has none of the columns the marks read:
  // one with all eight marks ($5B), one that sells to the public ($5B), one too small for the default size ($1B),
  // one with a data warning (a cash yield of 40%), and one whose share is not calm.
  const T = '2026-12-29', dull = (sym, o) => mk(sym, Object.assign({name: sym + ' Services', sector: 'Industrials', industry: 'Specialty Business Services', revg: 0.05, revg5: 0.06, py: 14, beta5: 0.7, gm: 0.50, gpg: 0.05, om: 0.20, roic: 0.18}, o || {}));
  const five = () => [dull('DULA'), dull('DULB', {sector: 'Consumer Cyclical', industry: 'Restaurants'}), dull('DULC', {cap: 1e9}), dull('DULD', {fcfy: 0.40}), dull('DULE', {beta5: 1.4})];
  const plain = E.run(universe(), {}, {today: T}), rich = E.run(universe().concat(five()), {}, {today: T}), by = {}; rich.rows.forEach(r => { by[r.sym] = r; });
  check('file: the list is offered only when the file has what the marks read', [plain.can.boring, rich.can.boring], [false, true]);
  check('file: and not when one of those columns is missing', ['gm', 'gpg', 'om', 'roic', 'py', 'revg5', 'beta5'].map(k => E.run(universe().concat(five()).map(r => { delete r[k]; return r; }), {}, {today: T}).can.boring), [false, false, false, false, false, false, false]);
  check('file: a two-year or a one-year beta will do for the file', [E.run(five().map(r => { r.beta2 = r.beta5; delete r.beta5; return r; }), {}, {today: T}).can.boring, E.run(five().map(r => { r.beta1 = r.beta5; delete r.beta5; return r; }), {}, {today: T}).can.boring], [true, true]);
  check('file: every company carries its reading', rich.rows.filter(r => !r.bo || r.bo.t == null).length, 0);
  check('file: four of the five have all eight marks, and the fifth misses one', ['DULA', 'DULB', 'DULC', 'DULD', 'DULE'].map(k => [by[k].bo.on, by[k].bo.yes]), [[true, 8], [true, 8], [true, 8], [true, 8], [false, 7]]);
  check('file: no company of the invented sector is on it: an unknown mark is not a pass', rich.rows.filter(r => /^F\d+$/.test(r.sym) && r.bo.on).length, 0);
  const M = E.memberships(rich.rows, ['Q', 'V', 'S', 'P', 'T']);
  check('file: the list keeps the large companies without a data warning', M.boring, ['DULA', 'DULB']);
  check('file: the smaller one is in a smaller size group, and the fourth carries a data warning', [by.DULC.pool, by.DULD.hold], ['ext', true]);
  // it feeds nothing else: the same companies are graded and listed the same when the marks all fail
  const flat = E.run(universe().concat(five().map(r => Object.assign(r, {beta5: 3}))), {}, {today: T});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.put, r.moon, r.slipping, r.trend, r.impg, r.ceiling, r.blocks, r.hold];
  check('file: with a beta of 3 none is on the list', E.memberships(flat.rows, ['Q', 'V', 'S', 'P', 'T']).boring, []);
  { const strip = m => { const o = Object.assign({}, m); delete o.boring; delete o.prem; return o; };      // the premium desk reads the beta too
    check('boring: it plays no part in any test, grade or other list', [JSON.stringify(flat.rows.map(key)) === JSON.stringify(rich.rows.map(key)), JSON.stringify(strip(E.memberships(flat.rows, ['Q', 'V', 'S', 'P', 'T']))) === JSON.stringify(strip(M))], [true, true]); }
  { const fn = eng.slice(eng.indexOf('function boringRead(r, C) {'), eng.indexOf('/* Has the business started to weaken?'));
    check('engine: the reading looks at the business and at how calm the share is, never at the price', [...new Set(fn.match(/\br\.[a-zA-Z0-9_]+/g) || [])].sort(), ['r.beta1', 'r.beta2', 'r.beta5', 'r.gm', 'r.gpg', 'r.industry', 'r.om', 'r.py', 'r.revg', 'r.revg10', 'r.revg3', 'r.revg5', 'r.roic', 'r.scored']);
    check('engine: it is read once for each company, and only the list itself reads it', [(eng.match(/boringRead\(/g) || []).length, (eng.match(/\br\.bo\b/g) || []).length, /if \(r\.pool === 'main' && r\.bo && r\.bo\.on\) out\.boring\.push\(r\.sym\);/.test(eng)], [2, 3, true]); }
  // two files: who joined and who left
  { const later = E.run(universe().concat(five().map(r => r.sym === 'DULA' ? Object.assign(r, {gm: 0.30}) : r.sym === 'DULE' ? Object.assign(r, {beta5: 0.9}) : r)), {}, {today: T});
    const ch = E.changes(M, E.memberships(later.rows, ['Q', 'V', 'S', 'P', 'T']));
    check('two files: a company whose margin narrowed leaves, and one whose share calmed down joins', [ch.boring.in, ch.boring.out], [['DULE'], ['DULA']]);
    check('two files: a file read before the list existed is not compared', E.changes((() => { const o = Object.assign({}, M); delete o.boring; return o; })(), M).boring, undefined);
    const card = E.cardStep(null, T, rich.rows, M);
    check('scorecard: the list is carried like any other', [Object.keys(card.ent.boring || {}).sort(), (card.ent.boring.DULA || [])[0], (card.ent.boring.DULA || [])[1]], [['DULA', 'DULB'], T, 100]); }

  // the page
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const sec = ui.slice(ui.indexOf('/* ---------- boring businesses whose margins hold ----------'), ui.indexOf('/* ---------- take it to a chat ----------'));
  const box = sec.slice(sec.indexOf('function boringBox(r, lead) {'), sec.indexOf('const bPass = '));
  check('page: the section and the box are there', [sec.length > 5000, box.length > 2000], [true, true]);
  check('page: the list is under Show with the businesses worth owning, when the file can answer it', /\(RES\.can\.boring \? '<option value="boring">Boring, with margins that hold \(' \+ cnt\('boring'\) \+ '\)<\/option>' : ''\) \+ '<\/optgroup>' \+/.test(ui) && /if \(v === 'boring' && !RES\.can\.boring\) return '';/.test(ui), true);
  check('page: it follows the size chosen, hides data warnings and ignores the five-question blocks', /loose = a \|\| own \|\| view === 'boring';/.test(ui) && /if \(view === 'boring'\) return base\.filter\(r => r\.bo && r\.bo\.on\);/.test(ui), true);
  check('page: its title, and an opening sentence that says some on the list cannot raise their prices', /' boring business whose margins hold' : ' boring businesses whose margins hold'\)/.test(ui) && /the trace left by a business that can raise its prices, and by some that cannot\. Those that sell to other businesses come first\./.test(ui), true);
  // its own order: 20 for selling to businesses, 10 for an unknown label, 0 for the public, plus the gross margin
  { const LS = new Function('const LISTSORT = {};\n' + ui.match(/LISTSORT\.boring = r => [^\n]*;/)[0] + '\nreturn LISTSORT.boring;')();
    check('page: best fit puts those that sell to businesses first, then the widest gross margin', [LS({bo: {to: 'business'}, gm: 0.40}), LS({bo: {to: null}, gm: 0.90}), LS({bo: {to: 'public'}, gm: 0.90}), LS({bo: {to: 'business'}, gm: 0.60}) > LS({bo: {to: 'business'}, gm: 0.40})], [24, 19, 9, true]); }
  check('page: a row gives the margin now and a year before, what is kept, the growth, the years and the return', /'Gross margin ' \+ p0\(r\.gm\) \+ \(B\.ago != null \? ' \(' \+ p0\(B\.ago\) \+ ' a year before\)' : ''\) \+ ' · keeps ' \+ p0\(r\.om\) \+ ' of sales'/.test(ui) && /' a year · profitable ' \+ r\.py \+ ' years · earns ' \+ p0\(r\.roic\) \+ ' on its capital'/.test(ui), true);
  check('page: and says who it sells to with a tag that opens its note', /if \(sellsTag\(r\)\) pills\.push\(sellsTag\(r\)\);/.test(ui) && /const SELLS = \{business: \['good', 't_tobiz', 'Sells to businesses'\], public: \['mute', 't_topub', 'Sells to the public'\]\};/.test(sec) && /\n  t_tobiz: b =>/.test(sec) && /\n  t_topub: b =>/.test(sec), true);
  check('page: each tag\'s note says the label is rough', (sec.match(/The label is the data provider\\'s and can be rough\./g) || []).length >= 2 && /The label is rough: a company filed here may sell to businesses all the same\./.test(sec), true);
  // the box in a company's page
  check('page: the box is a fold with its gist, open when its list is on show', /<details class="dbox fold" data-boring="' \+ sym \+ '" data-keep="' \+ esc\(key\) \+ '"' \+ keepOpen\(key, !!lead\) \+ '><summary>Can it raise its prices\?' \+ hb\('boringbox'\) \+ '<span class="gist">'/.test(box) && /key = 'bo:' \+ r\.sym/.test(box), true);
  check('page: it is offered for a company on the list, one mark short of it, or any scored company while the list is on show', /const boringShown = r => RES\.can\.boring && !!r\.bo && r\.scored && \(r\.bo\.on \|\| r\.bo\.yes >= B_MARKS\.length - 1 \|\| viewNow\(\) === 'boring'\);/.test(sec), true);
  check('page: every mark has its line, and every line a name that opens its note', E.B_MARKS.filter(k => !new RegExp('\\n  ' + k + ": \\['[A-Z]").test(sec) || !new RegExp('\\n  b_' + k + ': b => ').test(sec)), []);
  check('page: no note is left over', (sec.match(/\n  b_[a-z]+: b => /g) || []).map(x => x.trim().slice(2).split(':')[0]).sort(), E.B_MARKS.slice().sort());
  check('page: the names open the notes, four marks to a group', /tipFor\(r, 'b_' \+ k, BO\[k\]\[0\]\)/.test(box) && /'<h5>Is it boring\?<\/h5>' \+ kv\(B_MARKS\.slice\(0, 4\)\) \+ '<h5>Do its margins hold\?<\/h5>' \+ kv\(B_MARKS\.slice\(4\)\)/.test(box), true);
  check('page: a mark is a tick, a cross or a question mark, and a question mark is said not to count', /mark = v => v === true \? '✓' : v === false \? '✗' : '\?'/.test(box) && /and a mark it cannot answer does not count/.test(box), true);
  check('page: the pass marks in the lines and the notes come from the settings', ['bo_lo', 'bo_hi', 'bo_years', 'bo_beta', 'bo_gm', 'bo_slip', 'bo_om', 'bo_roic'].filter(k => (sec.match(new RegExp('C\\.' + k + '\\b', 'g')) || []).length < 2), []);
  check('page: and none is typed in', /needs \d|\d+%|\d+ years|\d\.\d of a point/.test(sec.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\$100/g, '').replace(/One year|ten years|Ten years/g, '')), false);
  check('page: the box names the three things a file cannot tell, and where to take them', ['<b>How big its bill is for its customers:</b>', '<b>What stops for them without it:</b>', '<b>Whether it has raised its prices</b>', '<b>Take it to a chat</b> carries all three.', '<b>Deeper dive</b> has its annual report read'].filter(x => !box.includes(x)), []);
  check('page: Ask Claude is named only where the page can ask', /\(STANDALONE \? '' : 'On the claude\.ai link, <b>Ask Claude<\/b>, at the top, asks the first two\. '\)/.test(box), true);
  check('page: it says what else leaves the same trace, that one year proves little, that nothing is tested and that there is no score', /Other things leave the same trace: a patent, a famous name, a regulated price, a lack of rivals\./.test(box) && /One year of a margin that held proves little/.test(box) && /No mark here has been tested, and nothing is added up into a score\./.test(box), true);
  check('page: the box has its note, which says the price plays no part and that it is not advice', /\n  boringbox: \(\) =>/.test(sec) && /The business alone is judged: the price plays no part\. No mark here has been tested, nothing is added up into a score, and none of it is advice\./.test(sec) && /So the marks find companies to look into\. They do not settle the question\./.test(sec), true);
  check('page: nothing in it tells the reader what to do, and no list is called proven', /recommend|should (buy|own|sell)|\bbuy\b|worth buying|fair value|price target|proven|will rise|safe\b/i.test(sec.replace(/\/\*[\s\S]*?\*\//g, '')), false);
  check('page: it names no score and no rank of its own', /score of|out of 8 points|\brating\b|\branked\b/i.test(sec.replace(/\/\*[\s\S]*?\*\//g, '')), false);
  // its place on a company's page
  { const lay = ui.slice(ui.indexOf('const LEAD = v =>'), ui.indexOf('function setVerdict('));
    const L2 = new Function(lay.match(/const LEADS = \{[^\n]*?\}, BOXES = \[[^\]]*\];/)[0] + '\nreturn {LEADS: LEADS, BOXES: BOXES};')();
    const isMoon = v => v === 'moon' || /^m_/.test(v), LEAD = new Function('isMoon', 'AVIEW', lay.match(/const LEAD = v => [^\n]*;/)[0] + '\nreturn LEAD;')(isMoon, {A: 1, sale: 1, put: 1});
    check('page: the list leads with its own box, which keeps its place after the A-class box on every other list', [LEAD('boring'), L2.LEADS.boring, L2.BOXES.indexOf('boring') - L2.BOXES.indexOf('a')], ['boring', ['boring'], 1]);
    check('page: the box is open on its own list and a fold elsewhere', /boring: \(\) => boringBox\(r, lead === 'boring'\)/.test(lay), true); }
  check('page: a guide link can open the list and the box', /\['sale', 'put', 'A', '', 'near', 'moon', 'prem', 'boring'\]\.includes\(v\)/.test(ui) && /boring: \['\[data-boring\]', 'bo:'\]/.test(ui), true);
  // two files, the scorecard, the settings
  check('page: the list has a version of its own, kept with each file\'s lists', /const BORING_V = 1;/.test(ui) && /bv: BORING_V\}/.test(ui), true);
  check('page: "What changed" and the New tag compare it only with a file read under the same marks', /const canB = two && !!\(H\.prev\.can && H\.prev\.can\.boring && H\.prev\.bv === BORING_V\);/.test(ui) && /\['boring', canB\]/.test(ui) && /canKey === 'boring' \? H\.prev\.bv === BORING_V/.test(ui), true);
  check('page: a company that leaves is told which marks it now misses', /if \(id === 'boring'\) \{ const miss = r\.bo \? r\.bo\.no\.concat\(r\.bo\.unk\) : \[\]; return miss\.length \? 'now misses: ' \+ miss\.map\(boName\)\.join\(', '\) : 'no longer has all eight marks'; \}/.test(ui), true);
  check('page: the scorecard and "What changed" know its name', /boring: 'Boring, with margins that hold'/.test(ui), true);
  { const CTL = ui.slice(ui.indexOf('const CTL = ['), ui.indexOf('];', ui.indexOf('const CTL = [')));
    check('page: four of its pass marks can be changed under Settings', ['bo_gm', 'bo_om', 'bo_beta', 'bo_hi'].filter(k => !new RegExp("\\['" + k + "', 'Boring businesses: ").test(CTL)), []); }
  check('page: the notes of Show, of a row and of Order speak of it', /<b>Boring, with margins that hold<\/b>: steady, calm businesses whose wide margins held\./.test(ui) && /v === 'boring' \? 'The first line gives the gross margin now and a year before/.test(ui) && /On the list of boring businesses it is those that sell to other businesses first, then the widest gross margin\./.test(ui), true);
  { const how = ui.slice(ui.indexOf("'<div><b>Boring businesses whose margins hold.</b>"), ui.indexOf("'<div><b>One worry, many names.</b>"));
    check('page: "How this works" explains the list from the settings, and says what else leaves the same trace', how.length > 800 && ['C.bo_lo', 'C.bo_hi', 'C.bo_years', 'C.bo_beta', 'C.bo_gm', 'C.bo_slip', 'C.bo_om', 'C.bo_roic'].every(k => how.includes(k)) && /The business alone is judged: the price plays no part, and the list feeds no other list\./.test(how) && /The marks are starting points and none has been tested\./.test(how), true); }
  // the brief for a chat, and the reading of the filings
  { const fn = ui.slice(ui.indexOf('function chatBrief(r) {'), ui.indexOf('function chatBox(r) {'));
    check('brief: a company on the list gets a section with its marks, who it sells to and what the file cannot see', /const dull = !!\(RES\.can\.boring && r\.bo && r\.bo\.on\);/.test(fn) && /sec\('AS A BORING BUSINESS WHOSE MARGINS HOLD \(I am looking for one that can raise its prices and keep its customers\)'\);/.test(fn) && /Going by its industry label, it sells mostly to other businesses\./.test(fn) && /My file cannot see how big its bill is for its customers, what would stop for them without it, or whether it has raised its prices\./.test(fn), true);
    check('brief: and its first pointed question is whether the margin held because it can raise its prices, or for another reason', /if \(dull\) Q\('Its margins have held\. Is that because it can raise its prices\? Has it raised them in the past three years, by how much, and did its customers stay\? Or is there another reason: a patent, a famous name, a regulated price, a long contract, few rivals\? What has its gross margin been in each of the past ten years\?'\);/.test(fn) && fn.indexOf("if (dull) Q('Its margins have held.") < fn.indexOf("if (desk) { Q('Has the price really been moving in a range"), true); }
  { const reading = fs.readFileSync(path.join(__dirname, '..', 'tools', 'research', 'READING.md'), 'utf8');
    check('reading: a reader of the filings is asked how large the product is in its customers\' costs, in the filing\'s own words', /So where the filing says how large its product is in its customers' costs, what the product does in their operations, or that it raised its prices, give that too, in the filing's own words\./.test(reading), true); }
}

console.log('--- Moonshots on the invented sector ---');
{ const C = E.CONTROLS;
  // on the invented sector: the lists of the six ways, and the year's doublers
  const T = '2026-11-12', mk = (r, i) => Object.assign(r, {vol: 5e6, cash: r.cap * 0.2, revgq: i % 3 ? 0.30 : 0.05, revgn: 0.20, gm: 0.50, om: 0.25, ret1m: i % 4 ? 0.01 : 0.25, ret3m: i % 4 ? 0.02 : 0.40, ret1y: i === 1 ? 1.2 : i % 5 === 0 ? -0.6 : 0.1});
  const res = E.run(universe().map(mk), {}, {today: T}), mem = E.memberships(res.rows, ['Q', 'V', 'S', 'P', 'T']);
  check('lists: every moonshot is on the list of each way it comes in by, and on no other', res.rows.filter(r => r.moon).every(r => E.M_WAYS.every(k => mem['m_' + k].includes(r.sym) === r.ms.on.includes(k))) && mem.moon.length > 0, true);
  check('lists: the moonshot list is the six ways together', mem.moon.slice().sort(), [...new Set(E.M_WAYS.reduce((a, k) => a.concat(mem['m_' + k]), []))].sort());
  check('lists: a company with a data warning is on none', res.rows.filter(r => r.hold && r.moon).length, 0);
  const yr = res.rows.filter(r => r.lane !== 'shell' && r.primary !== false && r.price > 0 && r.ret1y != null);
  check('year: how many shares doubled and how many lost half, among those with a year behind them', [res.year.n, res.year.up, res.year.down], [yr.length, yr.filter(r => r.ret1y >= 1).length, yr.filter(r => r.ret1y <= -0.5).length]);
  check('year: the invented sector has one of each kind at least', res.year.up >= 1 && res.year.down >= 1, true);
  // the moonshot reading feeds nothing else: the same companies are scored, graded and listed whatever the marks
  // A company under the smallest size Prism asks the five questions can still be a moonshot: the lists have a floor
  // of their own. TINY is worth $100 million, which is that floor exactly. It has no sector ranks and no ceiling.
  { const by = {}; res.rows.forEach(r => { by[r.sym] = r; }); const up = E.run(universe().map(mk), {ms_min: 2e8}, {today: T}).rows.find(r => r.sym === 'TINY');
    check('small: a company set aside only for its size can be a moonshot, and is on the lists', [by.TINY.aside, by.TINY.scored, by.TINY.moon, by.TINY.ms.on, mem.moon.includes('TINY'), mem.m_grow.includes('TINY')], ['micro', false, true, ['grow'], true, true]);
    check('small: it still has no sector ranks, no answers to the five questions and no entry ceiling', [by.TINY.Q == null, by.TINY.g == null, by.TINY.ceiling == null, mem.all.includes('TINY')], [true, true, true, false]);
    check('small: with the floor raised to $200 million it is no moonshot', [up.moon, up.ms.t.size], [false, false]);
    check('small: a bank, a second share class and a company with no market value stay off, whatever their figures', res.rows.filter(r => r.moon && r.aside && r.aside !== 'micro').map(r => r.sym), []); }
  // the sixth way needs five columns of the file; without them the page does not offer its list
  { const full = E.run(universe().map(r => Object.assign(r, {epsg: 0.2, analysts: 3, om: 0.2, oig: 0.1})), {}, {today: T}), part = E.run(universe().map(r => Object.assign(r, {epsg: 0.2, om: 0.2, oig: 0.1})), {}, {today: T});
    check('quiet: the file is known to have the figures for it, or to lack them', [res.can.quiet, part.can.quiet, full.can.quiet], [false, false, true]);
    // STAR: worth $5 billion, sales up 10%, a 40% return on capital, spare cash of 6% of its value, more cash than
    // debt, a share count down 5%; with profit per share up 20% and three analysts it has all nine marks
    check('quiet: the invented sector\'s best small company is found, and nobody is without the analysts column', [full.rows.filter(r => r.ms.on.includes('quiet')).map(r => r.sym), part.rows.filter(r => r.ms.on.includes('quiet')).length], [['STAR'], 0]); }
  const strict = E.run(universe().map(mk), {ms_grow_q: 9, ms_fall: 9, ms_run_1: 9, ms_profit: 9, ms_gap: 9, ms_bet_up: 9, ms_dil_bet: -1, ms_q_eps: 9}, {today: T});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.put, r.slipping, r.impg, r.ceiling, r.blocks, r.hold, r.flags, r.prem, r.entry];
  check('moon: with marks nobody can meet, nobody is a moonshot', strict.rows.filter(r => r.moon).map(r => r.sym), []);
  check('moon: and every other answer about every company is unchanged', strict.rows.map(key), res.rows.map(key));

  // the page
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const MWsrc = ui.slice(ui.indexOf('const MW = {'), ui.indexOf('const isMoon ='));
  const MW = new Function(MWsrc + '\nreturn MW;')();
  check('page: each of the six ways has a name, a tag, a first check and what would make it wrong', E.M_WAYS.filter(k => !MW[k] || MW[k].length !== 4 || MW[k].some(x => typeof x !== 'string' || x.length < 6)), []);
  check('page: the ways are named in words: no letter, no code', E.M_WAYS.filter(k => /\b[A-H]\b|\bCT\b|[A-Z]{2,}\d|v\d/.test(MW[k][0] + ' ' + MW[k][1])), []);
  check('page: the Show menu has the moonshot list and a group for the six ways; the sixth is offered only when the file can judge it', /<option value="moon">Moonshots \(/.test(ui) && /<optgroup label="Moonshots, one way in at a time">' \+ M_WAYS\.filter\(k => k !== 'quiet' \|\| RES\.can\.quiet\)\.map\(k => '<option value="m_' \+ k \+ '">' \+ MW\[k\]\[0\]/.test(ui) && /if \(v === 'm_quiet' && !RES\.can\.quiet\) return 'moon';/.test(ui), true);
  check('page: the sixth way is "Growing quietly", in the menu and as a tag', [MW.quiet[0], MW.quiet[1]], ['Growing quietly', 'Growing quietly']);
  check('page: a moonshot list reaches down to its own floor, so it shows the small companies as well', /r\.scored \|\| \(isMoon\(view\) && r\.aside === 'micro'\)/.test(ui) && /\['ms_min', 'Moonshots: smallest company, \$ million', 1e-6\]/.test(ui), true);
  const lede = ui.slice(ui.indexOf('  else if (isMoon(view)) { const Y = RES.year'), ui.indexOf("  else if (view === 'prem') { title = cntc + ' on the premium desk';"));
  check('page: every moonshot list says that most disappoint, and how the year went for the shares in the file', /' Most companies like these disappoint' \+ \(Y && Y\.n \? ': over the past year ' \+ n\(Y\.up\) \+ ' shares in this file doubled and ' \+ n\(Y\.down\) \+ ' lost half\.'/.test(lede), true);
  const box = ui.slice(ui.indexOf('/* ---------- moonshots: a company\'s box ----------'), ui.indexOf('/* ---------- take it to a chat ----------'));
  // The box answers in the order a reader asks: why is it here (only the ways it comes in by, each with what to
  // check first and what would make it wrong), can it last (one line, the tests a tap further), what would a double
  // take (one line, the table a tap further). The other ways are a tap further still.
  check('page: the box says first why the company is here, with only the ways it comes in by', /h \+= '<h5>Why it is here<\/h5>' \+ ways\(M\.on\);/.test(box) && /'<b>First check:<\/b> ' \+ MW\[k\]\[2\] \+ ' <b>Wrong if:<\/b> ' \+ MW\[k\]\[3\]/.test(box), true);
  check('page: a company on no way gets all six, under "Six ways in"', /<h5>Six ways in<\/h5>' \+ ways\(M_WAYS\)/.test(box), true);
  check('page: every way and every test is a line with its note', /ks\.map\(k => '<span>' \+ tipFor\(r, 'w_' \+ k, MW\[k\]\[1\]\)/.test(box) && /TK\.map\(k => '<span>' \+ tipFor\(r, 'k_' \+ k, MT\[k\]\[0\]\)/.test(box) && /TK = \['size', 'trade', 'last', 'shares', 'sales'\]/.test(box), true);
  check('page: the tests, the table of a double and the other ways are each one tap further', /inFold\('mst:' \+ r\.sym, bad\.length > 0, 'The four tests and the sales, with its figures'/.test(box) && /inFold\('msd:' \+ /.test(box) && /'The sums: a double, a triple, fivefold and tenfold'/.test(box) && /inFold\('msw:' \+ r\.sym, false, 'The other ways in, and why it is not on them', ways\(M_WAYS\.filter\(k => !M\.on\.includes\(k\)\)\)\)/.test(box), true);
  check('page: the tests open by themselves when one is not passed', /inFold\('mst:' \+ r\.sym, bad\.length > 0,/.test(box) && /bad = TK\.filter\(k => T\[k\] !== true\)/.test(box), true);
  check('page: the box is open on a moonshot list and closed, with its gist, on any other', /keepOpen\(key, !!lead\) \+ '><summary>Is it a moonshot\?' \+ hb\('moonbox'\) \+ '<span class="gist">'/.test(box) && /moon: \(\) => moonBox\(r, lead === 'moon'\)/.test(ui), true);
  check('page: a company that spends more than it takes in is told how long its cash lasts if things go worse', /tipFor\(r, 'k_worse', 'If things go worse'\) \+ ': its cash lasts ' \+ yrsW\(st\.y1\) \+ ' years at today\\'s spending, ' \+ yrsW\(st\.y15\) \+ ' at one and a half times that, ' \+ yrsW\(st\.y2\) \+ ' at twice\.'/.test(box) && /would add about ' \+ pct\(st\.add\) \+ ' to its share count at today\\'s price/.test(box), true);
  check('page: the sums of a double give the profit it would take, and the same double with more shares', /<b>In profit\.<\/b>/.test(box) && /<b>With more shares\.<\/b>/.test(box) && /d\.more/.test(box) && /\.profit\b/.test(box), true);
  check('page: a company new on the list says whether it has reported results since the file before', /tag\('new', 'w_new', 'New', r\) \+ ' It was not on the moonshot list in your file of ' \+ day\(J\.since\)/.test(box) && /It has reported no results since then\.<\/b> It came in on its price, its trading or a forecast/.test(box) && /results: r\.lastearn \? r\.lastearn > H\.prev\.date : null/.test(box), true);
  check('page: and the same is said in a row\'s New tag and under "What changed"', /tag\('new', isMoon\(viewNow\(\)\) && joinedSince\(r\) \? 'w_new' : 't_new', 'New', r\)/.test(ui) && /\(id === 'moon' \? joinedNote\(ch\[id\]\.in, H\.prev\.date\) : ''\)/.test(ui) && /came in on price, trading or a forecast/.test(ui), true);
  check('page: each test and each way has its line', ['size', 'trade', 'last', 'shares', 'sales'].filter(k => !new RegExp('\\n  ' + k + ": \\['").test(box.slice(box.indexOf('const MT = {'), box.indexOf('const MWL = {')))).concat(E.M_WAYS.filter(k => !new RegExp('\\n  ' + k + ': \\[r =>').test(box.slice(box.indexOf('const MWL = {'), box.indexOf('const moonShown'))))), []);
  check('page: the notes of the tests and of the ways are made for each of them', /M_WAYS\.forEach\(k => \{ HELP\['w_' \+ k\] = b =>/.test(ui) && /\['size', 'trade', 'last', 'shares', 'sales'\]\.forEach\(k => \{ HELP\['k_' \+ k\] = b =>/.test(ui), true);
  const says = ui.slice(ui.indexOf('const MW_SAYS = {'), ui.indexOf('M_WAYS.forEach(k => { HELP['));
  check('page: each way says what it looks for and what to bear in mind', E.M_WAYS.filter(k => (says.match(new RegExp('\\n  ' + k + ': ', 'g')) || []).length !== 2), []);
  const notes = ['moonbox', 'w_event', 'w_new', 'k_worse', 'dbl', 'y_grow', 'y_ps', 'y_keep'];
  check('page: the other lines of the box have their notes', notes.filter(k => !new RegExp('\\n  ' + k + ': (b|\\(\\)) =>').test(ui)), []);
  check('page: and each of those notes is used', notes.filter(k => !new RegExp("'" + k + "'").test(ui.replace(new RegExp('\\n  ' + k + ': (b|\\(\\)) =>'), ''))), []);
  check('page: the table of a double has a line for 2, 3, 5 and 10 times, and three columns with notes', /const DBLROW = \{2: 'Doubles', 3: 'Triples', 5: 'Goes up fivefold', 10: 'Goes up tenfold'\}/.test(box) && /const DBLCOL = \[\['y_grow', 'Sales must grow'\], \['y_ps', 'or each \$1 of sales must fetch'\], \['y_keep', 'and it must keep'\]\]/.test(box), true);
  check('page: the sums are said to be no forecast and no price to aim at', /Each figure says what would have to be true\. None is a forecast, and none is a price to aim at\./.test(box), true);
  check('page: the box says a halved price for sales as well as a doubled share', /<b>And the other way\.<\/b> If the market came to pay half as much for each dollar of sales/.test(box), true);
  check('page: the box adds nothing up, names no odds and gives no advice', /\bbuy\b|\bshould\b|recommend|price target|fair value|\bodds of\b|chance of|probab|\bweighted\b|points out of/i.test(box.replace(/nothing is added up into a score/g, '')), false);
  check('page: it says that no mark has been tested and that the story is not in a file', /No mark here has been tested, and nothing is added up into a score/.test(box) && /What a file cannot see is the story/.test(box), true);
  check('page: a doubled share is not a doubled pot, in the note', /<b>A doubled share is not a doubled pot\.<\/b>/.test(ui) && /the share would have to go up elevenfold to double the pot/.test(ui), true);
  check('page: a stored file from before the columns of the ways is told to load again, in the box', /if \(OLDER && !RES\.can\.ways\) h \+= '<p class="note"><span class="pill warn">Load your file again<\/span>/.test(box), true);
  check('page: the years of a double are the reader\'s choice, and changing them redraws only the box', /<select data-dbl="/.test(box) && /t\.dataset\.dbl != null\) \{ const y = \+t\.value; S\.ui\.dbl = \[1, 2, 3, 5, 10\]\.includes\(y\) \? y : null; save\(\); setTimeout\(moonPatch, 0\); \}/.test(ui), true);
  const brief = ui.slice(ui.indexOf('function chatBrief(r) {'), ui.indexOf('function chatBox(r) {'));
  check('page: the brief of a long shot has its own section', /sec\('AS A LONG SHOT \(I am looking for a share that could multiply\)'\)/.test(brief), true);
  // A long shot is asked the same two questions as any company, and more under each head: dated evidence, a double
  // and a fivefold, whether it can last, whether it is still the same business.
  const QS = (m, b) => new Function('ms', 'burns', brief.slice(brief.indexOf('  const exist = ['), brief.indexOf('  const mine = first.slice(0, 4)')) + '\nreturn {exist: exist, caseFor: caseFor};')(m, b), lq = QS(true, true).caseFor, pq = QS(false, false).caseFor, eq = QS(true, false).caseFor;
  check('page: a long shot is asked for dated evidence, with orders kept apart from sales', / What dated evidence is there in its own filings: orders in hand with their amounts, binding commitments, customers paying in production and not on trial\? Keep orders apart from sales, grants apart from sales, and growth it bought apart from its own\.$/.test(lq[0]), true);
  check('page: what a double and a fivefold need, for three cases, and once more with half as many shares again', /^What must be true for the share to double, and for it to go up fivefold\? Work it through sales, the profit kept on them, what the market pays for them, and the share count: for a bad case, a likely one and a good one, and once more with half as many shares again\.$/.test(lq[2]), true);
  check('page: whether it can last, and whether it is still the same business', [/ Can it last: how long does its cash hold out, what must it raise, and on what terms did it last raise money\?$/.test(lq[3]), / And is it still the business these figures describe: has it merged, sold its main business, combined its shares or changed hands in the past year, or is any of that pending\?$/.test(lq[4]), lq[1] === pq[1]], [true, true, true]);
  check('page: an ordinary company is asked none of that', pq.filter(t => /to double|fivefold|Can it last|still the business|dated evidence|half as many shares/.test(t)), []);
  // a long shot that earns its own cash (a quiet grower, mostly) is not asked how long its cash holds out: nothing rests on the answer
  check('page: a long shot that earns its own cash is not asked whether it can last, and is asked everything else', [eq.filter(t => /Can it last/.test(t)).length, eq.filter((t, i) => t !== lq[i]).length, eq[3] === pq[3]], [0, 1, true]);
  check('page: "burns" is a long shot whose spare cash is not above nothing, unknown included', /const ms = !!r\.moon, burns = ms && !\(r\.fcf > 0\);/.test(brief), true);
  check('page: they ask for no recommendation, no price target and no fair value', /recommend|price target|fair value|should I|\bbuy\b/i.test(lq.join(' ')), false);
  check('page: its section says how its cash stands if things go worse, and what a double needs in worth and in profit', /'It spends ' \+ money\(w\.burn\) \+ ' a year more than it takes in and holds ' \+ money\(r\.cash\) \+ ' in cash: '/.test(brief) && /the whole company must be worth ' \+ money\(two\.worth\)/.test(brief) && /At ' \+ C\.ms_pe \+ ' times a year\\'s profit that means earning ' \+ money\(two\.profit\)/.test(brief) && /With half as many shares again, it must be worth ' \+ money\(d\.more\.worth\)/.test(brief), true);
  check('page: and whether it is new on the list, with or without results in between', /'It is new on this list since my file of ' \+ day\(J\.since\)/.test(brief) && /It has reported no results since then, so it came in on its price, its trading or a forecast\./.test(brief), true);
  check('page: the scorecard carries the six ways, and counts who doubled and who lost half', /\['sale', 'put', 'A', 'boring', 'all', 'moon'\]\.concat\(M_WAYS\.map\(k => 'm_' \+ k\), \['prem'\], LISTS\)/.test(ui) && /<th>Doubled<\/th><th>Lost half<\/th>/.test(ui), true);
  // The moonshot lists have a version of their own: a change to them alone must not stop the A-list's two files
  // from being compared, so RULES_V stays and MOON_V moves.
  check('page: a file read under the old moonshot rules is not compared with one read under the new', /const RULES_V = 3;/.test(ui) && /const MOON_V = 2;/.test(ui) && /cur = \{date: d, m, can: RES\.can, rv: RULES_V, mv: MOON_V, bv: BORING_V\}/.test(ui) && /\['moon', H\.prev\.can && H\.prev\.can\.moon && H\.prev\.mv === MOON_V\]/.test(ui) && /canKey === 'moon' \? H\.prev\.mv === MOON_V : canKey === 'boring' \? H\.prev\.bv === BORING_V : H\.prev\.rv === RULES_V/.test(ui), true);
  check('page: the old settings of the moonshot list are gone', /moon_growth|moon_gm|moon_runway|moon_dil|moon_r40|moon_rev/.test(html), false);
  // the scorecard's two counts: a company at twice its price since joining has doubled; one at half has lost half
  const cardRows = [{sym: 'UP', price: 20, scored: true, pool: 'main'}, {sym: 'DN', price: 5, scored: true, pool: 'main'}, {sym: 'MID', price: 12, scored: true, pool: 'main'}];
  const st = E.cardStats({idx: [['2026-01-02', 100, 0], ['2026-06-02', 100, 0]], px: null, ent: {m_grow: {UP: ['2026-01-02', 10], DN: ['2026-01-02', 10], MID: ['2026-01-02', 10]}}}, cardRows);
  check('scorecard: of three that joined at $10, the one at $20 has doubled and the one at $5 has lost half', [st.lists.m_grow.n, st.lists.m_grow.up2, st.lists.m_grow.half], [3, 1, 1]);
  check('scorecard: $19.99 has not doubled, and $5.01 has not lost half', (() => { const x = E.cardStats({idx: [['2026-01-02', 100, 0], ['2026-06-02', 100, 0]], px: null, ent: {moon: {UP: ['2026-01-02', 10.01], DN: ['2026-01-02', 9.99]}}}, cardRows).lists.moon; return [x.up2, x.half]; })(), [0, 0]);
}

console.log('--- Trading and price range ---');
{ // The tile at the top of a premium-desk company. A file gives a low and a high for today and for the past year, and
  // for no stretch between: for those the reading gives the least the range can be, and says which ends are limits.
  const T = '2026-11-12', R = (o, rng, day) => E.tradeRead(o, rng === undefined ? null : rng, day === undefined ? T : day), row = (x, k) => x.rows.find(y => y.k === k), r4 = v => v == null ? v : Math.round(v * 1e4) / 1e4;
  // An invented share at its low. $8.00 today, between $7.80 and $8.60 on the day; the year's low is that $7.80, set on
  // the day of the file; the year's high was $20.00, long ago. The price alone is down 20% over a week, 36% over a
  // month, 50% over three months, 55% over six and 50% over a year. 2.5 million shares on an average day, 5 million today.
  const low = {price: 8, vol: 2.5e6, volt: 5e6, dlow: 7.8, dhigh: 8.6, low52: 7.8, low52d: T, high52: 20, high52d: '2025-12-01',
    chg1w: -0.2, chg1m: -0.36, chg3m: -0.5, chg6m: -0.55, chg1y: -0.5, ma20v: 10.4, ma50v: 13, ma200v: 16}, a = R(low, [6, 16]);
  // 2.5 million shares at $8 are $20 million; 5 million today is twice the usual
  check('trading: an average day\'s shares, what they are worth, today\'s, and today against the usual', [a.shares, a.worth, a.today, a.rel], [2.5e6, 2e7, 5e6, 2]);
  check('trading: with no such column, today against the usual is worked out', [R({price: 3, vol: 2e6, volt: 3e6}).rel, R({price: 3, vol: 2e6}).rel, R({price: 3, vol: 2e6, volt: 3e6, relvol: 1.4}).rel], [1.5, null, 1.4]);
  check('range: the stretches run from the longest to today', a.rows.map(x => x.k), ['y1', 'm6', 'm3', 'm1', 'w1', 'day']);
  // 8 / 0.8 = 10; 8 / 0.64 = 12.5; 8 / 0.5 = 16; 8 / 0.45 = 17.7778; 8 / 0.5 = 16
  check('range: where each stretch began', ['w1', 'm1', 'm3', 'm6', 'y1'].map(k => r4(row(a, k).start)), [10, 12.5, 16, 17.7778, 16]);
  check('range: and the change since', ['w1', 'm1', 'm3', 'm6', 'y1'].map(k => row(a, k).chg), [-0.2, -0.36, -0.5, -0.55, -0.5]);
  // the year: (8 - 7.8) / (20 - 7.8) = 0.0164 of the way up; the day: (8 - 7.8) / (8.6 - 7.8) = a quarter
  check('range: the year\'s low and high are the file\'s own, with their days', [row(a, 'y1').lo, row(a, 'y1').loX, row(a, 'y1').loD, row(a, 'y1').hi, row(a, 'y1').hiX, row(a, 'y1').hiD, r4(row(a, 'y1').pos)], [7.8, true, T, 20, true, '2025-12-01', 0.0164]);
  check('range: so are today\'s', [row(a, 'day').lo, row(a, 'day').loX, row(a, 'day').hi, row(a, 'day').hiX, r4(row(a, 'day').pos), row(a, 'day').start], [7.8, true, 8.6, true, 0.25, null]);
  // the year's low was set on the day of the file, which is inside every stretch: it is the low of each of them
  check('range: a year\'s low set inside a stretch is that stretch\'s low', ['w1', 'm1', 'm3', 'm6'].map(k => [row(a, k).lo, row(a, k).loX]), [[7.8, true], [7.8, true], [7.8, true], [7.8, true]]);
  // the highs are limits. Week: the higher of today's high and where the week began, 10. Month: 10, 12.50 and the
  // 20-day average of 10.40 give 12.50. Three months: 12.50, 16 and the 50-day average of 13 give 16. Six: 17.7778.
  check('range: a high the file does not give is the least it can be', ['w1', 'm1', 'm3', 'm6'].map(k => [r4(row(a, k).hi), row(a, k).hiX]), [[10, false], [12.5, false], [16, false], [17.7778, false]]);
  check('range: no place is given between a figure and a limit', ['w1', 'm1', 'm3', 'm6'].map(k => row(a, k).pos), [null, null, null, null]);
  // (8 - 6) / (16 - 6) = a fifth of the way up the reader's own range
  check('range: the reader\'s own range, and the place in it', [a.own.lo, a.own.hi, a.own.pos, a.own.broke], [6, 16, 0.2, false]);
  check('range: under the reader\'s floor', [R(Object.assign({}, low, {price: 5.5}), [6, 16]).own.broke, R(low, [16, 6]).own, R(low, null).own], [true, null, null]);
  // 8 / 10.4 - 1 = -23.08%; 8 / 13 - 1 = -38.46%; 8 / 16 - 1 = -50%
  check('range: the three averages, and the price against each', a.avg.map(x => [x.k, x.p, r4(x.vs)]), [['d20', 10.4, -0.2308], ['d50', 13, -0.3846], ['d200', 16, -0.5]]);
  // 10 against "20% under its 50-day average" is an average of 12.50
  check('range: the 50-day average is worked back where the file gives only the gap', R({price: 10, ma50: -0.2}).avg.map(x => [x.k, r4(x.p), r4(x.vs)]), [['d50', 12.5, -0.2]]);

  // An invented share going sideways: $25.00, between $24.50 and $26.50 on the day. Its low for the year, $18.00, and
  // its high, $40.00, are both many months old. Up 2% in a week, down 8% in a month, up 10% in three months, down 30%
  // in a year. The file has no change in the price alone for six months, only a return of -5%.
  const side = {price: 25, vol: 4e6, dlow: 24.5, dhigh: 26.5, low52: 18, low52d: '2026-02-17', high52: 40, high52d: '2026-01-08',
    chg1w: 0.02, chg1m: -0.08, chg3m: 0.1, ret6m: -0.05, chg1y: -0.3, ma20v: 28, ma50v: 26, ma200v: 27.25}, b = R(side);
  // week: began at 25 / 1.02 = 24.5098, so the low is 24.50 or lower and the high 26.50 or higher
  check('sideways: the week', [row(b, 'w1').lo, row(b, 'w1').loX, row(b, 'w1').hi, row(b, 'w1').hiX], [24.5, false, 26.5, false]);
  // month: began at 25 / 0.92 = 27.1739; with the 20-day average of 28, the high is 28 or higher
  check('sideways: the month takes in the 20-day average', [row(b, 'm1').lo, row(b, 'm1').loX, row(b, 'm1').hi, row(b, 'm1').hiX, r4(row(b, 'm1').start)], [24.5, false, 28, false, 27.1739]);
  // three months: began at 25 / 1.1 = 22.7273, lower than anything inside a month
  check('sideways: three months take in where they began', [r4(row(b, 'm3').lo), row(b, 'm3').loX, row(b, 'm3').hi, row(b, 'm3').hiX], [22.7273, false, 28, false]);
  // six months: 25 / 0.95 = 26.3158 comes from a return, which counts dividends, so it is shown as "about" and kept
  // out of the limits, which stay those of three months
  check('sideways: a start worked back from a return is marked, and kept out of the limits', [r4(row(b, 'm6').start), row(b, 'm6').startX, r4(row(b, 'm6').lo), row(b, 'm6').hi, row(b, 'm3').startX], [26.3158, false, 22.7273, 28, true]);
  // the year: (25 - 18) / (40 - 18) = 0.3182; it began at 25 / 0.7 = 35.7143
  check('sideways: the year', [r4(row(b, 'y1').pos), r4(row(b, 'y1').start), b.own, b.today, b.rel], [0.3182, 35.7143, null, null, null]);

  // Up or down on the day. The share at its low closed the day before at $8.50 and opened at $8.40; the file says it is
  // down 5.9% on the day. 8 / 8.4 - 1 = -4.76% since the open. Today's line keeps no "began at": that is for the stretches.
  const dayOf = o => row(R(Object.assign({}, low, o)), 'day');
  check('today: the close of the day before, the file\'s own change on the day, the open, and the change since the open', [dayOf({pclose: 8.5, dopen: 8.4, chgd: -0.059}).prev, dayOf({pclose: 8.5, dopen: 8.4, chgd: -0.059}).move, dayOf({pclose: 8.5, dopen: 8.4, chgd: -0.059}).open, r4(dayOf({pclose: 8.5, dopen: 8.4, chgd: -0.059}).since)], [8.5, -0.059, 8.4, -0.0476]);
  // with no change in the file it is worked out: 8 / 8.5 - 1 = -5.88%; with no close, the close is: 8 / 1.25 = 6.40
  check('today: with only the close of the day before, the change is worked out', r4(dayOf({pclose: 8.5}).move), -0.0588);
  check('today: with only the change, the close of the day before is worked out', [dayOf({chgd: 0.25}).prev, dayOf({chgd: 0.25}).move, dayOf({chgd: 0.25}).open, dayOf({chgd: 0.25}).since], [6.4, 0.25, null, null]);
  check('today: a share can open higher than it closed and still end the day lower', [dayOf({pclose: 8.1, dopen: 8.5}).move < 0, dayOf({pclose: 7.9, dopen: 8.5}).move > 0, dayOf({pclose: 7.9, dopen: 8.5}).since < 0], [true, true, true]);
  check('today: a file that says neither gives no mark', [dayOf({}).move, dayOf({}).prev, dayOf({}).open], [null, null, null]);
  check('today: the line still has no "began at", and stays out of the stretches\' limits', [dayOf({pclose: 9.9, dopen: 8.4}).start, dayOf({pclose: 9.9, dopen: 8.4}).chg, row(R(Object.assign({}, low, {pclose: 99})), 'w1').hi], [null, null, 10]);

  // When is the year's low a stretch's own? Only when its day is surely inside: 6 days back for a week, 27 for a month,
  // 88 for three months, 180 for six. One day more and the stretch says "or lower".
  const flat = {price: 10, dlow: 9.9, dhigh: 10.1, low52: 8, high52: 15, chg1w: 0, chg1m: 0, chg3m: 0, chg6m: 0, chg1y: 0}, back = n => new Date(Date.UTC(2026, 10, 12) - n * 864e5).toISOString().slice(0, 10);
  const lows = n => { const x = R(Object.assign({}, flat, {low52d: back(n)})); return ['w1', 'm1', 'm3', 'm6'].map(k => row(x, k).loX); };
  check('inside: a low 6 days back is the week\'s, 7 days back is not', [lows(6), lows(7)], [[true, true, true, true], [false, true, true, true]]);
  check('inside: 27 days back is the month\'s, 28 is not', [lows(27), lows(28)], [[false, true, true, true], [false, false, true, true]]);
  check('inside: 88 days back is the three months\', 89 is not', [lows(88), lows(89)], [[false, false, true, true], [false, false, false, true]]);
  check('inside: 180 days back is the six months\', 181 is not', [lows(180), lows(181)], [[false, false, false, true], [false, false, false, false]]);
  check('inside: a limit is the lowest price known, never the year\'s low', row(R(Object.assign({}, flat, {low52d: back(28)})), 'm1').lo, 9.9);
  const highs = n => { const x = R(Object.assign({}, flat, {high52d: back(n)})); return ['w1', 'm1', 'm3', 'm6'].map(k => [row(x, k).hi, row(x, k).hiX]); };
  check('inside: the same holds for the high', [highs(27), highs(28)], [[[10.1, false], [15, true], [15, true], [15, true]], [[10.1, false], [10.1, false], [15, true], [15, true]]]);
  check('inside: a day after the day of the file, or no day at all, proves nothing', [R(Object.assign({}, flat, {low52d: '2026-11-20'})), R(flat), R(Object.assign({}, flat, {low52d: T}), null, null)].map(x => row(x, 'w1').loX), [false, false, false]);
  // a stretch that began at the year's high has that high, whatever its day: 10 / (1 - 1/3) = 15
  const peak = R(Object.assign({}, flat, {chg1m: -1 / 3}));
  check('inside: a stretch that began at the year\'s high has it, with or without a day', [row(peak, 'w1').hiX, row(peak, 'm1').hiX, r4(row(peak, 'm1').hi), row(peak, 'm3').hiX, r4(row(peak, 'm1').pos)], [false, true, 15, true, null]);
  // both ends known: the year's low 5 days back and its high 3 days back make the week's range the year's
  const both = row(R(Object.assign({}, flat, {low52d: back(5), high52d: back(3)})), 'w1');
  check('inside: with both ends known the place is given', [both.lo, both.hi, r4(both.pos)], [8, 15, r4(2 / 7)]);

  check('gaps: no price, no reading', [R({vol: 5e6}).rows, R({vol: 5e6}).worth, R({vol: 5e6}).shares], [[], null, 5e6]);
  check('gaps: no low and high of the day, no line for today', R(Object.assign({}, low, {dlow: null})).rows.map(x => x.k), ['y1', 'm6', 'm3', 'm1', 'w1']);
  check('gaps: no low of the year, no line for the year, and the stretches are limits', [R(Object.assign({}, low, {low52: null})).rows.map(x => x.k), row(R(Object.assign({}, low, {low52: null})), 'm1').loX, row(R(Object.assign({}, low, {low52: null})), 'm1').lo], [['m6', 'm3', 'm1', 'w1', 'day'], false, 7.8]);
  check('gaps: a stretch with no change in the file has no line', R(Object.assign({}, low, {chg3m: null})).rows.map(x => x.k), ['y1', 'm6', 'm1', 'w1', 'day']);
  check('gaps: a price that lost everything has no start to work back', R(Object.assign({}, low, {chg1m: -1})).rows.map(x => x.k), ['y1', 'm6', 'm3', 'w1', 'day']);

  // on the invented sector: the reading is a reading. The columns move no company on or off any list, and change no order.
  const add = (r, i) => Object.assign(r, {beta5: 2.5, beta2: 2, beta1: 1.8, cr: 5, de: 0.1, rsi: 30 + i % 20, ret3m: -0.1, ret6m: i % 2 ? -0.5 : 0.05, low52: r.price * 0.9, high52: r.price * 2, ma200v: r.price * (i % 2 ? 2 : 1), opt: 'Yes', vol: 5e6});
  const more = (r, i) => Object.assign(add(r, i), {volt: 1e6 * (1 + i % 7), relvol: 0.2 * (1 + i % 7), dlow: r.price * 0.97, dhigh: r.price * 1.02, ma20v: r.price * (i % 3 ? 1.1 : 0.9), chg1w: -0.3 + 0.05 * (i % 9), chg1m: 0.2 - 0.04 * (i % 11), chg3m: -0.4, chg6m: 0.5, chg1y: -0.6,
    chgd: -0.08 + 0.03 * (i % 6), pclose: r.price * (1 + 0.01 * (i % 5)), dopen: r.price * 0.99});
  const before = E.run(universe().map(add), {}, {today: T}), after = E.run(universe().map(more), {}, {today: T});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.moon, r.slipping, r.impg, r.ceiling, r.blocks, r.hold, r.flags, r.prem, r.trend6, r.entry, r.put, r.pool];
  check('reading only: every company is scored, graded, listed and ordered the same with or without the columns', after.rows.map(key), before.rows.map(key));
  check('reading only: every list is the same', JSON.stringify(E.memberships(after.rows, ['Q', 'V', 'S', 'P', 'T'])), JSON.stringify(E.memberships(before.rows, ['Q', 'V', 'S', 'P', 'T'])));
  check('reading only: the file is known to have a day\'s figures, or to lack them', [before.can.day, after.can.day, before.can.move, after.can.move], [false, true, false, true]);
  const eng2 = eng.slice(eng.indexOf('function tradeRead('), eng.indexOf('/* The sums of a cash-secured put'));
  check('reading only: the engine reads the new columns in tradeRead and nowhere else', ['volt', 'relvol', 'dlow', 'dhigh', 'ma20v', 'chg1w', 'chg1m', 'chg3m', 'chg6m', 'chg1y', 'chgd', 'pclose', 'dopen'].filter(k => new RegExp('\\br\\.' + k + '\\b').test(eng.replace(eng2, ''))), []);

  // the page
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const body = ui.slice(ui.indexOf('function tradeBox(r, tile) {'), ui.indexOf('/* ---------- moonshots: a company\'s box ----------'));
  check('page: the trading tile is there', body.length > 2000, true);
  // The owner asked for this tile open, without a tap, to look into the premium desk's companies. There it leads the
  // page. On any other list it is one line with its gist, like every box that is not the list's own.
  check('page: on the premium desk the tile comes first, before the desk\'s own box and the sums of a put', /prem: \['trade', 'prem', 'put'\]/.test(ui) && /first\.concat\(BOXES\.filter\(k => !first\.includes\(k\)\)\)\.map\(k => box\[k\]\(\)\)/.test(ui), true);
  check('page: there it is a tile that is always open; on any other list it is a fold with its gist', /let h = tile \? '<div class="dbox trd" data-trade="' \+ esc\(r\.sym\) \+ '"><h4>Trading and price range' \+ hb\('tradebox'\) \+ '<\/h4>'/.test(body) && /: '<details class="dbox fold trd" data-trade="' \+ esc\(r\.sym\) \+ '" data-keep="' \+ esc\(key\) \+ '"' \+ keepOpen\(key, false\)/.test(body) && /trade: \(\) => tradeBox\(r, lead === 'prem'\)/.test(ui) && /return h \+ \(tile \? '<\/div>' : '<\/details>'\);/.test(body), true);
  check('page: the fold says in a line how much trades and where the price stands in its year', /'about ' \+ money\(t\.worth\) \+ ' a day'/.test(body) && /p0\(y1\.pos\) \+ ' of the way up its year\\'s range'/.test(body), true);
  check('page: it is shown for the companies the premium box is shown for', /if \(!premShown\(r\) \|\| !\(r\.price > 0\)\) return '';/.test(body), true);
  check('page: each stretch has its name', ['y1', 'm6', 'm3', 'm1', 'w1', 'day'].filter(k => !new RegExp("\\b" + k + ": \\['").test(ui.slice(ui.indexOf('const STRETCH = {'), ui.indexOf('const AVGN')))), []);
  check('page: every line of the tile opens a note', ["tipFor(r, 'g_shares', 'Shares traded')", "tipFor(r, 'g_today', 'Traded today')", "tipFor(r, 'g_' + k, name)", "line('own', 'Your range'", "line('avg', 'Averages'", "hb('tradebox')"].filter(t => !body.includes(t)), []);
  const notes = ['tradebox', 'g_shares', 'g_today', 'g_y1', 'g_day', 'g_own', 'g_avg'];
  check('page: each of those notes is written', notes.filter(k => !new RegExp('\\n  ' + k + ': (b|\\(\\)) =>').test(ui)), []);
  check('page: the notes of the four stretches between are made for each of them', /\['w1', 'm1', 'm3', 'm6'\]\.forEach\(k => \{ HELP\['g_' \+ k\] = b =>/.test(ui), true);
  check('page: a limit is said to be one, in the tile and in its note', /' or lower'/.test(ui) && /' or higher'/.test(ui) && /A file gives a low and a high for today and for the past year only/.test(body) && /The real ' \+ w \+ ' may be /.test(ui), true);
  check('page: the tile says that a low price is also what a fall looks like', /It is also what every day of a long fall looks like/.test(body), true);
  check('page: it says the file does not show how the options trade', /How the options trade is not in the file/.test(body), true);
  check('page: it gives no advice, no score and no price to act at', /\bbuy\b|\bshould\b|recommend|\bscore\b|\bstrike\b|target/i.test(body), false);
  check('page: a stored file from before these columns is told to load again, in the tile', /if \(OLDER && !RES\.can\.day\) h \+= '<p class="note"><span class="pill warn">Load your file again<\/span>/.test(body), true);
  check('page: the pass mark for trading comes from the settings', /needs ' \+ sgBig\(C\.pd_vol\)/.test(body), true);
  const brief = ui.slice(ui.indexOf('function chatBrief(r) {'), ui.indexOf('function chatBox(r) {'));
  check('page: the brief of a desk company says where each stretch began and how the day traded', /The price was ' \+ andList\(was\)/.test(brief) && /On the day of my file it moved between /.test(brief) && /shares changed hands/.test(brief), true);
  check('page: the brief takes only a start the file gives, not one worked back from a return', /x\.start != null && x\.startX/.test(brief), true);
  check('page: the example has the thirteen columns', ['Volume', 'Rel. Volume', 'Low', 'High', '20 MA', 'Change 1W', 'Change 1M', 'Change 3M', 'Change 6M', 'Change 1Y', 'Prev. Close', 'Open', '% Change'].filter(h => !ui.includes("'" + h + "'")), []);
  check('page: today\'s line is marked up or down, and the mark opens the line\'s note', /tag\('mute', 'g_day', dayMark\(x\.move\), r\)/.test(body) && /const dayMark = c => Math\.abs\(c\) < 0\.0005 \? 'Unchanged today' : \(c < 0 \? '▼ Down ' : '▲ Up '\) \+ pct\(Math\.abs\(c\)\) \+ ' today';/.test(ui), true);
  check('page: the mark is the same quiet colour either way: a fall is no fault on this desk', /tag\('(good|bad|warn)', 'g_day'/.test(ui), false);
  check('page: the line says where it closed the day before and where it opened', /'closed the day before at ' \+ price\(x\.prev\)/.test(body) && /'opened at ' \+ price\(x\.open\)/.test(body), true);
  check('page: a stored file from before the day\'s change is told to load again, on that line', /OLDER && !RES\.can\.move \? '<span class="pill warn">Load your file again<\/span> to see whether it ended the day up or down/.test(body), true);
  check('page: the note says the mark and the place of the price are read together', /Down on the day and near the day\\'s low: it was still falling when the day ended/.test(ui), true);
  check('page: the brief says how the day ended', /', and ended ' \+ moved\(dy\.move, 'up', 'down'\) \+ ' on the day'/.test(brief), true);
}

console.log('--- A company\'s page ---');
{ // A company's page had grown to eight screens on a phone. The owner asked for Prism to be cleaned up (2026-12-29).
  // Now the page follows the list the reader came from: the box that answers that list's question is open, and every
  // other box is one line with its gist until tapped. Cautions are a line of tags under the company's name.
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const lay = ui.slice(ui.indexOf('const LEAD = v =>'), ui.indexOf('function setVerdict('));
  const LEADS = new Function(lay.match(/const LEADS = \{[^\n]*?\}, BOXES = \[[^\]]*\];/)[0] + '\nreturn {LEADS: LEADS, BOXES: BOXES};')();
  const AVIEW = {A: 1, sale: 1, put: 1}, isMoon = v => v === 'moon' || /^m_/.test(v), LEAD = new Function('isMoon', 'AVIEW', lay.match(/const LEAD = v => [^\n]*;/)[0] + '\nreturn LEAD;')(isMoon, AVIEW);
  check('page: each list leads with its own box', ['sale', 'put', 'A', '', 'near', 'qos', 'moon', 'm_grow', 'm_quiet', 'prem'].map(LEAD), ['a', 'a', 'a', 'q5', 'q5', 'q5', 'moon', 'moon', 'moon', 'prem']);
  check('page: the A-list views lead with the A-class box, the five-question lists with the five questions, a moonshot list with the moonshot box', [LEADS.LEADS.a, LEADS.LEADS.q5, LEADS.LEADS.moon, LEADS.LEADS.prem], [['a'], ['q5'], ['moon'], ['trade', 'prem', 'put']]);
  check('page: the boxes that follow keep one order on every list', LEADS.BOXES, ['trade', 'moon', 'a', 'boring', 'price', 'prem', 'put', 'signs', 'run', 'owners', 'stand', 'q5']);
  check('page: every lead is one of the boxes, and every box is drawn', [Object.keys(LEADS.LEADS).every(k => LEADS.LEADS[k].every(b => LEADS.BOXES.includes(b))), LEADS.BOXES.filter(b => !new RegExp('\\b' + b + ': \\(\\) => ').test(lay))], [true, []]);
  check('page: the lead box is open and the others are closed', /a: \(\) => aBox\(r, lead === 'a'\)/.test(lay) && /q5: \(\) => fiveBox\(r, lead === 'q5'\)/.test(lay) && /moon: \(\) => moonBox\(r, lead === 'moon'\)/.test(lay), true);
  const abox = ui.slice(ui.indexOf('function aBox(r, lead) {'), ui.indexOf('function rowHTML(')), five = ui.slice(ui.indexOf('function fiveBox(r, lead) {'), ui.indexOf('const LEAD = v =>'));
  check('page: the A-class box and the five questions are folds that say their gist when closed', /<details class="dbox fold" data-abox="' \+ esc\(r\.sym\) \+ '" data-keep="' \+ esc\(key\) \+ '"' \+ keepOpen\(key, !!lead\) \+ '><summary>Is it an A-class business\? '/.test(abox) && /<span class="gist">/.test(abox) && /<details class="dbox fold" data-five="' \+ esc\(r\.sym\) \+ '" data-keep="' \+ esc\(key\) \+ '"' \+ keepOpen\(key, !!lead\) \+ '><summary>The five questions' \+ hb\('five'\) \+ '<span class="gist">'/.test(five), true);
  check('page: the five questions have their note', /\n  five: \(\) => '<p><b>The five questions\.<\/b>/.test(ui), true);
  check('page: a company the five questions are not asked of has no such box', /if \(!r\.scored\) return '';/.test(five), true);
  // cautions: a line of tags under the name, each opening its note, in place of a tile of sentences
  check('page: cautions are a line of tags under the company\'s name, before anything else', /cautionLine\(r\) \+ askBox\(r\) \+ diveLine\(r\) \+ chatBox\(r\)/.test(lay) && /<span class="note">Check first:<\/span>' \+ fl\.map\(f => tag\(SEVERE\[f\] \? 'warn' : 'mute', 'f_' \+ f, FL\[f\]\[0\], r\)\)/.test(lay), true);
  check('page: each caution has its note', /Object\.keys\(FL\)\.forEach\(f => \{ HELP\['f_' \+ f\] = \(\) => '<p><b>' \+ FL\[f\]\[0\] \+ '\.<\/b> ' \+ FL\[f\]\[1\]/.test(ui), true);
  check('page: the tile "Check before trusting the numbers" is gone', /Check before trusting the numbers/.test(ui), false);
  // a company that is only small, on a moonshot list: the moonshot box is what the reader came for
  check('page: a company set aside is told so first; one that is only small, on a moonshot list, is told after the boxes', /const late = small && moonShown\(r\);/.test(lay) && /h \+= \(late \? '' : aside\) \+ first\.concat/.test(lay) && /\+ \(late \? aside : ''\);/.test(lay), true);
  check('page: and it is told both sizes: the smallest asked the five questions, and how far down the moonshot lists reach', /the smallest size asked the five questions, so it has no sector ranks and no entry ceiling\./.test(lay) && /The moonshot lists reach down to ' \+ money\(C\.ms_min\)/.test(lay), true);
  check('page: a small company has no entry ceiling, and the reason is said', /\['small company', 'Prism works a ceiling only for the companies it asks the five questions, and this one is under that size'\]/.test(ui), true);
  // only the reader's own choice of what is open is kept: a box drawn open must not be taken for a choice
  check('page: a box that is drawn open or closed by default is not remembered as the reader\'s choice', /if \(d\.open === \(d\.dataset\.dflt === '1'\)\) delete KEEP\[d\.dataset\.keep\]; else KEEP\[d\.dataset\.keep\] = d\.open;/.test(ui) && /const keepOpen = \(key, dflt\) => \(dflt \? ' data-dflt="1"' : ''\) \+ \(\(KEEP\[key\] != null \? KEEP\[key\] : dflt\) \? ' open' : ''\);/.test(ui), true);
  // choosing the years of a double redraws the moonshot box in place: drawn as it was drawn, or a box that was open
  // only because a moonshot list was on show would count as opened by the reader, and stay open on every other list
  check('page: the moonshot box is redrawn as it was drawn, so a redraw is not taken for the reader\'s choice', /tmp\.innerHTML = moonBox\(r, box\.dataset\.dflt === '1'\); const nb = tmp\.firstElementChild; if \(!nb\) return;\n    nb\.open = box\.open; box\.replaceWith\(nb\);/.test(ui), true);
  check('page: every fold of a company\'s page keeps its state by a name of its own', (ui.match(/<details class="dbox [^"]*fold[^"]*" data-[a-z-]+="' \+ [^+]+ \+ '" data-keep="/g) || []).length >= 11, true);
  check('page: the guide can open the A-class box, the five questions and the trading tile', /abox: \['\[data-abox\]', 'a:'\]/.test(ui) && /five: \['\[data-five\]', 'q5:'\]/.test(ui) && /trade: \['\[data-trade\]', 'tr:'\]/.test(ui), true);
  check('page: the look-up panel draws the same page', /detailHTML\(/.test(ui.slice(ui.indexOf('function drawLook('), ui.indexOf('function drawLook(') + 6000)), true);
}

console.log('--- Dividends ---');
{ // What the file says about a dividend. Worked by hand; the companies are invented.
  const C = E.CONTROLS, T = '2026-11-19', dv = (o, t) => E.dividendOf(Object.assign({price: 100}, o), C, t === undefined ? T : t);
  // $2 a share a year on a $100 share is 2%; four payments of $0.50; 19 Nov to 1 Dec is 12 days
  let d = dv({dy: 0.02, div: 2, dfreq: 'Quarterly', dyrs: 12, dgyrs: 5, fpay: 0.4, dg1: 0.05, exdiv: '2026-12-01'});
  check('dividend: it pays, $2 a year, 2% of the price', [d.pays, d.amount, d.yld], [true, 2, 0.02]);
  check('dividend: quarterly, so about $0.50 each time', [d.times, d.freq, d.each], [4, 'quarterly', 0.5]);
  check('dividend: paid 12 years running, raised 5', [d.years, d.raised], [12, 5]);
  check('dividend: takes 40% of the spare cash, by the file\'s own column', [d.share, d.shareOwn, d.none, d.over], [0.4, false, false, false]);
  check('dividend: not lower than a year ago', d.down, null);
  check('dividend: goes ex-dividend in 12 days', [d.exIn, d.next, d.last], [12, '2026-12-01', null]);
  // the date in the file is the last one until the next is declared: nothing is guessed
  d = dv({dy: 0.02, div: 2, exdiv: '2026-11-12'}); check('dividend: a date that has passed is the last one, with no next', [d.exIn, d.next, d.last], [null, null, '2026-11-12']);
  d = dv({dy: 0.02, div: 2, exdiv: '2026-11-19'}); check('dividend: ex-dividend today counts as still ahead', [d.exIn, d.next], [0, '2026-11-19']);
  d = dv({dy: 0.02, div: 2, exdiv: '2026-12-01'}, null); check('dividend: without the file\'s date, no days are worked out', [d.exIn, d.next, d.last], [null, null, null]);
  // no payout column: the dividend against the yield worked out here. 3% against 5% is 60%; against 2% it is 150%
  d = dv({dy: 0.03, fcfy: 0.05}); check('dividend: 3% paid from a 5% cash yield takes 60%', [d.share, d.shareOwn, d.over], [0.6, true, false], 1e-12);
  d = dv({dy: 0.03, fcfy: 0.02}); check('dividend: 3% paid from a 2% cash yield takes 150%, more than there is', [Math.round(d.share * 1e6) / 1e6, d.over, d.none], [1.5, true, false]);
  d = dv({dy: 0.03, fcfy: -0.01}); check('dividend: with no spare cash it is not covered', [d.share, d.none, d.over], [null, true, true]);
  d = dv({dy: 0.03, fpay: -0.4, fcfy: 0.05}); check('dividend: a negative payout in the file means no spare cash', [d.share, d.none, d.over], [null, true, true]);
  d = dv({dy: 0.03, fpay: 1.4}); check('dividend: 140% of the spare cash is more than there is', [d.share, d.over, d.none], [1.4, true, false]);
  d = dv({dy: 0.03}); check('dividend: with neither figure, nothing is said about the cash', [d.share, d.over], [null, false]);
  // lower than a year ago: 15% counts, 1% is rounding or currency
  check('dividend: 15% lower than a year ago', dv({dy: 0.03, dg1: -0.15}).down, 0.15); check('dividend: 1% lower is not called lower', dv({dy: 0.03, dg1: -0.01}).down, null);
  // when the file also counts the past year as a year of growth, the two columns disagree and nothing is claimed
  check('dividend: lower by one column, raised by the other: not called lower', dv({dy: 0.03, dg1: -0.15, dgyrs: 3}).down, null);
  check('dividend: lower, and no year of growth: called lower', dv({dy: 0.03, dg1: -0.15, dgyrs: 0}).down, 0.15);
  // either figure will do: a 2.5% yield on an $80 share is $2 a year; $3 a year on a $60 share is 5%
  check('dividend: the amount from the yield', E.dividendOf({dy: 0.025, price: 80}, C, T).amount, 2, 1e-12); check('dividend: the yield from the amount', E.dividendOf({div: 3, price: 60}, C, T).yld, 0.05, 1e-12);
  d = dv({dy: 0.04, div: 4, dfreq: 'Semi-Annual'}); check('dividend: twice a year, $2 each', [d.times, d.each], [2, 2]);
  d = dv({dy: 0.04, div: 4, dfreq: 'Irregular'}); check('dividend: an unknown rhythm gives no payment size', [d.times, d.freq, d.each], [null, null, null]);
  d = dv({dy: 0.04, div: 4, dyrs: 0, dgyrs: 0}); check('dividend: no years to speak of', [d.years, d.raised], [null, null]);
  d = dv({dy: null, div: 0, dyrs: 9, exdiv: '2026-12-01'}); check('dividend: a company that pays none', [d.pays, d.amount, d.years, d.exIn], [false, null, null, null]);
  // dividends play no part in any test, list or order: the same companies, with and without them, land in the same places
  const plain = E.run(universe(), {}, {today: T}), rich = E.run(universe().map((r, i) => Object.assign(r, {dy: 0.09, div: 9, dyrs: 40, dgyrs: 40, fpay: i % 2 ? 3 : 0.1, dg1: -0.5, exdiv: '2026-11-25', dfreq: 'Quarterly'})), {}, {today: T});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.put, r.moon, r.slipping, r.ceiling, r.blocks];
  check('dividend: every company is graded and listed the same with or without one', rich.rows.map(key), plain.rows.map(key));
  check('dividend: the lists are the same', E.memberships(rich.rows, ['Q', 'V', 'S', 'P', 'T']), E.memberships(plain.rows, ['Q', 'V', 'S', 'P', 'T']));
  check('dividend: every company carries its dividend facts', [rich.rows.every(r => r.dividend && r.dividend.pays && r.dividend.exIn === 6), plain.rows.every(r => r.dividend && !r.dividend.pays)], [true, true]);
  check('dividend: the file is known to have dividend columns, or not', [rich.can.div, plain.can.div], [true, false]); }

console.log('--- Signs that a business is winning ---');
{ // Which figures show that a business is winning depends on the kind of business. Worked by hand; the companies are invented.
  const SG = E.SIGNS, K = E.KINDS, r6 = x => x == null ? x : Math.round(x * 1e6) / 1e6;
  // the kinds of business
  check('kinds: a consultancy is a people business', E.kindOf({industry: 'Information Technology Services'}), 'people');
  check('kinds: a chip maker, a bank and an office landlord', ['Semiconductors', 'Banks - Regional', 'REIT - Office'].map(i => E.kindOf({industry: i})), ['hardware', 'lender', 'property']);
  check('kinds: an industry Prism does not know, or none at all, gets the general signs', [E.kindOf({industry: 'Zeppelin Makers'}), E.kindOf({}), E.kindOf(null)], ['general', 'general', 'general']);
  check('kinds: every industry points at a real kind', Object.keys(E.KIND_OF).filter(i => !K[E.KIND_OF[i]]), []);
  { const src = eng.slice(eng.indexOf('var KIND_OF'), eng.indexOf('function kindOf')), labels = src.match(/'[A-Z][^']*'/g) || [];
    check('kinds: no industry is filed under two kinds', labels.length, Object.keys(E.KIND_OF).length); }
  check('kinds: every kind but the general one has industries', Object.keys(K).filter(k => k !== 'general' && !Object.keys(E.KIND_OF).some(i => E.KIND_OF[i] === k)), []);
  check('kinds: each calls only on signs that exist', Object.keys(K).filter(k => E.signKeys(k).some(s => !SG[s])), []);
  check('kinds: each shows four or five signs', Object.keys(K).filter(k => K[k].signs.length < 4 || K[k].signs.length > 5), []);
  check('kinds: every sign is used by some kind', Object.keys(SG).filter(s => !Object.keys(K).some(k => E.signKeys(k).includes(s))), []);
  check('kinds: each has a name, a sentence on what winning looks like, and its own-report signs as [name, higher is better]',
    Object.keys(K).filter(k => !K[k].name || !/\.$/.test(K[k].what) || !Array.isArray(K[k].own) || K[k].own.some(a => typeof a[0] !== 'string' || typeof a[1] !== 'boolean')), []);
  check('signs: each has a name, a question, a direction, a unit and an allowance', Object.keys(SG).filter(s => !SG[s].name || !/\?$/.test(SG[s].ask) || typeof SG[s].up !== 'boolean' || !/^(rate|pct|usd|x|count)$/.test(SG[s].unit) || !/^(abs|rel)$/.test(SG[s].tol[0]) || !(SG[s].tol[1] > 0)), []);
  check('signs: the people business has the four the owner named', E.signKeys('people'), ['grow', 'rpe', 'gm', 'cash']);
  // the figure now
  const Z = {revgq: 0.08, revg: 0.05, gm: 0.40, gpg: 0.10, om: 0.20, oig: 0.25, rpe: 300000, emplg: 0.02, fcfps: 5, fcfg: 0.20, sh: -0.04, shares: 96e6, eps: 4.4, epsg: 0.10, roic: 0.18, roic5: 0.21, roe: 0.15, roe5: 0.12, ato: 0.9, invt: 6, bvps: 20, ndlev: 1.5, netcash: -100};
  check('now: sales growth is the latest quarter\'s', E.signNow(Z, 'grow'), 0.08);
  check('now: without a quarterly figure, the year\'s', E.signNow({revg: 0.05}, 'grow'), 0.05);
  check('now: the plain figures', ['rpe', 'gm', 'om', 'cash', 'roic', 'turn', 'stock', 'shares', 'debt', 'roe', 'book', 'eps'].map(k => E.signNow(Z, k)), [300000, 0.40, 0.20, 5, 0.18, 0.9, 6, 96e6, 1.5, 0.15, 20, 4.4]);
  // without a per-share column: 200 of spare cash over 50 shares is 4
  check('now: spare cash per share from the totals', E.signNow({fcf: 200, shares: 50}, 'cash'), 4);
  check('now: more cash than debt is a figure below zero', E.signNow({ndlev: -0.4, netcash: 50}, 'debt'), -0.4);
  check('now: net debt with a loss where the earnings should be has no figure', E.signNow({ndlev: -2, netcash: -100}, 'debt'), null);
  check('now: nothing in the file, no figure', ['grow', 'rpe', 'cash', 'shares', 'debt'].map(k => E.signNow({}, k)), [null, null, null, null, null]);
  // a year before, from the same file. Gross margin: 0.40 x 1.05 / 1.10 = 0.381818. Operating margin: 0.20 x 1.05 / 1.25 = 0.168.
  check('a year before: gross margin 38.18%', E.signAgo(Z, 'gm'), 0.40 * 1.05 / 1.10, 1e-12); check('a year before: gross margin, to six places', r6(E.signAgo(Z, 'gm')), 0.381818);
  check('a year before: operating margin 16.8%', E.signAgo(Z, 'om'), 0.168, 1e-12);
  // sales per employee: 300,000 x 1.02 / 1.05 = 291,428.57
  check('a year before: sales per employee 291,429', E.signAgo(Z, 'rpe'), 291428.571429, 1e-5);
  // spare cash per share: cash grew 20% on 4% fewer shares, so 5 x 0.96 / 1.20 = 4.00
  check('a year before: spare cash per share 4.00', E.signAgo(Z, 'cash'), 4, 1e-12);
  check('a year before: 100m shares, 4% more than now', E.signAgo(Z, 'shares'), 1e8, 1e-3);
  check('a year before: profit per share 4.00', E.signAgo(Z, 'eps'), 4, 1e-12);
  check('set against: sales growth, the year as a whole', [E.signAgo(Z, 'grow'), SG.grow.ago], [0.05, 'whole']);
  check('set against: returns, their five-year average', [E.signAgo(Z, 'roic'), E.signAgo(Z, 'roe'), SG.roic.ago, SG.roe.ago], [0.21, 0.12, 'avg5', 'avg5']);
  check('set against: nothing, for turnover, debt and book value', ['turn', 'stock', 'debt', 'book'].map(k => E.signAgo(Z, k)), [null, null, null, null]);
  check('a year before: without the growth figure, unknown', [E.signAgo({gm: 0.4, revg: 0.05}, 'gm'), E.signAgo({fcfps: 5, sh: 0.01}, 'cash'), E.signAgo({revg: 0.05}, 'grow')], [null, null, null]);
  check('a year before: a share count that moved by more than half is a split, not a trend', [E.signAgo({shares: 2e8, sh: 1}, 'shares'), E.signAgo({fcfps: 5, fcfg: 0.2, sh: 1}, 'cash')], [null, null]);
  check('a year before: a loss has no rate of change to undo', [E.signAgo({eps: -1, epsg: 0.5}, 'eps'), E.signAgo({om: -0.05, revg: 0.1, oig: 0.2}, 'om')], [null, null]);
  // 0.90 x 1.50 / 1.10 = 1.227: a margin above 100% is no margin
  check('a year before: an impossible margin is dropped', E.signAgo({gm: 0.9, revg: 0.5, gpg: 0.1}, 'gm'), null);
  // which signs a company gets
  check('signs for a shop that reports its inventory', E.signsFor({invt: 6, ato: 1.5}, 'shops'), ['grow', 'om', 'stock', 'roic', 'cash']);
  check('signs for a shop that does not: sales per dollar of assets takes its place', E.signsFor({ato: 1.5}, 'shops'), ['grow', 'om', 'turn', 'roic', 'cash']);
  check('signs for a shop with neither: the first is named, and shown as missing', E.signsFor({}, 'shops'), ['grow', 'om', 'stock', 'roic', 'cash']);
  check('both are kept on record, so the choice can change', E.signKeys('shops'), ['grow', 'om', 'stock', 'turn', 'roic', 'cash']);
  check('a fee business with no cash figure is read on profit per share', E.signsFor({eps: 3}, 'fees'), ['grow', 'om', 'rpe', 'eps', 'shares']);
  check('an unknown kind is read as the general one', E.signsFor(Z, 'nonsense'), ['grow', 'gm', 'roic', 'cash', 'shares']);
  // dates
  check('months back: a month end stays a month end', [E.monthsBack('2026-08-31', 12), E.monthsBack('2026-05-31', 3), E.monthsBack('2024-02-29', 12), E.monthsBack('2026-01-31', 3)], ['2025-08-31', '2026-02-28', '2023-02-28', '2025-10-31']);
  check('months back: any other day keeps its number', [E.monthsBack('2026-09-26', 12), E.monthsBack('2026-03-15', 6), E.monthsBack('2026-03-30', 1)], ['2025-09-26', '2025-09-15', '2026-02-28']);
  // better, worse or the same. Gross margin allows 0.3 of a point; the share count allows 0.5% and is better when lower.
  check('compare: 0.2 of a point is the same', E.signCompare(SG.gm, 0.402, 0.400), 'same'); check('compare: exactly the allowance is still the same', E.signCompare(SG.gm, 0.403, 0.400), 'same');
  check('compare: 0.31 of a point up is better, down is worse', [E.signCompare(SG.gm, 0.4031, 0.400), E.signCompare(SG.gm, 0.3969, 0.400)], ['better', 'worse']);
  check('compare: 1% fewer shares is better, 1% more is worse, 0.4% more is the same', [E.signCompare(SG.shares, 99, 100), E.signCompare(SG.shares, 101, 100), E.signCompare(SG.shares, 100.4, 100)], ['better', 'worse', 'same']);
  check('compare: debt down from 1.5 to 1.2 is better; 1.45 is the same', [E.signCompare(SG.debt, 1.2, 1.5), E.signCompare(SG.debt, 1.45, 1.5)], ['better', 'same']);
  // sales per employee allows 1%: 303,000 against 300,000 is exactly 1%, the same; 304,000 is better
  check('compare: an allowance that is a share of the earlier figure', [E.signCompare(SG.rpe, 303000, 300000), E.signCompare(SG.rpe, 304000, 300000)], ['same', 'better']);
  check('compare: a missing figure gives no answer', [E.signCompare(SG.gm, null, 0.4), E.signCompare(SG.gm, 0.4, null)], [null, null]);
  // reading one sign from five reports: up 0.4 of a point each quarter
  const five = [['2025-09-30', 0.380], ['2025-12-31', 0.384], ['2026-03-31', 0.388], ['2026-06-30', 0.392], ['2026-09-30', 0.396]].map(a => ({p: a[0], v: a[1]}));
  let x = E.readSign(SG.gm, five, 0.50);
  check('read: now, the report before and a year before', [x.now, x.period, x.prev, x.prevPeriod, x.year, x.yearPeriod], [0.396, '2026-09-30', 0.392, '2026-06-30', 0.380, '2025-09-30']);
  check('read: the record is used before the file\'s own sum', x.yearFrom, 'record');
  check('read: better than both, four reports running', [x.vsPrev, x.vsYear, x.run, x.state], ['better', 'better', 4, 'better']);
  // the same five, but the last quarter fell back by 0.5 of a point: worse than the report before, still better than a year before
  x = E.readSign(SG.gm, five.slice(0, 4).concat([{p: '2026-09-30', v: 0.387}]), null);
  check('read: slipped since the report before, still better than a year before', [x.vsPrev, x.vsYear, x.run, x.state], ['worse', 'better', 1, 'better']);
  // two reports a quarter apart: nothing on record from a year before, so the file's own sum is used (0.396 against 0.39 is 0.6 of a point)
  x = E.readSign(SG.gm, five.slice(3), 0.39);
  check('read: without a year on record, the file\'s figure', [x.year, x.yearFrom, x.vsYear, x.vsPrev, x.run, x.state], [0.39, 'year', 'better', 'better', 1, 'better']);
  x = E.readSign(SG.grow, [{p: '2026-09-30', v: 0.08}], 0.05);
  check('read: one report, sales growth against the year as a whole', [x.prev, x.vsPrev, x.year, x.yearFrom, x.vsYear, x.state], [null, null, 0.05, 'whole', 'better', 'better']);
  x = E.readSign(SG.turn, five.slice(3), null);
  check('read: with no year at all, the report before decides', [x.year, x.vsYear, x.vsPrev, x.state], [null, null, 'same', 'same']);
  x = E.readSign(SG.turn, [{p: '2026-09-30', v: 0.9}], null);
  check('read: one report and nothing to set it against is too early to say', [x.now, x.state, x.run], [0.9, null, 0]);
  x = E.readSign(SG.gm, [], 0.39); check('read: no figure, no reading', [x.now, x.state, x.year], [null, null, null]);
  // a report a year back is not "the report before"
  x = E.readSign(SG.gm, [{p: '2025-09-30', v: 0.380}, {p: '2026-09-30', v: 0.396}], null);
  check('read: a figure from a year back is the year before, not the report before', [x.prev, x.vsPrev, x.year, x.yearFrom, x.vsYear, x.run], [null, null, 0.380, 'record', 'better', 0]);
  // a run stops at a gap in the record: Mar, Jun, Sep 2026 after a lone Mar 2025
  x = E.readSign(SG.gm, [{p: '2025-03-31', v: 0.37}, {p: '2026-03-31', v: 0.388}, {p: '2026-06-30', v: 0.392}, {p: '2026-09-30', v: 0.396}], null);
  check('read: a run does not jump a gap in the record', [x.vsPrev, x.run, x.year], ['better', 2, null]);
  // headcount comes once a year: no report-to-report reading for sales per employee
  x = E.readSign(SG.rpe, [{p: '2025-09-30', v: 280000}, {p: '2026-06-30', v: 300000}, {p: '2026-09-30', v: 300000}], null);
  check('read: a yearly sign is set only against a year before', [x.prev, x.vsPrev, x.run, x.year, x.vsYear, x.state], [null, null, 0, 280000, 'better', 'better']);
  // 330 to 400 days counts as a year: a 53-week year (371 days) does, nine months (273) does not
  check('read: a 53-week year is a year', E.readSign(SG.gm, [{p: '2025-09-27', v: 0.38}, {p: '2026-10-03', v: 0.39}], null).yearFrom, 'record');
  check('read: nine months is not', E.readSign(SG.gm, [{p: '2025-12-31', v: 0.38}, {p: '2026-09-30', v: 0.39}], null).year, null);
  // the record, file by file
  const keep = n => () => n, A = (o) => Object.assign({sym: 'AAA', industry: 'Consulting Services', lastrep: '2026-06-30', revgq: 0.0612378, rpe: 250000, gm: 0.3, fcfps: 4.123456}, o);
  let rec = E.trackStep(null, [A()], {AAA: 'people'}, '2026-08-01', keep(12));
  check('record: the first file starts it, figures to five digits', rec, {AAA: {k: ['grow', 'rpe', 'gm', 'cash'], q: {'2026-06-30': [0.061238, 250000, 0.3, 4.1235]}, at: '2026-08-01', nu: '2026-08-01'}});
  const one = JSON.stringify(rec);
  let rec2 = E.trackStep(rec, [A({gm: 0.31})], {AAA: 'people'}, '2026-08-08', keep(12));
  check('record: a later file with the same report refreshes it', [rec2.AAA.q['2026-06-30'][2], Object.keys(rec2.AAA.q).length, rec2.AAA.at, rec2.AAA.nu], [0.31, 1, '2026-08-08', '2026-08-01']);
  check('record: the earlier record is not altered in place', JSON.stringify(rec), one);
  let rec3 = E.trackStep(rec2, [A({lastrep: '2026-09-30', gm: 0.32, revgq: 0.07})], {AAA: 'people'}, '2026-11-05', keep(12));
  check('record: a new report is added and dated', [Object.keys(rec3.AAA.q), rec3.AAA.q['2026-09-30'][2], rec3.AAA.at, rec3.AAA.nu], [['2026-06-30', '2026-09-30'], 0.32, '2026-11-05', '2026-11-05']);
  check('record: the same file again changes nothing', JSON.stringify(E.trackStep(rec3, [A({lastrep: '2026-09-30', gm: 0.32, revgq: 0.07})], {AAA: 'people'}, '2026-11-05', keep(12))), JSON.stringify(rec3));
  check('record: an older file changes nothing', JSON.stringify(E.trackStep(rec3, [A({gm: 0.99})], {AAA: 'people'}, '2026-08-08', keep(12))), JSON.stringify(rec3));
  check('record: no report date in the file, nothing kept', E.trackStep({}, [A({lastrep: null})], {AAA: 'people'}, '2026-08-01', keep(12)), {});
  check('record: no file date, the record is returned as it was', E.trackStep(rec3, [A()], {AAA: 'people'}, null, keep(12)) === rec3, true);
  check('record: a company nobody asked for is not recorded', E.trackStep({}, [A()], {}, '2026-08-01', keep(12)), {});
  // only the newest two are kept when two is the limit
  let rec4 = E.trackStep(rec3, [A({lastrep: '2026-12-31'})], {AAA: 'people'}, '2027-02-01', keep(2));
  check('record: only as many reports as asked for are kept, the newest', Object.keys(rec4.AAA.q), ['2026-09-30', '2026-12-31']);
  // a 2-for-1 split on 1 Dec 2026, after the last file read (5 Nov): what was recorded per share is on the old count
  let rec5 = E.trackStep(rec3, [A({lastrep: '2026-12-31', split: '2026-12-01', fcfps: 2.1})], {AAA: 'people'}, '2027-02-01', keep(12));
  check('record: after a split, earlier per-share figures are dropped and the rest kept', [rec5.AAA.q['2026-06-30'], rec5.AAA.q['2026-09-30'], rec5.AAA.q['2026-12-31'][3]], [[0.061238, 250000, 0.31, null], [0.07, 250000, 0.32, null], 2.1]);
  check('record: a split from before the last file read changes nothing', E.trackStep(rec3, [A({lastrep: '2026-12-31', split: '2026-10-01'})], {AAA: 'people'}, '2027-02-01', keep(12)).AAA.q['2026-09-30'][3], 4.1235);
  // read as another kind: the signs both kinds share keep their history, the new ones start empty
  let rec6 = E.trackStep(rec3, [A({lastrep: '2026-09-30', gm: 0.32, revgq: 0.07, om: 0.2, shares: 5e7})], {AAA: 'software'}, '2026-11-06', keep(12));
  check('record: read as another kind, shared signs keep their history', [rec6.AAA.k, rec6.AAA.q['2026-06-30'], rec6.AAA.q['2026-09-30']], [['grow', 'gm', 'om', 'cash', 'shares'], [0.061238, 0.31, null, 4.1235, null], [0.07, 0.32, 0.2, 4.1235, 5e7]]);
  // no longer wanted: kept for 200 days after the last file read (5 Nov 2026 to 24 May 2027 is 200 days), then dropped
  check('record: a company no longer wanted is kept for 200 days', [!!E.trackStep(rec3, [], {}, '2027-05-24', keep(12)).AAA, !!E.trackStep(rec3, [], {}, '2027-05-25', keep(12)).AAA], [true, false]);
  check('record: a wanted company that has left the file keeps its record', JSON.stringify(E.trackStep(rec3, [], {AAA: 'people'}, '2028-01-01', keep(12)).AAA), JSON.stringify(rec3.AAA));
  check('record: its figures for one sign, oldest first', E.signSeries(rec3.AAA, 'gm'), [{p: '2026-06-30', v: 0.31}, {p: '2026-09-30', v: 0.32}]);
  check('record: a sign that is not kept has no figures', [E.signSeries(rec3.AAA, 'om'), E.signSeries(null, 'gm')], [[], []]);
  // a company as the page reads it: the latest figures from the row, earlier reports from the record
  const row = A({lastrep: '2026-09-30', lastearn: '2026-11-04', gm: 0.32, revgq: 0.07, revg: 0.05, gpg: 0.08, emplg: 0.03, fcfg: 0.10, sh: 0});
  let R = E.signsRead(row, 'people', rec3.AAA, null, '2026-11-05');
  check('company: its kind, its report and when it came out', [R.kind, R.period, R.out, R.periods], ['people', '2026-09-30', '2026-11-04', ['2026-09-30', '2026-06-30']]);
  check('company: the four signs, in order', R.file.map(s => s.k), ['grow', 'rpe', 'gm', 'cash']);
  // growth 7% against 5% for the year: better (2 points). Sales per employee: 250,000 x 1.03 / 1.05 = 245,238, up 1.9%: better.
  // Gross margin: 0.32 x 1.05 / 1.08 = 0.3111, up 0.9 of a point: better; against 0.31 the report before, up a point: better.
  // Spare cash per share: 4.123456 / 1.10 = 3.7486, up 10%: better; against 4.1235 the report before: the same.
  check('company: sales growth', [R.file[0].now, R.file[0].year, R.file[0].yearFrom, R.file[0].state, R.file[0].vsPrev], [0.07, 0.05, 'whole', 'better', 'same']);
  check('company: sales per employee, a year before from the file', [r6(R.file[1].year), R.file[1].state, R.file[1].vsPrev], [245238.095238, 'better', null]);
  check('company: gross margin', [r6(R.file[2].year), R.file[2].prev, R.file[2].vsPrev, R.file[2].state], [0.311111, 0.31, 'better', 'better']);
  check('company: spare cash per share', [r6(R.file[3].year), R.file[3].vsYear, R.file[3].vsPrev], [3.748596, 'better', 'same']);
  check('company: four better', R.tally, {better: 4, worse: 0, same: 0, wait: 0, n: 4});
  check('company: it has reported since the file before', R.fresh, true);
  check('company: not fresh on a later file, nor with only one report on record', [E.signsRead(row, 'people', rec3.AAA, null, '2026-11-12').fresh, E.signsRead(A(), 'people', rec.AAA, null, '2026-08-01').fresh], [false, false]);
  // an older file on show: the record's later reports are left out of its reading
  R = E.signsRead(A({gm: 0.31}), 'people', rec3.AAA, null, '2026-08-08');
  check('company: an older file is read as it stands', [R.period, R.periods, R.file[2].now, R.file[2].prev, R.fresh], ['2026-06-30', ['2026-06-30'], 0.31, null, false]);
  R = E.signsRead({sym: 'BBB', gm: 0.3}, 'people', null, null, '2026-08-01');
  check('company: without a report date there is a reading and no record', [R.period, R.periods, R.file[2].now, R.file[2].state, R.tally.wait], [null, [], 0.3, null, 4]);
  R = E.signsRead(A({rpe: null}), 'people', rec3.AAA, null, '2026-08-08');
  check('company: a figure missing from this file, with the last one on record', [R.file[1].now, R.file[1].state, R.file[1].last], [null, null, null]);
  R = E.signsRead(A({lastrep: '2026-12-31', rpe: null}), 'people', rec3.AAA, null, '2027-02-01');
  check('company: the last figure on record is offered when the file has none now', R.file[1].last, {p: '2026-09-30', v: 250000});
  // the reader's own signs
  const own = {n: 'New bookings', up: true, q: {'2025-09-30': [20, '20'], '2026-06-30': [23, '23.0'], '2026-09-30': [22, '22']}};
  let o = E.readOwn(own, '2026-09-30');
  check('own sign: now, the report before and a year before, as typed', [o.now, o.text, o.prev, o.prevText, o.year, o.yearText, o.yearFrom], [22, '22', 23, '23.0', 20, '20', 'record']);
  check('own sign: better than a year before, worse than the report before', [o.vsYear, o.vsPrev, o.run, o.state, o.judged], ['better', 'worse', 1, 'better', false]);
  o = E.readOwn(Object.assign({}, own, {up: false}), '2026-09-30');
  check('own sign: when lower is better the readings turn round', [o.vsYear, o.vsPrev, o.state], ['worse', 'better', 'worse']);
  o = E.readOwn(own, '2026-12-31');
  check('own sign: nothing typed for this report yet, the last one is offered', [o.now, o.state, o.last], [null, null, {p: '2026-09-30', v: 22, t: '22'}]);
  o = E.readOwn(own, '2026-06-30');
  check('own sign: a later entry is left out when an earlier report is on show', [o.now, o.prev, o.year, o.state], [23, null, null, null]);
  o = E.readOwn({n: 'x', up: true, q: {'2026-09-30': [100.4, '100.4'], '2026-06-30': [100, '100']}}, '2026-09-30');
  check('own sign: a change of under half a percent is the same', [o.vsPrev, o.state], ['same', 'same']);
  o = E.readOwn({n: 'x', up: true}, '2026-09-30'); check('own sign: nothing typed at all', [o.now, o.state, o.last], [null, null, null]);
  o = E.readOwn(own, null); check('own sign: no report date, no reading', [o.now, o.state], [null, null]);
  const jd = {n: 'Outcome-based contracts', up: null, q: {'2026-03-31': 'same', '2026-06-30': 'better', '2026-09-30': 'better'}};
  o = E.readOwn(jd, '2026-09-30');
  check('own sign: a judgement is the reading, two reports running', [o.judged, o.now, o.state, o.run], [true, 'better', 'better', 2]);
  o = E.readOwn(jd, '2026-12-31'); check('own sign: no judgement yet for a new report', [o.now, o.state, o.last], [null, null, {p: '2026-09-30', v: 'better', t: 'better'}]);
  o = E.readOwn({n: 'x', up: null, q: {'2026-09-30': [5, '5']}}, '2026-09-30'); check('own sign: a figure where a judgement belongs is ignored', [o.now, o.state], [null, null]);
  check('own sign: a year-before figure goes on a report already used a year back', E.ownYearKey(own, '2026-09-30'), '2025-09-30');
  check('own sign: or else on the same day a year earlier', [E.ownYearKey(own, '2026-12-31'), E.ownYearKey(null, '2026-08-31')], ['2025-12-31', '2025-08-31']);
  check('tally: better, worse, the same and not yet known', E.signTally(['better', 'better', 'worse', 'same', null, undefined]), {better: 2, worse: 1, same: 1, wait: 2, n: 6});
  // the company with its own signs: one typed and better, one waiting
  R = E.signsRead(row, 'people', rec3.AAA, [own, {n: 'Staff kept busy', up: true, q: {}}], '2026-11-05');
  check('company: the reader\'s signs are counted with Prism\'s', [R.own.map(s => [s.i, s.n, s.state]), R.tally, R.todo], [[[0, 'New bookings', 'better'], [1, 'Staff kept busy', null]], {better: 5, worse: 0, same: 0, wait: 1, n: 6}, 1]);
  check('company: reports the reader has typed figures for are listed too', R.periods, ['2026-09-30', '2026-06-30', '2025-09-30']);
  // signs play no part in any test, list or order: the same companies, with and without the figures, land in the same places
  const T = '2026-11-19', plain = E.run(universe(), {}, {today: T}), rich = E.run(universe().map((r, i) => Object.assign(r, {rpe: 1e5 + i, emplg: 0.5, fcfps: 9, gpg: -0.5, ato: 3, invt: 9, bvps: 1, eps: i % 2 ? -5 : 5, roe5: 0.9, lastrep: '2026-09-30', lastearn: '2026-11-01'})), {}, {today: T});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.put, r.moon, r.slipping, r.ceiling, r.blocks];
  check('signs: every company is graded and listed the same with or without them', rich.rows.map(key), plain.rows.map(key));
  check('signs: the lists are the same', E.memberships(rich.rows, ['Q', 'V', 'S', 'P', 'T']), E.memberships(plain.rows, ['Q', 'V', 'S', 'P', 'T']));
  check('signs: the file is known to carry report dates, or not', [rich.can.signs, plain.can.signs], [true, false]);
  // the page: a note for every sign, and words for each way a single file can be read
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const what = new Function(ui.match(/const SGWHAT = \{[\s\S]*?\n\};/)[0] + '\nreturn SGWHAT;')(), ago = new Function(ui.match(/const SGAGO = \{[\s\S]*?\n\};/)[0] + '\nreturn SGAGO;')();
  check('page: every sign has a note saying what it measures', Object.keys(SG).filter(s => !what[s]), []);
  check('page: and no note is left over', Object.keys(what).filter(s => !SG[s]), []);
  check('page: each way a single file can be read is explained', [...new Set(Object.keys(SG).map(s => SG[s].ago || 'none'))].filter(a => !ago[a]), []);
  check('page: it never calls a company winning or losing itself', /is winning\.|is losing|a winner\b|Prism thinks/i.test(ui.replace(/Is the business winning\?/g, '').replace(/Signs that a business is winning\./g, '').replace(/show a business is winning/g, '').replace(/Whether the company is winning is your call/g, '')), false);
}

console.log('--- Banks and insurers on the A-list ---');
{ // A lender has six tests of its own. Worked by hand; the companies are invented.
  const C = E.CONTROLS, bank = o => Object.assign({roe5: 0.14, roe: 0.12, py: 15, revg5: 0.06, revg10: 0.05, roa: 0.012, sh: 0.01, eqa: 0.09}, o || {});
  let g = E.gradeLender(bank(), C);
  check('lender: a sound bank passes all six', [g.yes, g.no, g.unk, g.lender], [6, [], [], true]);
  check('lender: the six tests, by name', E.L_TESTS, ['returns', 'profitable', 'grows', 'assets', 'shares', 'cushion']);
  check('lender: 11% on the owners\' money over five years is not enough', E.gradeLender(bank({roe5: 0.11}), C).no, ['returns']);
  check('lender: nor is 9% now', E.gradeLender(bank({roe: 0.09}), C).no, ['returns']);
  check('lender: exactly 12% and 10% pass', E.gradeLender(bank({roe5: 0.12, roe: 0.10}), C).t.returns, true);
  check('lender: 0.9% on its assets fails', E.gradeLender(bank({roa: 0.009}), C).no, ['assets']);
  check('lender: owners\' money under 7% of assets fails', E.gradeLender(bank({eqa: 0.069}), C).no, ['cushion']);
  check('lender: nine years of profit, slow sales and a rising share count each fail', [E.gradeLender(bank({py: 9}), C).no, E.gradeLender(bank({revg5: 0.03}), C).no, E.gradeLender(bank({revg10: 0.03}), C).no, E.gradeLender(bank({sh: 0.03}), C).no], [['profitable'], ['grows'], ['grows'], ['shares']]);
  g = E.gradeLender(bank({roa: null, eqa: null}), C);
  check('lender: a test the file can\'t answer is not a pass', [g.yes, g.unk], [4, ['assets', 'cushion']]);
  // in a whole file: banks sit beside ordinary companies
  const fin = (sym, o) => mk(sym, Object.assign({sector: 'Financials', industry: 'Banks - Regional', lev: null, ev_ebitda: null, pe: 10, pe10: 14, roe5: 0.14, roe: 0.12, py: 15, revg5: 0.06, roa: 0.012, sh: 0.01, equity: 9e8, assets: 1e10, dd: -0.30, epsgq: 0.05}, o || {}));
  const u = universe().concat([fin('GOODB'), fin('THINB', {equity: 6e8}), fin('WEAKB', {roe5: 0.07, roe: 0.06, roa: 0.006}), fin('TINYB', {cap: 1e8}), fin('SLIPB', {roe: 0.08, revgq: -0.05, epsgq: -0.20, oig: 0.50})]);
  const res = E.run(u, {}, {today: '2026-11-19'}), by = {}; res.rows.forEach(r => { by[r.sym] = r; });
  check('bank: set aside from the five questions, and still graded', [by.GOODB.aside, by.GOODB.scored, by.GOODB.g, by.GOODB.a.lender, by.GOODB.grade, by.GOODB.alist], ['financial', false, null, true, 'A', true]);
  check('bank: thin capital is one test short', [by.THINB.a.yes, by.THINB.a.no, by.THINB.grade, by.THINB.alist], [5, ['cushion'], 'B', false]);
  check('bank: the next tier lets it on', E.run(u.map(r => Object.assign({}, r)), {}, {today: '2026-11-19', tierB: true}).rows.find(r => r.sym === 'THINB').alist, true);
  check('bank: a weak one is nowhere near', [by.WEAKB.a.yes, by.WEAKB.alist], [4, false]);
  check('bank: one too small to score is not graded', [by.TINYB.a, by.TINYB.alist], [null, false]);
  check('bank: the reader\'s own choice still wins', E.run(u.map(r => Object.assign({}, r)), {}, {today: '2026-11-19', pins: {GOODB: 'out', WEAKB: 'in'}}).rows.filter(r => /B$/.test(r.sym) && r.alist).map(r => r.sym), ['WEAKB']);
  // what its price implies comes from earnings alone (a P/E of 10 is a 10% earnings yield); a bank's cash-flow yield is left out of it
  check('bank: the price is read from earnings alone', [by.GOODB.impg, by.GOODB.impg_e, by.GOODB.ceiling], [E.impliedGrowth(0.10, res.C), E.impliedGrowth(0.10, res.C), null]);
  // on sale: P/E 10 against its own 14 is 71%, under 75%; and 30% off its high. Two signs.
  check('bank: on sale is judged as for any company', [by.GOODB.sale.own, by.GOODB.sale.high, by.GOODB.onSale], [true, true, true]);
  check('bank: on the A-list and on-sale lists, not on the five-question ones', (() => { const m = E.memberships(res.rows, ['Q', 'V', 'S', 'P', 'T']); return [m.A.includes('GOODB'), m.sale.includes('GOODB'), m.all.includes('GOODB')]; })(), [true, true, false]);
  // slipping: the return on its owners' money is 8% against 14% over five years (under 80% of it); profit per share fell 20% in the quarter.
  // A rising "operating profit" figure does not rescue a lender: that figure means little for a bank.
  check('bank: slipping is read on the owners\' money and on profit per share', [by.SLIPB.slip.s.returns, by.SLIPB.slip.s.profit, by.SLIPB.slipping], [true, true, 'slipping']);
  check('bank: a steady one is not slipping', [by.GOODB.slip.s.returns, by.GOODB.slip.s.profit], [false, false]);
  check('ordinary companies are graded exactly as before', universe().length === 0 ? null : res.rows.filter(r => r.scored).every(r => r.a && !r.a.lender), true);
  // the new columns change nothing for an ordinary company
  const plain = E.run(universe(), {}, {today: '2026-11-19'}), rich = E.run(universe().map((r, i) => Object.assign(r, {roa: 0.5, equity: 1, assets: 2, capex: -9e9, invcf: -9e9, debtg: i % 2 ? 5 : -0.5, goodwill: 9e9, tenk: '2026-02-01', insider: 0.9})), {}, {today: '2026-11-19'});
  const key = r => [r.sym, r.Q, r.V, r.P, r.T, r.g, r.n5, r.lists, r.grade, r.alist, r.onSale, r.put, r.moon, r.slipping, r.ceiling, r.blocks];
  check('the columns for the two tests of management move no ordinary company', rich.rows.map(key), plain.rows.map(key));
  check('the file is known to carry what a bank is graded on, or not', [res.can.lender, plain.can.lender, rich.can.cash, plain.can.cash], [true, false, false, false]);
}

console.log('--- How well is it run, and how does it treat its owners ---');
{ const C = E.CONTROLS, co = (sym, o) => Object.assign({sym, industry: 'Widgets', lane: 'standard', primary: true, pool: 'main', cap: 1e9}, o || {});
  // where a company stands among five with a figure: 30%, 20%, 15%, 10%, 5%, and one with none
  const G = [co('A1', {roic5: 0.30}), co('A2', {roic5: 0.20}), co('A3', {roic5: 0.15}), co('A4', {roic5: 0.10}), co('A5', {roic5: 0.05}), co('A6', {})];
  let st = E.standing(G[0], G, 'roic5', true, 5);
  check('standing: the best of five beats all four others', [st.v, st.n, st.beats, st.share, st.median, st.word], [0.30, 5, 4, 1, 0.15, 'ahead']);
  st = E.standing(G[2], G, 'roic5', true, 5); check('standing: the middle one beats two of four', [st.beats, st.share, st.word], [2, 0.5, 'middle']);
  st = E.standing(G[4], G, 'roic5', true, 5); check('standing: the worst beats none', [st.beats, st.word], [0, 'behind']);
  st = E.standing(G[5], G, 'roic5', true, 5); check('standing: no figure, no standing', [st.v, st.n, st.beats, st.word, st.median], [null, 5, null, null, 0.15]);
  check('standing: four companies are too few to rank', E.standing(G[0], G.slice(0, 4), 'roic5', true, 5).word, null);
  // when lower is better: share counts of -3%, 0%, 2%, 5%, 10%
  const H = [-0.03, 0, 0.02, 0.05, 0.10].map((v, i) => co('S' + i, {sh: v}));
  check('standing: the fastest-shrinking share count is ahead', [E.standing(H[0], H, 'sh', false, 5).beats, E.standing(H[0], H, 'sh', false, 5).word, E.standing(H[4], H, 'sh', false, 5).word], [4, 'ahead', 'behind']);
  // a tie counts as half: 10%, 10%, 5%, 5%, 1% -> the first beats three and ties one
  const T = [0.10, 0.10, 0.05, 0.05, 0.01].map((v, i) => co('T' + i, {om: v}));
  check('standing: a tie counts as half', E.standing(T[0], T, 'om', true, 5).beats, 3.5);
  // two thirds of the others is ahead, one third is behind: four companies, min 4
  const Q = [0.4, 0.3, 0.2, 0.1].map((v, i) => co('Q' + i, {om: v}));
  check('standing: beating two of three is ahead, one of three is behind', [E.standing(Q[1], Q, 'om', true, 4).word, E.standing(Q[2], Q, 'om', true, 4).word], ['ahead', 'behind']);
  // debt: a company with net debt and a negative multiple has no figure
  check('debt figure: 1.5, net cash, and a loss', [E.debtFig({ndlev: 1.5, netcash: -5}), E.debtFig({ndlev: -0.4, netcash: 5}), E.debtFig({ndlev: -2, netcash: -5}), E.debtFig({})], [1.5, -0.4, null, null]);
  // who is measured against whom
  check('peers: an ordinary company, a lender, and those with no group', [E.peerKey(co('x')), E.peerKey(co('x', {lane: 'financial'})), E.peerKey(co('x', {lane: 'property'})), E.peerKey(co('x', {pool: 'micro'})), E.peerKey(co('x', {primary: false})), E.peerKey(co('x', {industry: null}))], ['s|Widgets', 'f|Widgets', null, null, null, null]);
  const sized = [100, 80, 50, 40, 30, 20, 10].map(v => co('C' + v, {cap: v * 1e9})), pg = E.peerGroups(sized.concat([co('L1', {lane: 'financial', cap: 5e9}), co('P1', {lane: 'property'})]));
  check('peers: grouped by industry and sort, largest first', [Object.keys(pg).sort(), pg['s|Widgets'].map(r => r.sym)], [['f|Widgets', 's|Widgets'], ['C100', 'C80', 'C50', 'C40', 'C30', 'C20', 'C10']]);
  // the four nearest in size to the 40: 50 and 30, then 80 and 20, which are equally far (twice and half); listed largest first
  const by = {}; sized.forEach(r => { by[r.sym] = r; });
  check('rivals: the four nearest in size', E.rivalsOf(by.C40, sized, 4, null, by).map(r => r.sym), ['C80', 'C50', 'C30', 'C20']);
  check('rivals: the largest company looks down', E.rivalsOf(by.C100, sized, 2, null, by).map(r => r.sym), ['C80', 'C50']);
  check('rivals: the reader\'s own choice, in the reader\'s order, without itself or strangers', E.rivalsOf(by.C40, sized, 4, ['C10', 'ZZZ', 'C40', 'C100'], by).map(r => r.sym), ['C10', 'C100']);
  check('rivals: a choice with nobody from the file falls back on size', E.rivalsOf(by.C40, sized, 2, ['ZZZ'], by).map(r => r.sym), ['C50', 'C30']);
  // the whole reading for one company among six
  const W = [0.30, 0.20, 0.15, 0.10, 0.05, 0.02].map((v, i) => co('W' + i, {cap: (6 - i) * 1e9, roic5: v, roic: v, revg5: 0.10 - i * 0.01, om: v, sh: -0.02 + i * 0.01, ndlev: i * 0.5, netcash: -1}));
  let R = E.runRead(W[0], E.peerGroups(W), C, null, null);
  check('run: an ordinary company, set beside six, ahead on all six measures', [R.kind, R.of, R.ahead, R.middle, R.behind, R.measures.map(m => m.k)], ['std', 6, 6, 0, 0, ['roic5', 'roic', 'revg5', 'om', 'sh', 'debt']]);
  check('run: its four nearest rivals', R.rivals.map(r => r.sym), ['W1', 'W2', 'W3', 'W4']);
  R = E.runRead(W[5], E.peerGroups(W), C, ['W0'], (() => { const b = {}; W.forEach(r => { b[r.sym] = r; }); return b; })());
  check('run: the weakest is behind on all six, beside the rival the reader chose', [R.behind, R.rivals.map(r => r.sym), R.picked], [6, ['W0'], true]);
  check('run: a lender is read on a lender\'s measures', E.runRead(co('L', {lane: 'financial'}), {}, C, null, null).measures.map(m => m.k), ['roe5', 'roe', 'revg5', 'roa', 'sh', 'eqa']);
  check('run: a property company has no group, so no reading', E.runRead(co('P', {lane: 'property'}), {}, C, null, null), null);
  check('run: each measure has a name, a direction and a unit', Object.keys(E.RUN_MEASURES).every(k => E.RUN_MEASURES[k].length === 6 && E.RUN_MEASURES[k].every(m => typeof m[1] === 'string' && typeof m[2] === 'boolean' && /^(pct|x)$/.test(m[3]))), true);
  // where a year's cash went. The business brought in 1,000. Capital spending 200. Investing took 500 in all, so 300 went on
  // acquisitions and other investments. Dividends: 2 a share on 100 shares = 200. Buybacks: 3% of a 5,000 market value = 150.
  // Debt is 1,100 after growing 10%, so it was 1,000: it borrowed 100. Stock pay 50.
  const Z = {lane: 'standard', ocf: 1000, capex: -200, invcf: -500, div: 2, shares: 100, buyback: 0.03, cap: 5000, debt: 1100, debtg: 0.10, sbc: 50, fcf: 800, ni: 500, insider: 0.05, sh: -0.02};
  const r9 = o => { const x = {}; Object.keys(o).forEach(k => { x[k] = typeof o[k] === 'number' ? Math.round(o[k] * 1e9) / 1e9 : o[k]; }); return x; };
  check('cash: where the 1,000 went', r9(E.cashUse(Z)), {made: 1000, kept: 200, bought: 300, paid: 200, back: 150, debt: -100, stock: 50});
  check('cash: debt down from 1,000 to 800 is 200 repaid', r9(E.cashUse(Object.assign({}, Z, {debt: 800, debtg: -0.2}))).debt, 200);
  check('cash: selling more than it bought shows as money in', E.cashUse(Object.assign({}, Z, {invcf: 100})).bought, -300);
  check('cash: new shares sold show as money in', r9(E.cashUse(Object.assign({}, Z, {buyback: -0.01}))).back, -50);
  check('cash: without capital spending, two lines are unknown', [E.cashUse(Object.assign({}, Z, {capex: null})).kept, E.cashUse(Object.assign({}, Z, {capex: null})).bought], [null, null]);
  check('cash: none for a bank, and none when the business brought in no cash', [E.cashUse(Object.assign({}, Z, {lane: 'financial'})), E.cashUse(Object.assign({}, Z, {ocf: -5})), E.cashUse(Object.assign({}, Z, {ocf: null}))], [null, null, null]);
  check('dividends in dollars: per share, or from the yield, or none, or unknown', [E.paidOut({div: 2, shares: 100}), E.paidOut({dy: 0.02, cap: 5000}), E.paidOut({div: 0}), E.paidOut({})], [200, 100, 0, null]);
  // owners: 200 of dividends and 150 of buybacks is 350, which is 43.75% of 800 of spare cash; stock pay of 50 is 6.25% of it
  let O = E.ownersRead(Z);
  check('owners: what they got, against spare cash', [O.insider, O.shares, O.paid, r9({v: O.back}).v, r9({v: O.handed}).v, O.of, O.base, r9({v: O.handedShare}).v, O.stock, O.stockShare], [0.05, -0.02, 200, 150, 350, 'cash', 800, 0.4375, 50, 0.0625]);
  O = E.ownersRead(Object.assign({}, Z, {lane: 'financial'}));
  check('owners: for a bank, against profit, and no stock-pay line', [O.of, O.base, r9({v: O.handedShare}).v, O.stock, O.stockShare], ['profit', 500, 0.7, null, null]);
  O = E.ownersRead({lane: 'standard'}); check('owners: an empty file says nothing', [O.insider, O.shares, O.paid, O.back, O.handed, O.handedShare, O.stock], [null, null, null, null, null, null, null]);
  O = E.ownersRead(Object.assign({}, Z, {fcf: -10})); check('owners: with no spare cash there is nothing to take a share of', [O.handedShare, O.stockShare], [null, null]);
  // the page: a name for every test, and a rules number that keeps a rule change from being reported as news
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const AT = new Function(ui.match(/const AT = \{[^\n]*\};/)[0] + '\nreturn AT;')();
  check('page: every test of a business or a bank has a name', E.A_TESTS.concat(E.L_TESTS).filter(k => !AT[k]), []);
  check('page: lists are compared only between files read under the same rules', /const RULES_V = \d+;/.test(ui) && /rv: RULES_V/.test(ui) && (ui.match(/H\.prev\.rv === RULES_V/g) || []).length >= 2, true);
}

console.log('--- Research from the filings ---');
{ // The tools that fetch and check a research file (tools/research). Nothing here touches the network: the texts are invented.
  const ED = require('../tools/research/edgar.js'), BR = require('../tools/research/brief.js'), os = require('os');
  // a filing's HTML as plain text
  check('text: tags go, entities are read, a table row keeps its cells apart',
    ED.toText('<p>Item&nbsp;1.&#160;Business</p><table><tr><td>Sales</td><td>100</td></tr></table><div>We&rsquo;re &ldquo;big&rdquo; &#8212; really.</div><script>x()</script>'), 'Item 1. Business\nSales | 100\n\nWe\'re "big" - really.');
  check('text: the hidden tagging block of a filing is dropped', ED.toText('<ix:header><p>hidden</p></ix:header><p>Shown</p>'), 'Shown');
  // the parts of an annual report: the table of contents names each part once, with almost nothing after it
  const A = 'We make widgets. '.repeat(30), B = 'Demand may fall. '.repeat(30), D = 'Sales rose this year. '.repeat(30);
  const tenK = ['Table of Contents', 'Item 1. Business 3', 'Item 1A. Risk Factors 9', 'Item 7. Management\'s Discussion and Analysis 20', 'Item 8. Financial Statements 40', 'PART I',
    'Item 1. Business', A, 'Item 1A. Risk Factors', B, 'Item 1B. Unresolved Staff Comments', 'None.', 'Item 2. Properties', 'Offices.', 'Item 7. Management\'s Discussion and Analysis', D, 'Item 7A. Quantitative Disclosures', 'None.', 'Item 8. Financial Statements', 'Numbers.'].join('\n');
  const it = ED.items10K(tenK);
  check('annual report: the business part holds the business and stops before the risks', [it['1'].includes(A.trim()), it['1'].includes('Demand may fall'), it['1'].includes('Sales rose')], [true, false, false]);
  check('annual report: the risks stop before the next part', [it['1a'].includes(B.trim()), it['1a'].includes('We make widgets'), it['1a'].includes('Unresolved')], [true, false, false]);
  check('annual report: the discussion of the year stops before the next part', [it['7'].includes(D.trim()), it['7'].includes('Quantitative'), it['7'].includes('Numbers.')], [true, false, false]);
  check('annual report: a part that is not there comes back empty', ED.items10K('Nothing here.')['7'], '');
  // a proxy statement: the heading in the table of contents is followed by dots and page numbers, the real one by text
  const pay = 'The bonus depends on sales growth and on return on capital. '.repeat(20);
  const proxy = ['Compensation Discussion and Analysis ........ 30', 'Summary Compensation Table ........ 45', 'Security Ownership of Certain Beneficial Owners ........ 60', '', 'Compensation Discussion and Analysis', pay,
    'As described in the Compensation Discussion and Analysis above, and at much greater length than a heading would ever run to, the committee reviewed the programme, the peer group and the results for the year in full.',
    'Summary Compensation Table', 'Name | Year | Total', 'Chief Executive | 2026 | 21,000,000', 'Security Ownership of Certain Beneficial Owners', 'All directors and officers as a group own 1.2%.'].join('\n');
  const pp = ED.partsProxy(proxy);
  check('proxy: the pay discussion starts at its real heading, not in the table of contents', [pp.pay.startsWith('Compensation Discussion and Analysis\nThe bonus depends'), pp.table.includes('21,000,000'), pp.owners.includes('own 1.2%')], [true, true, true]);
  check('proxy: when the title is a picture, the headings that open the section are tried', ED.partsProxy('Advisory vote ........ 3\n\nExecutive Compensation Highlights\n' + pay).pay.startsWith('Executive Compensation Highlights'), true);
  // ten years of reported figures: a company changed the tag for dividends in 2023; a quarter's figure and a 10-Q are left out
  const yr = (y, v, form) => ({start: y + '-01-01', end: y + '-12-31', val: v, form: form || '10-K', filed: (y + 1) + '-02-15'}), bal = (y, v) => ({end: y + '-12-31', val: v, form: '10-K', filed: (y + 1) + '-02-15'});
  const facts = {facts: {'us-gaap': {
    Revenues: {units: {USD: [yr(2021, 100), yr(2022, 110), yr(2023, 120), yr(2024, 130), {start: '2024-10-01', end: '2024-12-31', val: 35, form: '10-K', filed: '2025-02-15'}, yr(2024, 999, '10-Q')]}},
    NetCashProvidedByUsedInOperatingActivities: {units: {USD: [yr(2021, 20), yr(2022, 22), yr(2023, 24), yr(2024, 26)]}},
    PaymentsOfDividendsCommonStock: {units: {USD: [yr(2021, 5), yr(2022, 6)]}}, PaymentsOfDividends: {units: {USD: [yr(2022, 77), yr(2023, 7), yr(2024, 8)]}},
    PaymentsForRepurchaseOfCommonStock: {units: {USD: [yr(2021, 3), yr(2022, 3), yr(2024, 4)]}},
    Goodwill: {units: {USD: [bal(2021, 50), bal(2022, 50), bal(2023, 60), bal(2024, 60)]}},
    WeightedAverageNumberOfDilutedSharesOutstanding: {units: {shares: [yr(2021, 1000), yr(2022, 990), yr(2023, 980), yr(2024, 970)]}}}}};
  const ty = ED.tenYears(facts);
  check('ten years: the years on record', ty.years, ['2021', '2022', '2023', '2024']);
  check('ten years: only a full year from an annual report counts', ty.rows.sales, [100, 110, 120, 130]);
  check('ten years: a change of tag is followed, the older tag winning where both report a year', ty.rows.paid, [5, 6, 7, 8]);
  check('ten years: a year with no figure is a gap, not a zero', ty.rows.back, [3, 3, null, 4]);
  check('ten years: a year-end balance, and a count of shares', [ty.rows.goodwill, ty.rows.shares], [[50, 50, 60, 60], [1000, 990, 980, 970]]);
  check('ten years: a line with no tag is left out, and two years are too few for a table', [ty.rows.kept, ED.tenYears({facts: {'us-gaap': {Revenues: {units: {USD: [yr(2023, 1), yr(2024, 2)]}}}}})], [undefined, null]);
  check('the name a rival would use', ['Widget Works Holdings, Inc.', 'The Gadget Company', 'Acme plc', 'Bolt Corp.'].map(ED.shortName), ['Widget Works', 'Gadget', 'Acme', 'Bolt']);
  // "Booking" alone is an everyday word in other companies' reports, so the fuller name is kept
  check('a name that would shrink to one everyday word keeps its second', ['Booking Holdings Inc.', 'Match Group, Inc.'].map(ED.shortName), ['Booking Holdings', 'Match Group']);
  check('mentions: the name as it is written, capitals and all', [ED.mentions('We compete with Booking Holdings and with other online travel companies in every market we serve.', 'Booking Holdings', 5).length, ED.mentions('Our online booking volumes compete for attention with many other things that travelers could be doing.', 'Booking', 5).length], [1, 0]);
  check('annual report: legal proceedings and the report on controls are cut out too', (() => { const t = ['Item 3. Legal Proceedings', 'We are party to a claim. '.repeat(20), 'Item 4. Mine Safety Disclosures', 'None.', 'Item 9A. Controls and Procedures', 'Our controls were effective. '.repeat(20), 'Item 9B. Other Information', 'None.'].join('\n'), it = ED.items10K(t); return [it['3'].includes('party to a claim'), it['3'].includes('Mine Safety'), it['9a'].includes('controls were effective'), it['9a'].includes('Other Information')]; })(), [true, false, true, false]);
  check('mentions: whole words only, as paragraphs', ED.mentions('Our rivals include Acme and others, with whom we compete on price in every one of our markets.\nAcmeology is a different thing altogether and has nothing to do with it, in any market.\nShort Acme.', 'Acme', 5).length, 1);
  // checking a passage against a filing
  const T = BR.norm('We compete with Acme Corp. and  Bolt  Inc.\nOur “platform” grew 12% | in 2026 — a record.');
  check('passage: found word for word', BR.found('We compete with Acme Corp. and Bolt Inc.', T), true);
  check('passage: case, spacing, curly quotes, dashes and table bars do not matter', BR.found('our "platform"   GREW 12% in 2026 - a record', T), true);
  check('passage: a changed word is not found', BR.found('We compete with Acme Corp. and Nut Inc.', T), false);
  check('passage: two parts joined by dots must both be there, in order', [BR.found('We compete with Acme Corp. ... grew 12% in 2026', T), BR.found('grew 12% in 2026 ... We compete with Acme Corp.', T)], [true, false]);
  check('passage: a scrap of a few letters proves nothing', [BR.found('Acme', T), BR.found('', T)], [false, false]);
  // a whole brief against a folder
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-research-')), w = (f, o) => fs.writeFileSync(path.join(dir, f), typeof o === 'string' ? o : JSON.stringify(o));
  w('meta.json', {sym: 'WDG.X', cik: '0000000001', name: 'Widget Works Inc.', fetched: '2026-11-24', sources: [{id: 'k', form: '10-K', filed: '2026-02-01', period: '2025-12-31', url: 'https://www.sec.gov/Archives/k.htm'}, {id: 'p', form: 'DEF 14A', filed: '2026-03-01', url: 'https://www.sec.gov/Archives/p.htm'}]});
  w('k.full.txt', 'We make widgets for factories. We compete with Bolt Inc. and Nut Corp. on price.\nWe paid $900 million for Gadget Co. in 2024.');
  w('p.full.txt', 'The chief executive\'s total pay for 2025 was $21,000,000. The yearly bonus depends on sales growth.');
  w('rivals.json', [{sym: 'BLT.X', name: 'Bolt Inc.', url: 'https://www.sec.gov/Archives/bolt.htm', filed: '2026-02-10', competition: 'Our main competitor is Widget Works, which is larger than we are.', mentions: []}]);
  w('tenyears.json', ty);
  w('brief.json', {v: 1, sym: 'WDG.X', read: '2026-11-24', business: 'It makes widgets for factories.', rivalSymbols: ['blt.x', 'WDG.X', 'not a symbol!'], cant: ['Whether customers are leaving.'],
    sources: [{id: 'k', form: '10-K', url: 'https://example.com/changed'}, {id: 'r1', form: '10-K', who: 'Bolt Inc.', filed: '2026-02-10', url: 'https://www.sec.gov/Archives/bolt.htm'}, {id: 'r2', form: '10-K', who: 'Nobody', url: 'https://www.sec.gov/Archives/unknown.htm'}],
    sections: {rivals: [{t: 'It names Bolt and Nut as rivals.', q: 'We compete with Bolt Inc. and Nut Corp. on price.', s: 'k', tone: 'shouting'}],
      run: [{t: 'It paid $900 million for Gadget.', q: 'We paid $900 million for Gadget Co. in 2024.', s: 'k', tone: 'warn'}, {t: 'It paid $9 billion for Gadget.', q: 'We paid $9 billion for Gadget Co. in 2024.', s: 'k', tone: ''}],
      owners: [{t: 'The chief executive was paid $21 million.', q: 'total pay for 2025 was $21,000,000', s: 'p', tone: ''}, {t: 'A passage placed in the wrong filing.', q: 'total pay for 2025 was $21,000,000', s: 'k', tone: ''}],
      namedBy: [{t: 'Bolt calls it its main competitor.', q: 'Our main competitor is Widget Works, which is larger than we are.', s: 'r1', tone: ''}, {t: 'From a filing that is not in the folder.', q: 'Our main competitor is Widget Works', s: 'r2', tone: ''}]}});
  const R = BR.check(dir, path.join(dir, 'brief.json')), O = R.out;
  check('brief: findings whose passages are in the filing are kept, the rest thrown away', [O.kept, O.dropped], [4, 3]);
  check('brief: kept where they belong', [O.sections.rivals.length, O.sections.run.length, O.sections.owners.length, O.sections.namedBy.length, O.sections.stands.length], [1, 1, 1, 1, 0]);
  check('brief: a tone it does not know is no tone', [O.sections.rivals[0].tone, O.sections.run[0].tone], ['', 'warn']);
  check('brief: the company\'s own sources come from the folder, whatever the reader wrote', O.sources.find(x => x.id === 'k').url, 'https://www.sec.gov/Archives/k.htm');
  check('brief: a rival\'s report must be one the folder holds', [O.sources.map(x => x.id), R.problems.some(x => /source r2 is not a filing in the folder/.test(x))], [['k', 'p', 'r1'], true]);
  check('brief: rivals\' symbols are tidied, itself and nonsense left out', O.rivalSymbols, ['BLT.X']);
  check('brief: the ten-year table is added by the tool, not the reader', O.tenYears.rows.sales, [100, 110, 120, 130]);
  check('brief: nothing reads like advice', R.advice, false);
  w('advice.json', {v: 1, sym: 'WDG.X', business: 'A fine company. Investors should buy the shares.', sections: {}});
  check('brief: one that says what to do with the shares is flagged', BR.check(dir, path.join(dir, 'advice.json')).advice, true);
  BR.check(dir, path.join(dir, 'brief.json'));
  const outFile = path.join(dir, 'research.json'); check('pack: one brief packed', BR.pack(outFile, [dir, path.join(dir, 'nothing-here')]), 1);
  const packed = JSON.parse(fs.readFileSync(outFile, 'utf8')); check('pack: the file Prism loads', [packed.v, packed.app, Object.keys(packed.briefs), packed.briefs['WDG.X'].kept], [1, 'prism-research', ['WDG.X'], 4]);
  // the online route: the queue comes out of the store, the briefs go back into it (tools/research/desk.js)
  const DK = require('../tools/research/desk.js');
  const qdoc = {v: 1, app: 'prism-reading-list', made: '2026-11-24', at: '2026-11-24T10:00:00.000Z', fileDate: '2026-11-20', companies: [
    {sym: 'WDG.X', name: 'Widget Works Inc.', cik: '1', industry: 'Tools', kind: 'maker', tenk: '2026-02-01', have: null, asked: '2026-11-24T09:00:00.000Z', price: 12.5, rivals: [{sym: 'BLT.X', name: 'Bolt Inc.', cik: '2'}, {sym: 'bad sym', cik: '3'}, {sym: 'NUT.X', name: 'Nut Corp.'}]},
    {sym: 'NOC.X', name: 'No number'}, {sym: 'WDG.X', name: 'Twice', cik: '1'}, {sym: '<b>', cik: '4'}]};
  const rl = DK.list({version: 3, data: qdoc});
  check('queue: the reading list holds each company once, with its regulator\'s number, and nothing but names and numbers', [rl.app, rl.companies.map(c => c.sym), Object.keys(rl.companies[0]).sort(), rl.companies[0].rivals],
    ['prism-reading-list', ['WDG.X'], ['asked', 'cik', 'have', 'industry', 'kind', 'name', 'rivals', 'sym', 'tenk'], [{sym: 'BLT.X', name: 'Bolt Inc.', cik: '2'}]]);
  check('queue: what is not a queue is refused', (() => { try { DK.list({app: 'something-else', companies: []}); return 'taken'; } catch (e) { return 'refused'; } })(), 'refused');
  BR.check(dir, path.join(dir, 'brief.json'), 'Reader <b>One</b>');
  const dk = DK.docs(path.join(dir, 'out'), 'Another reader', [dir, path.join(dir, 'nothing-here')], {data: {v: 1, done: {'OLD.X': {at: '2026-11-01T00:00:00.000Z', read: '2026-11-01', by: 'Earlier', k: '2026-02-02', n: 9}, 'bad key': {at: 'x'}}}}, '2026-11-24T12:00:00.000Z');
  const bdoc = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'briefs', 'WDG.X.json'), 'utf8')), idoc = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'prism-read.json'), 'utf8'));
  check('store: one document for each checked brief, saying what read it and when', [dk.wrote, dk.skipped, bdoc.sym, bdoc.at, bdoc.brief.kept, bdoc.brief.by], [['WDG.X'], ['nothing-here'], 'WDG.X', '2026-11-24T12:00:00.000Z', 4, 'Reader bOneb']);
  check('store: the index keeps what was there and adds the new reading', [Object.keys(idoc.done).sort(), idoc.done['WDG.X'], idoc.done['OLD.X'].n], [['OLD.X', 'WDG.X'], {at: '2026-11-24T12:00:00.000Z', read: '2026-11-24', by: 'Reader bOneb', k: '2026-02-01', n: 4}, 9]);
  fs.rmSync(dir, {recursive: true, force: true});
  // the page: it shows the same sections, links only to the regulator, and cleans a research file both when it is loaded and when it is read back
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const BSEC = new Function(ui.match(/const BSEC = \[[^\]]*\];/)[0] + '\nreturn BSEC;')();
  check('page: it shows the sections a brief has', BSEC, BR.SECTIONS);
  const page = new Function('day', 'esc', ui.match(/const BSEC = [\s\S]*?\nfunction cleanBrief\(b\) \{[\s\S]*?\n\}\n/)[0] + '\nreturn {cleanBrief, secUrl};')(x => x, x => x);
  check('page: a link is made only to the regulator\'s own site', ['https://www.sec.gov/Archives/x.htm', 'http://www.sec.gov/x', 'https://www.sec.gov.evil.example/x', 'javascript:alert(1)', 'https://www.sec.gov/x" onclick="y'].map(page.secUrl), ['https://www.sec.gov/Archives/x.htm', null, null, null, null]);
  const cb = page.cleanBrief(packed.briefs['WDG.X']);
  check('page: a checked brief comes through whole', [cb.sym, cb.sections.run.length, cb.sources.length, cb.rivalSymbols, cb.tenYears.years.length, cb.cant.length], ['WDG.X', 1, 3, ['BLT.X'], 4, 1]);
  const bad = page.cleanBrief({v: 1, sym: 'WDG.X', sections: {run: [{t: 'x', q: 'y', s: 'zz'}, {t: 5, q: 'y', s: 'k'}, {t: 'ok', q: 'passage', s: 'k', tone: '<b>'}], extra: [{t: 'x', q: 'y', s: 'k'}]}, sources: [{id: 'k', form: '10-K', url: 'javascript:alert(1)', filed: 'yesterday'}, {id: '<x>', url: 'https://www.sec.gov/x'}], rivalSymbols: ['<script>', 'OK.X'], cant: [7, 'fine'], tenYears: {years: ['x', 'y', 'z'], rows: {sales: [1, 2, 3]}}});
  check('page: a careless or hostile file is cut down to what Prism knows', [bad.sections.run.map(p => [p.t, p.tone]), bad.sections.extra, bad.sources, bad.rivalSymbols, bad.cant, bad.tenYears], [[['ok', '']], undefined, [{id: 'k', form: '10-K', who: '', filed: null, period: null, url: null}], ['OK.X'], ['fine'], null]);
  check('page: what is not a brief is refused', [page.cleanBrief(null), page.cleanBrief({v: 2, sym: 'A', sections: {}}), page.cleanBrief({v: 1, sym: 'a b', sections: {}}), page.cleanBrief({v: 1, sym: 'A'})], [null, null, null, null]);
  check('page: a research file is cleaned when loaded and again when read back from the browser', (ui.match(/cleanBrief\(/g) || []).length >= 3, true);
  // the queue ("Deeper dive"), and the reader's private part of the store on the claude.ai link
  const pq = new Function('isDay', ui.match(/const SYMOK = [^\n]*\n/)[0] + ui.match(/function cleanEntry\(c\) \{[\s\S]*?\n\}\n/)[0] + '\nreturn {cleanEntry};')(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
  check('page: a queue entry from the store is cut down to names and numbers', [pq.cleanEntry(qdoc.companies[0]), pq.cleanEntry({sym: '..', cik: '1'}), pq.cleanEntry({sym: 'OK.X'})],
    [{sym: 'WDG.X', name: 'Widget Works Inc.', cik: '1', industry: 'Tools', kind: 'maker', tenk: '2026-02-01', have: null, rivals: [{sym: 'BLT.X', name: 'Bolt Inc.', cik: '2'}]}, null, null]);
  check('page: the brief a session writes is the brief the page cleans, with what read it', page.cleanBrief(bdoc.brief).by, 'Reader bOneb');
  check('page: a brief that arrives from the store is cleaned like a research file', /cleanBrief\(x\.brief\)/.test(ui) && (ui.match(/cleanBrief\(/g) || []).length >= 4, true);
  check('page: the queue and the research are kept only in the reader\'s private part of the store', [...ui.slice(0, ui.indexOf('/* VAULT:START')).matchAll(/\.(?:doc|collection)\('([^']*)'/g)].map(m => m[1]).filter(x => x !== 'briefs' && x !== 'data/users/'), []);
  check('page: made-up companies cannot be queued, and a company needs a regulator\'s number', /if \(DATA\.meta\.example \|\| !canRead\(r\)\) return;/.test(ui), true);
  check('page: a queue entry carries no figure from the file', ui.match(/const queueEntry = [\s\S]*?\};\n/)[0].match(/\b(price|cap|pe|roic|fcf|rev|ni|ocf)\b/g) || [], []);
  check('page: the button, the queue and the way to have it read are named', ['Deeper dive', 'In the queue', 'Read again', 'Download the queue', 'read my queue'].filter(n => !html.includes(n)), []);
  check('page: links to filings open apart and tell the other site nothing', /target="_blank" rel="noopener noreferrer"/.test(ui), true);
  check('page: it says the research is an AI reading, and not advice', /Read by an AI/.test(ui) && /Research, not advice/.test(ui), true);
  check('repository: research files and the folder of filings are kept out of it', (() => { const g = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8'); return /^\.research\/$/m.test(g) && /^prism-research-\*\.json$/m.test(g) && /^prism-reading-list-\*\.json$/m.test(g); })(), true);
  check('the fetch tool carries no contact of its own', /SEC_CONTACT/.test(fs.readFileSync(path.join(__dirname, '..', 'tools', 'research', 'edgar.js'), 'utf8')) && !/@(?!\S*example\.com)[a-z0-9-]+\.(com|net|org)/i.test(fs.readFileSync(path.join(__dirname, '..', 'tools', 'research', 'edgar.js'), 'utf8')), true);
}

console.log('--- The guide keeps step with the page ---');
{ // prism/guide/index.html is a page of lessons about Prism. It must not drift from it. Every name it sets as a label
  // (class "k") must be on the page, word for word. Every "Show me" link must name a real list, a real order and a real
  // part of the page. Every named list must be in the guide under its own name. And it must keep the lines Prism always
  // carries: it lists companies to research and does not say what to buy, most moonshots disappoint, and nothing here
  // has been tested against later returns.
  const guide = fs.readFileSync(path.join(__dirname, '..', 'prism', 'guide', 'index.html'), 'utf8');
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));   // the page script, after the engine
  const plain = t => t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const onPage = n => [n, n.replace(/&/g, '&amp;'), n.replace(/'/g, "\\'")].some(v => html.includes(v));
  const all = (re, src) => { const o = []; let x; while ((x = re.exec(src))) o.push(x); return o; };
  const names = all(/<(b|span|a)\b[^>]*\bclass="k(?: s)?"[^>]*>([\s\S]*?)<\/\1>/g, guide).map(x => plain(x[2]));
  const missing = [...new Set(names)].filter(n => !onPage(n));
  missing.forEach(n => console.log('     the guide names "' + n + '", which is not on the page'));
  check('guide: it names menus, tags and headings (at least 80 of them)', names.length >= 80, true);
  check('guide: every name is on the page, word for word', missing, []);
  // what the page offers: the lists of the Show menu, the orders, and the parts a lesson may point at
  const LI = new Function(ui.match(/const LI = \{[\s\S]*?\n\};/)[0] + '\nreturn LI;')();
  const A_LINES = new Function(ui.match(/const ASK_LINES = \[[^\n]*\];/)[0] + '\nreturn ASK_LINES;')().map(x => x[2]);
  const sorts = Object.keys(new Function(ui.match(/const SORTS = \{[\s\S]*?\n\};/)[0] + '\nreturn SORTS;')());
  check('guide: the page has nine named lists', Object.keys(LI).length, 9);
  check('guide: the engine and the page agree on the named lists', Object.keys(LI).slice().sort(), E.LISTS.slice().sort());
  const lists = ['sale', 'put', 'A', 'boring', '', 'near', 'moon', 'prem'].concat(E.M_WAYS.map(k => 'm_' + k), Object.keys(LI)), parts = ['detail', 'vform', 'signs', 'run', 'owners', 'stand', 'price', 'chat', 'prem', 'put', 'trade', 'moon', 'abox', 'five', 'boring'];
  const gos = all(/<a\b[^>]*\bdata-go='([^']+)'[^>]*>([\s\S]*?)<\/a>/g, guide).map(x => [JSON.parse(x[1]), plain(x[2])]);
  const bad = gos.filter(([g]) => (g.list !== undefined && !lists.includes(g.list)) || (g.sort !== undefined && !sorts.includes(g.sort)) || (g.open !== undefined && g.open !== 'first') ||
    (g.box !== undefined && g.box !== 'self') || !g.el || !(parts.includes(g.el) || html.includes('id="' + g.el + '"')) || (parts.includes(g.el) && g.open !== 'first'));
  bad.forEach(([g, t]) => console.log('     "' + t + '" points at something the page does not have: ' + JSON.stringify(g)));
  check('guide: it has "Show me" links (at least 30)', gos.length >= 30, true);
  check('guide: every "Show me" link names a real list, order and part of the page', bad, []);
  const unlisted = Object.keys(LI).filter(k => !gos.some(([g, t]) => g.list === k && t === LI[k][0]));
  check('guide: every named list is in the guide under its own name', unlisted, []);
  const menu = ['A-list on sale', 'Put desk', 'The whole A-list', 'Boring, with margins that hold', 'Yes to all five questions', 'Near misses: one question short', 'Moonshots', 'Premium desk'];
  check('guide: the other lists of the Show menu are named', menu.filter(n => !names.includes(n) || !onPage(n)), []);
  // the six ways onto the moonshot list are named in the guide as the Show menu names them
  const MWg = new Function(ui.slice(ui.indexOf('const MW = {'), ui.indexOf('const isMoon =')) + '\nreturn MW;')();
  check('guide: the six ways onto the moonshot list are named as the page names them', E.M_WAYS.map(k => MWg[k][0]).filter(n => !names.includes(n)), []);
  check('guide: the moonshot lesson names the box, its parts and the table', ['Is it a moonshot?', 'Why it is here', 'Can it last?', 'If things go worse', 'What would a double take?', 'The sums: a double, a triple, fivefold and tenfold', 'Sales must grow', 'Doubled', 'Lost half'].filter(n => !names.includes(n) || !onPage(n)), []);
  // the list of boring businesses: its lesson names the list, the box, its two groups, its tags and what a file cannot tell
  check('guide: the lesson on boring businesses names the list, the box, its parts and its tags', ['Boring, with margins that hold', 'Can it raise its prices?', 'Is it boring?', 'Do its margins hold?', 'What a file cannot tell', 'Sells to businesses', 'Sells to the public'].filter(n => !names.includes(n) || !onPage(n)), []);
  check('guide: a link opens the list, and another the box in its first company', [gos.some(([g]) => g.list === 'boring' && g.el === 'tblTitle'), gos.some(([g]) => g.list === 'boring' && g.open === 'first' && g.el === 'boring')], [true, true]);
  { const les = guide.slice(guide.indexOf('<details class="lesson" id="boring">'), guide.indexOf('<details class="lesson" id="premium">')), w = plain(les);
    check('guide: it says what a file cannot see, what else leaves the same trace, and that one year shows little', /A file of figures cannot see how big a bill is for a customer, or what stops without a product\./.test(w) && /Other things leave the same trace: a patent, a famous name, a regulated price, a lack of rivals\./.test(w) && /one year of a margin that held shows little/.test(w), true);
    check('guide: it says the label is rough, that the price is ignored and that no mark has been tested', /the label can be rough/.test(w) && /The list judges the business and ignores the price\./.test(w) && /None has been tested against later returns\./.test(w), true);
    check('guide: and it sends the reader on to the three ways past a file', ['Ask Claude', 'Take it to a chat', 'Deeper dive'].filter(n => !les.includes('>' + n + '</b>')), []); }
  check('guide: the lesson on reading a row says which box leads on that list', /On the list of boring businesses it is <b class="k">Can it raise its prices\?<\/b>\./.test(guide), true);
  check('guide: the lesson on Ask Claude names its four parts as the page names them', A_LINES.filter(n => !names.includes(n)), []);
  const verdicts = new Function(ui.match(/const VERDICTS = \[[^\]]*\];/)[0] + '\nreturn VERDICTS;')();
  check('guide: all five verdicts are named', verdicts.filter(v => !names.includes(v)), []);
  const GQ = new Function(ui.match(/const GQ = \{[\s\S]*?\n\};/)[0] + '\nreturn GQ;')();
  check('guide: the five questions are named as the page asks them', Object.keys(GQ).length === 5 ? Object.keys(GQ).map(k => GQ[k][0]).filter(q => !names.includes(q)) : ['not five'], []);
  // The pass marks are settings: they live on the page, where a change to one updates every note. None is typed here.
  const words = plain(guide.slice(guide.indexOf('<div class="wrap"'), guide.indexOf('<script>')));
  check('guide: no pass marks or prices typed in', (words.match(/[0-9][0-9.,]*\s?%|\$\s?[0-9]/g) || []), []);
  check('guide: it says Prism does not tell you what to buy', /Prism lists companies to research\. It does not tell you what to buy/.test(words), true);
  check('guide: it says most moonshots disappoint', /Most companies like these disappoint/.test(words), true);
  check('guide: it says a doubled share is not a doubled pot, and that nothing is added up', /A doubled share is not a doubled pot/.test(words) && /Coming in three ways is not better than coming in one way/.test(words), true);
  check('guide: it says nothing has been tested against later returns, and that it is not advice', /tested against later returns/.test(words) && /not investment advice/.test(words), true);
  check('guide: it never calls a list proven', /\bproven\b/i.test(words), false);
  check('guide: the page reads the note the guide leaves', /ftolShow\('prism'\)/.test(html) && /data-tool="prism"/.test(guide) && /localStorage\.setItem\('ftol-show'/.test(guide), true); }

{ // Every line of a company's detail explains itself. The owner read "More cash than debt ... at most 3, covered 5" and
  // asked what it meant: a line that needs a guide is not finished. So each test, each sign and each measure has a name
  // that opens a note written for the company on show.
  console.log('--- A note for every line of a company ---');
  const ui = html.slice(html.indexOf('</script>', html.indexOf('<script id="engine">')));
  const X = new Function(eng + '\nreturn {A_TESTS, L_TESTS, LENS, SLIP, RUN_MEASURES};')();
  check('notes: each of the six tests, and of a bank\'s six, has its own', [...new Set(X.A_TESTS.concat(X.L_TESTS))].filter(k => !new RegExp('\\n  a_' + k + ': b =>').test(ui)), []);
  check('notes: each sign of a low price and each sign of slipping has its own', ['p_own', 'p_implied', 'p_high'].concat(X.SLIP.map(k => 's_' + k)).filter(k => !new RegExp('\\n  ' + k + ': b =>').test(ui)), []);
  const TERM = new Function('EBITDA', ui.match(/const TERM = \{[\s\S]*?\n\};/)[0] + '\nreturn TERM;')('what a business earns');
  const run = X.RUN_MEASURES.std.concat(X.RUN_MEASURES.lender).map(m => m[0] === 'debt' ? 'ndlev' : m[0]);
  const measures = [...new Set(Object.keys(X.LENS).reduce((a, L) => a.concat(X.LENS[L].keys), []).concat(['fcfy', 'netcash', 'lev', 'cov'], run))];
  check('notes: each measure behind the five questions and the record against rivals is explained', measures.filter(k => !TERM[k]), []);
  check('notes: a measure is explained in three parts, and none is left blank', Object.keys(TERM).filter(k => TERM[k].length !== 3 || TERM[k].some(x => typeof x !== 'string' || x.length < 8)), []);
  // one figure is typed in on purpose: "a P/E of 20 is an earnings yield of 5%" is arithmetic, not a pass mark
  check('notes: no pass mark is typed into what a measure is', Object.keys(TERM).filter(k => k !== 'ey' && /\d\s?%|\$\s?\d(?!00 )/.test(TERM[k][1] + TERM[k][2])), []);
  check('page: a company with more cash than debt is told it passes outright', /\['a_debt', 'More cash than debt', '', T\.debt, 'passes outright'\]/.test(ui), true);
  check('page: the tests, the signs, the measures and the rank each open a note', ['tipFor(r, x[0], x[1])', "tipFor(r, 'm_' + m, ML[m])", "tipFor(r, 'rank', 'sector rank')", "tipFor(r, 'm_' + (m.k === 'debt' ? 'ndlev' : m.k), m.name)"].filter(x => !ui.includes(x)), []);
  check('page: a sign says "sign" or "weak" in words, not with a tick that could be read either way', /\['sign', 'no sign'\]/.test(ui) && /\['fine', 'weak'\]/.test(ui), true);
  check('page: where the file has no figure the line says so, not a bare dash', /fig = x => x == null \? 'no figure in the file' : pct\(x\)/.test(ui), true);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
