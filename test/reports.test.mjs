// Report layer tests — run with: npm test  (node --test test/)
// Covers the derivation rules, zero-safe copy, fixture builds, pagination and
// HTML snapshots per fixture (written on first run, compared thereafter).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

import { tierFor, bandsFrom, noneOrCount, countPhrase, isAre, hasHave, deriveBoard, deriveBoardExtras, residualOf } from '../public/reports/derive.js';
import { reportHTML, paginateRows } from '../public/reports/engine.js';
import { matrix5x5, journeyStrip, twinPanels, riskLadder } from '../public/reports/blocks.js';
import { docFor, trainingRowsOf, macroOf, MACRO_OF_THEME, MACRO_LABELS, reviewDueOf } from '../public/reports/app-contract.js';
import { boardModelOf } from '../public/reports/derive.js';
import { REPORTS, BOARD_SECTIONS, buildReport, getReportFormat, setReportFormat } from '../public/reports/templates/index.js';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const fixDir = path.join(here, '..', 'public', 'reports', 'fixtures');
const snapDir = path.join(here, '__snapshots__');
const fixture = n => JSON.parse(fs.readFileSync(path.join(fixDir, n + '.json'), 'utf8'));
const OPTS = { period: 'Q3 2026', today: '2026-08-18' };

test('tier banding follows tenant bands with app defaults', () => {
  assert.equal(tierFor(16), 'Critical');
  assert.equal(tierFor(15), 'High');           // app default crit is 16, not 15
  assert.equal(tierFor(10), 'High');
  assert.equal(tierFor(9), 'Medium');
  assert.equal(tierFor(5), 'Medium');
  assert.equal(tierFor(4), 'Low');
  assert.equal(tierFor(0), null);
  const custom = bandsFrom({ riskConfig: { bands: { med: 4, high: 8, crit: 20 } } });
  assert.equal(tierFor(19, custom), 'High');
  assert.equal(tierFor(20, custom), 'Critical');
});

test('zero-safe copy reads correctly at 0, 1 and n', () => {
  assert.equal(noneOrCount(0, 'risk has no named owner', 'risks have no named owner'), 'No risks have no named owner');
  assert.equal(noneOrCount(1, 'risk has no named owner', 'risks have no named owner'), '1 risk has no named owner');
  assert.equal(noneOrCount(4, 'risk has no named owner', 'risks have no named owner'), '4 risks have no named owner');
  assert.equal(countPhrase(1, 'action'), '1 action');
  assert.equal(countPhrase(3, 'action'), '3 actions');
  assert.equal(isAre(1), 'is'); assert.equal(isAre(2), 'are');
  assert.equal(hasHave(1), 'has'); assert.equal(hasHave(0), 'have');
});

test('matrix counts come from residual likelihood × severity only', () => {
  const D = deriveBoard({ riskProfile: [
    { likelihood: '3', severity: '4', targetL: '5', targetS: '5' },
    { likelihood: '3', severity: '4' },
    { likelihood: '1', severity: '1' },
  ] });
  assert.equal(D.matrix['3|4'], 2);
  assert.equal(D.matrix['1|1'], 1);
  assert.equal(D.matrix['5|5'], undefined);    // the projection never lands in the matrix
});

test('residualOf rejects malformed scores', () => {
  assert.equal(residualOf({ likelihood: '9', severity: '2' }), null);
  assert.equal(residualOf({ likelihood: '', severity: '2' }), null);
  assert.deepEqual(residualOf({ likelihood: '2', severity: '5' }), { l: 2, s: 5, score: 10 });
});

test('paginateRows: first page short, continuations larger, empty safe', () => {
  assert.deepEqual(paginateRows([], 16, 20), [[]]);
  const rows = Array.from({ length: 45 }, (_, i) => i);
  const slices = paginateRows(rows, 16, 20);
  assert.equal(slices.length, 3);
  assert.equal(slices[0].length, 16);
  assert.equal(slices[1].length, 20);
  assert.equal(slices[2].length, 9);
});

// Default structure: position + 3 HSG65 review pages (monitoring, people,
// progress) + register + interpretation + maturity/sign-off = 7 pages.
test('empty profile renders a valid report that says so', () => {
  const r = buildReport(fixture('empty'), 'board-report', OPTS);
  // A deliberate tripwire: adding a board section changes this. If that was
  // intended, update the number - it is here so page growth is never silent.
  // 14 since the Actions page split in two (outstanding / high-risk); 16 since
  // the director's risk picture pages joined straight after the executive
  // summary; 17 since the one-risk-per-line ladder took its own page and the
  // five-lists (Putting us at risk today) took theirs.
  assert.equal(r.pages.length, 17);
  const html = reportHTML(r);
  assert.match(html, /not yet complete enough/i);
  assert.doesNotMatch(html, /No have no/);
  assert.doesNotMatch(html, /NaN|undefined/);
});

test('typical profile paginates, and the last footer agrees with the total', () => {
  const r = buildReport(fixture('typical'), 'board-report', OPTS);
  assert.equal(r.pages.length, 17);   // tripwire - see the note above
  const html = reportHTML(r);
  assert.match(html, /can still kill someone/i);
  // The invariant that actually matters, derived so it cannot go stale: the
  // final footer must name the true page count.
  const n = r.pages.length;
  assert.match(html, new RegExp('Page ' + n + ' of ' + n));
  assert.doesNotMatch(html, new RegExp('Page ' + (n + 1) + ' of'));
  assert.doesNotMatch(html, /No have no/);
});

// The director's risk picture pages mirror the cockpit's Board zone: the
// split strip, the journey with its blue target line, the ladder and the two
// five-lists - and each responds to its own customiser toggle.
test('the risk picture pages carry the cockpit sections and obey their toggles', () => {
  const st = fixture('typical');
  const r = buildReport(st, 'board-report', OPTS);
  const html = reportHTML(r);
  assert.match(html, /How many risks the business carries/);
  assert.match(html, /significant risks/);
  assert.match(html, /TARGET · planned controls|No projected scores set yet|Rate the risks/);
  assert.match(html, /Highest-rated risks/);
  assert.match(html, /This month’s five priorities/);
  assert.match(html, /Continuous improvement is the operating cycle|Rate the risks/);
  const off = JSON.parse(JSON.stringify(st));
  off.reportPrefs = { 'board-report': { hidden: { riskPicture: true, riskJourney: true, riskLadder: true, fiveInHand: true } } };
  const r2 = buildReport(off, 'board-report', OPTS);
  const html2 = reportHTML(r2);
  assert.equal(r2.pages.length, r.pages.length - 3);
  assert.doesNotMatch(html2, /How many risks the business carries/);
  assert.doesNotMatch(html2, /This month’s five priorities/);
});

test('attention list lives on its own page, never the front page', () => {
  const state = fixture('typical');
  const html = reportHTML(buildReport(state, 'board-report', OPTS));
  assert.match(html, /the named list has its own page/);       // front-page verdict: counts only
  assert.match(html, /risks need attention first\./);           // the attention page headline
  assert.match(html, /The named list follows this page/);       // decision: no names inline
  // Spill coverage: under the score-vs-target controls truth the stock
  // oversized fixture only breaches 11 rows (one page), so the spill is
  // forced with extra Critical risks sitting above their residual targets.
  const big0 = fixture('oversized');
  for (let i = 0; i < 8; i++) big0.riskProfile.push({ id: 'ox' + i, activity: 'Overflow risk ' + i,
    likelihood: '5', severity: '5', targetL: '1', targetS: '2', controls: 'Baseline controls', actions: [] });
  const big = reportHTML(buildReport(big0, 'board-report', OPTS));
  assert.match(big, /Needs attention first - part 1 of 2/);
  assert.match(big, /Needs attention first - part 2 of 2/);
});

test('five-list rows celebrate only at the residual target', () => {
  const html = twinPanels({
    left: { title: 'Highest-rated risks', empty: '-', rows: [
      { name: 'Work at height', band: 'MEDIUM', bandColour: '#F59E0B', word: 'controlled as reasonably practicable', atTarget: true, both: false },
      { name: 'Driving for work', band: 'HIGH', bandColour: '#EA580C', word: 'needs attention', atTarget: false, both: false } ] },
    right: { title: 'This month’s five priorities', empty: '-', rows: [] } });
  assert.match(html, /style="color:#16A34A">Work at height/);
  assert.match(html, /color:#16A34A;font-weight:700">controlled as reasonably practicable/);
  assert.doesNotMatch(html, /color:#16A34A">Driving for work/);
});

test('journey strip celebrates only at the planned target line', () => {
  const at = journeyStrip({ fillPct: 71, tgtPct: 71, colour: '#16A34A', atLine: true, counts: [] });
  assert.match(at, /Controlled as reasonably practicable/);
  const short = journeyStrip({ fillPct: 57, tgtPct: 71, colour: '#EA580C', atLine: false, counts: [] });
  assert.doesNotMatch(short, /Controlled as reasonably practicable/);
});

test('matrix squares are coloured by their band, on the tenant bands', () => {
  const html = matrix5x5({ counts: { '5|5': 2, '1|1': 1 }, bands: { med: 5, high: 10, crit: 16 } });
  assert.match(html, /border-color:#DC2626;background:#DC2626/);  // 5x5 occupied = Critical red fill
  assert.match(html, /border-color:#16A34A;background:#16A34A/);  // 1x1 occupied = Low green fill
  assert.match(html, /style="border-color:#F59E0B"/);             // an empty Medium square keeps its border
  // Tenant bands are honoured: crit at 4 turns a 2x2 square red.
  const custom = matrix5x5({ counts: { '2|2': 1 }, bands: { med: 2, high: 3, crit: 4 } });
  assert.match(custom, /border-color:#DC2626;background:#DC2626/);
});

// ── Document control: every report pulls its details from the register ──
test('docFor resolves the register row with org-default fallbacks', () => {
  const state = { docControl: {
    defaults: { author: 'Simon Archer', approverName: 'J Board', approverRole: 'Managing Director', reviewMonths: 6, refPrefix: '' },
    docs: { boardReport: { version: '2.1' }, riskProfile: { ref: 'CUSTOM-1', author: 'A N Other', omit: false } },
  }, branding: { name: 'Example Garage' } };
  const b = docFor(state, 'boardReport', { today: '2026-08-18' });
  assert.equal(b.author, 'Simon Archer');                 // org default fills the blank
  assert.equal(b.approverName, 'J Board');
  assert.equal(b.version, '2.1');
  assert.equal(b.ref, 'AHS-EXAM-BR');                     // auto ref: prefix + client code + doc code, no version
  assert.equal(b.issued, '2026-08-18');                   // defaults to generation day
  assert.equal(b.nextReview, '2027-02-18');               // issued + reviewMonths
  const r = docFor(state, 'riskProfile', { today: '2026-08-18', clientName: 'Tenant Co' });
  assert.equal(r.ref, 'CUSTOM-1');                        // explicit ref wins
  assert.equal(r.author, 'A N Other');                    // row beats default
  const o = docFor({ docControl: { docs: { boardReport: { omit: true } } } }, 'boardReport', { today: '2026-08-18' });
  assert.equal(o.omit, true);
});

test('board and risk-assessment print the document-control details', () => {
  const state = fixture('typical');
  state.docControl = { defaults: { author: 'Simon Archer', approverName: 'J Board', approverRole: 'Managing Director', reviewMonths: 12, refPrefix: '' },
    docs: { boardReport: { version: '3.0' } } };
  const html = reportHTML(buildReport(state, 'board-report', OPTS));
  assert.match(html, /Simon Archer/);                      // prepared-by on the sign-off grid
  assert.match(html, /J Board/);                           // approver
  assert.match(html, /Managing Director/);
  assert.match(html, /-BR[^-]/);                           // controlled reference in the masthead
  assert.doesNotMatch(html, /-BR-v3\.0/);                  // the version is its own field, not baked into the ref
  assert.match(html, /Version 3\.0/);
  assert.match(html, /next review/i);
  const ra = reportHTML(buildReport(state, 'risk-assessment', OPTS));
  assert.match(ra, /prepared by Simon Archer/);
  assert.match(ra, /approved by J Board, Managing Director/);
  assert.match(ra, /-RP[^-]/);
});

test('training rows come from the v2 people store, legacy migrates identically', () => {
  const v2 = { trainingData: { people: [
    { firstName: 'Jo', lastName: 'Hart', status: 'active', cells: { 'First aid': { type: 'date', v: '2027-01-01' }, 'IPAF': { type: 'text', v: 'Trainer' }, 'Empty': { type: 'empty', v: '' } } },
    { firstName: 'Old', lastName: 'Leaver', status: 'left', cells: { 'First aid': { type: 'date', v: '2020-01-01' } } },
  ] } };
  const rows = trainingRowsOf(v2);
  assert.equal(rows.length, 2);                                   // empty cell skipped, leaver skipped
  assert.deepEqual(rows.find(r => r.course === 'First aid'), { employee: 'Jo Hart', course: 'First aid', completed: '', expiry: '2027-01-01' });
  assert.equal(rows.find(r => r.course === 'IPAF').expiry, '');   // text entries carry no expiry
  const legacy = trainingRowsOf({ training: [ { employee: 'A. Jones', course: 'Manual handling', expiry: '2021-05-01' } ] });
  assert.deepEqual(legacy, [{ employee: 'A. Jones', course: 'Manual handling', completed: '', expiry: '2021-05-01' }]);
});

test('no long dashes anywhere in the rendered report', () => {
  for (const fx of ['empty', 'typical', 'oversized']) {
    const html = reportHTML(buildReport(fixture(fx), 'board-report', OPTS));
    assert.doesNotMatch(html, /—|–/, fx + ' contains an em/en dash');
  }
});

// A value that reaches the page unrendered - "[object Object]", "undefined",
// "NaN" - is invisible to tests that assert on the data structure, because the
// structure is right and the RENDER is wrong. dataTable understood plain
// strings and {html} but not the {text, color, bold} cells the sections pass
// for a value carrying a verdict, and printed the literal words "[object
// Object]" in finished client PDFs. Rendered output is the only place to catch
// it, so every report, format and fixture is swept here.
test('no unrendered values reach any report', () => {
  for (const reportId of Object.keys(REPORTS)) {
    for (const f of (REPORTS[reportId].formats || [{ id: undefined }])) {
      for (const fx of ['empty', 'typical', 'oversized', 'worked']) {
        const html = reportHTML(buildReport(fixture(fx), reportId, { ...OPTS, format: f.id }));
        const seen = html.replace(/<[^>]*>/g, ' ');   // what a reader actually sees
        const where = reportId + '/' + (f.id || 'default') + '/' + fx;
        assert.doesNotMatch(seen, /\[object Object\]/, where + ' prints [object Object]');
        assert.doesNotMatch(seen, /(^|[>\s(\[,:])undefined([<\s).\],]|$)/, where + ' prints undefined');
        assert.doesNotMatch(seen, /(^|[>\s(\[,:])NaN([<\s).\],%]|$)/, where + ' prints NaN');
        assert.doesNotMatch(seen, /(^|[>\s(\[,:])null([<\s).\],]|$)/, where + ' prints null');
      }
    }
  }
});

test('review sections print by default, with no framework name-drop', () => {
  const html = reportHTML(buildReport(fixture('typical'), 'board-report', OPTS));
  assert.match(html, /Leadership review/);
  assert.match(html, /Inspection performance/);   // was one "Active monitoring" section
  assert.match(html, /Audit performance/);        // until the split gave each its own
  assert.match(html, /Issues raised by workers/);
  assert.match(html, /Checks required by law/);
  assert.match(html, /Successes this period|Closed off|actions delivered/);
  assert.doesNotMatch(html, /HSG65/);   // guidance shapes the report; the name never prints
});

test('hidden sections drop their pages; locked sections always print', () => {
  const state = fixture('typical');
  // Hide EVERY unlocked section, derived from the registry rather than listed
  // by hand - a new section then joins this test automatically instead of
  // quietly slipping past it.
  const hidden = {};
  BOARD_SECTIONS.filter(s => !s.locked).forEach(s => { hidden[s.id] = true; });
  BOARD_SECTIONS.filter(s => s.locked).forEach(s => { hidden[s.id] = true; });   // locked - must be ignored
  state.reportPrefs = { 'board-report': { hidden } };
  const r = buildReport(state, 'board-report', OPTS);
  assert.equal(r.pages.length, 3);   // position + attention (locked with position) + status/sign-off survive
  const html = reportHTML(r);
  assert.doesNotMatch(html, /Leadership review ·/);
  assert.match(html, /Decisions required/i);
  assert.match(html, /Sign-off/i);
});

// ── Wins must mirror the app's execution-plan aggregator: all three action
//    sources, removed/deleted never counted, accepted labelled, legacy
//    single-action management items still read. ──
test('wins picks up every action source and honours removals', () => {

  const state = {
    riskProfile: [
      { id: 'r1', activity: 'Guarding', category: 'Physical', likelihood: '2', severity: '4', controls: 'guards', actions: [
        { id: 'a1', desc: 'Fit interlock', owner: 'AB', due: '2026-08-01', status: 'Complete', completedDate: '2026-08-10' },
        { id: 'a2', desc: 'Removed for demo', owner: 'AB', due: '2026-08-01', status: 'Complete', completedDate: '2026-08-10', hideFromPlan: true },
        { id: 'a3', desc: 'Deleted one', owner: 'AB', due: '2026-08-01', status: 'Complete', completedDate: '2026-08-10', deleted: true },
      ] },
    ],
    requirements: [
      { id: 's1', heading: 'Training', items: [
        { id: 'i1', actions: [{ id: 'm1', desc: 'Induction pack written', owner: 'SA', status: 'Complete', completedDate: '2026-08-12' }] },
        { id: 'i2', action: 'Legacy single action', actionOwner: 'SA', actionStatus: 'Complete', completedDate: '2026-08-11' },   // pre-actions[] shape
      ] },
    ],
    actionPlan: [
      { id: 'p1', desc: 'Poster displayed', owner: 'Office', status: 'Complete', completedDate: '2026-08-09' },
      { id: 'p2', desc: 'Old accepted item', owner: 'SA', due: '2026-01-01', status: 'Accepted', acceptDate: '2026-08-08' },
      { id: 'p3', desc: 'Deleted plan item', status: 'Complete', completedDate: '2026-08-09', deleted: true },
    ],
  };
  const X = deriveBoardExtras(state, { today: '2026-08-18' });
  const descs = X.wins.map(w => w.desc);
  assert.deepEqual(descs.sort(), ['Fit interlock', 'Induction pack written', 'Legacy single action', 'Old accepted item', 'Poster displayed'].sort());
  assert.equal(X.wins.filter(w => w.accepted).length, 1);
  assert.ok(X.wins.every(w => w.source), 'every win carries its source');
  assert.ok(!descs.includes('Removed for demo') && !descs.includes('Deleted one') && !descs.includes('Deleted plan item'));
});

test('oversized profile spills the register and renumbers footers', () => {
  const r = buildReport(fixture('oversized'), 'board-report', OPTS);
  assert.ok(r.pages.length > 7, 'register must spill beyond the default seven pages');
  const html = reportHTML(r);
  assert.match(html, new RegExp('Page ' + r.pages.length + ' of ' + r.pages.length));
  assert.match(html, /part 1 of \d/i);
});

test('format switch changes the skin, not the content', () => {
  const state = fixture('typical');
  const a = buildReport(state, 'board-report', { ...OPTS, format: 'signal' });
  const b = buildReport(state, 'board-report', { ...OPTS, format: 'brief' });
  const skin = h => h.match(/r-fmt-\w+/)[0];
  assert.equal(skin(reportHTML(a)), 'r-fmt-signal');
  assert.equal(skin(reportHTML(b)), 'r-fmt-brief');
  const strip = (r) => JSON.stringify(r.pages.map(p => p.blocks.map(x => x.type)));
  assert.equal(strip(a), strip(b));            // same blocks, same order
});

test('reportPrefs round-trip via state blob', () => {
  const state = fixture('typical');
  assert.equal(getReportFormat(state, 'board-report'), 'signal');
  setReportFormat(state, 'board-report', 'brief');
  assert.equal(getReportFormat(state, 'board-report'), 'brief');
  assert.equal(state.reportPrefs['board-report'].format, 'brief');
  setReportFormat(state, 'board-report', 'nonsense');
  assert.equal(getReportFormat(state, 'board-report'), 'signal'); // unknown → default
});

test('second report type renders through the same engine', () => {
  const r = buildReport(fixture('typical'), 'risk-assessment', OPTS);
  assert.ok(r.pages.length >= 2);
  const html = reportHTML(r);
  assert.match(html, /Risk Assessment/i);
  assert.match(html, /r-table/);
});

test('registry exposes the picker contract', () => {
  for (const id of Object.keys(REPORTS)) {
    const r = REPORTS[id];
    assert.equal(r.id, id);
    assert.ok(r.title && Array.isArray(r.formats) && r.formats.length >= 1);
    assert.ok(r.formats.some(f => f.default));
    assert.equal(typeof r.build, 'function');
  }
});

// ── Hold model (risk control status) — the replacement for the 0-5 maturity
//    number: facts per risk, counts for the company, HSG65 rule for breaches.
test('H&S control maturity grades every level and catches both breach kinds', () => {
  const state = { riskProfile: [
    // held: plan delivered (all Complete) + signed off
    { id: 'h1', activity: 'Held risk', category: 'Physical', likelihood: '4', severity: '5', controls: 'guards', reviewed: true, actions: [{ desc: 'Fit guards', owner: 'AB', due: '2026-01-01', status: 'Complete' }] },
    // held: a critical risk the client has accepted (Simon, 3 December 2026, option 1)
    { id: 'h2', activity: 'Accepted critical', category: 'Physical', likelihood: '4', severity: '5', controls: 'rescue plan', actions: [{ desc: 'Run as is', owner: 'SA', due: '2026-01-01', status: 'Accepted' }] },
    // held: a high risk above its target, its control in place and the rest accepted - the target does not stop it
    { id: 'h6', activity: 'Accepted high above target', category: 'Physical', likelihood: '3', severity: '4', targetL: '2', targetS: '3', controls: 'barriers', actions: [
      { desc: 'Barriers', owner: 'AB', status: 'Complete', hideFromPlan: true }, { desc: 'Second barrier', owner: 'AB', due: '2026-01-01', status: 'Accepted', acceptedBy: 'J Board', acceptReason: 'Cost out of all proportion' }] },
    // not held + breach: an acceptance with work still open beside it is not an accepted risk
    { id: 'h7', activity: 'Accepted in part', category: 'Physical', likelihood: '3', severity: '4', targetL: '2', targetS: '3', controls: 'barriers', actions: [
      { desc: 'Accepted part', owner: 'AB', due: '2026-01-01', status: 'Accepted' }, { desc: 'Open part', owner: 'AB', due: '2099-01-01', status: 'In progress' }] },
    // working: open action, owned, dated, on time
    { id: 'h3', activity: 'Being worked', category: 'Ergonomic', likelihood: '2', severity: '2', controls: 'training', actions: [{ desc: 'Refresher', owner: 'AB', due: '2099-01-01' }] },
    // slipping + breach: high band with an overdue action
    { id: 'h4', activity: 'Slipping high', category: 'Electrical', likelihood: '4', severity: '4', controls: 'permits', actions: [{ desc: 'Isolate', owner: 'CD', due: '2020-01-01' }] },
    // not held: no controls recorded
    { id: 'h5', activity: 'Not held', category: 'Fire', likelihood: '2', severity: '2', controls: '', actions: [] },
  ] };
  const D = deriveBoard(state, { today: '2026-08-18' });
  assert.equal(D.holdS.total, 7);
  // A recorded client acceptance clears a High or Critical risk from "needs
  // attention" (Simon's decision 7, option 1, 3 December 2026): nothing open on
  // it and at least one acceptance reads 4 Assured, whatever the target says.
  assert.equal(D.holdS.held, 3);        // 4 Assured: h1 signed off, h2 and h6 accepted by the client
  assert.equal(D.holdS.working, 1);     // h3
  assert.equal(D.holdS.slipping, 1);    // h4 overdue
  assert.equal(D.holdS.notheld, 2);     // h5 no controls, h7 above target with work open
  const row = id => D.holdS.rows.find(x => x.id === id);
  assert.equal(row('h2').hold.accepted, true);
  assert.equal(row('h6').hold.accepted, true);
  assert.ok(!row('h7').hold.accepted);
  const kinds = D.holdS.breaches.map(b => b.breach).join(' | ');
  assert.doesNotMatch(kinds, /acceptance/);        // an acceptance is never a breach now
  assert.match(kinds, /is vulnerable/i);           // h4: high band at 2 Vulnerable
  assert.match(kinds, /is uncontrolled/i);         // h7: high band above its target, work open
  assert.equal(D.holdS.breaches.length, 2);         // h5 is Low — no Medium/High rule engaged
  assert.match(D.holdS.verdict, /3 of 7 risks identified/);
  // Plan delivery: closed = every action complete or accepted with some delivered; all-accepted is a caveat.
  assert.equal(D.planDone, 2);                      // h1, and h6 (control in place, the rest accepted)
  assert.equal(D.planAccepted, 1);                  // h2 (all actions Accepted)
});

test('board report speaks the H&S control maturity scale, never the retired labels', () => {
  const state = fixture('typical');
  state.profiler = state.profiler || {};
  state.profiler.judgement = { leadership: { level: 'strong', note: 'Board reviews quarterly' } };
  const html = reportHTML(buildReport(state, 'board-report', OPTS));
  assert.match(html, /Risks identified/);                    // the app's chip label since the assured rename
  assert.doesNotMatch(html, /Risks assured/);                // the metric label never says assured now
  assert.match(html, /Risks fully actioned/);                // plan-delivery tile (positive)
  assert.doesNotMatch(html, /Risks sitting High or Critical/); // removed — added nothing
  assert.match(html, /What it means/);                       // state definitions table
  assert.match(html, /Consultant judgement/);
  assert.match(html, /Board reviews quarterly/);             // the judgement note prints
  assert.doesNotMatch(html, /properly held|Being worked|Not held/);   // the retired labels
  assert.doesNotMatch(html, /HSG65 scale/);
  assert.doesNotMatch(html, /shortfall/i);
  assert.match(html, /H&amp;S control maturity/);                      // the scale is named
  assert.match(html, /4 · Assured/);
  assert.doesNotMatch(html, /rule breach|breaches of the rule/i); // renamed: needs attention first
});

test('snapshots per fixture are stable', () => {
  fs.mkdirSync(snapDir, { recursive: true });
  for (const fx of ['empty', 'typical', 'oversized']) {
    const html = reportHTML(buildReport(fixture(fx), 'board-report', OPTS));
    const file = path.join(snapDir, 'board-' + fx + '.html');
    if (!fs.existsSync(file)) { fs.writeFileSync(file, html); continue; }
    assert.equal(html, fs.readFileSync(file, 'utf8'), 'snapshot drift: ' + file + ' (delete it to accept the change)');
  }
});

test('macro map mirrors the app library (macroKey and label per theme)', () => {
  const html = fs.readFileSync(path.join(here, '..', 'public', 'index.html'), 'utf8');
  const i = html.indexOf('HAZARD_LIBRARY'); const j = html.indexOf('[', i);
  let d = 0, k = j, inS = false, e = false, q = '';
  for (; k < html.length; k++) { const c = html[k]; if (inS) { if (e) e = false; else if (c === '\\') e = true; else if (c === q) inS = false; continue; } if (c === "'" || c === '"') { inS = true; q = c; } else if (c === '[' || c === '{') d++; else if (c === ']' || c === '}') { d--; if (!d) { k++; break; } } }
  const lib = JSON.parse(html.slice(j, k));
  assert.equal(lib.length, Object.keys(MACRO_OF_THEME).length, 'every theme is mapped');
  lib.forEach(t => {
    assert.equal(MACRO_OF_THEME[t.key], t.macroKey, 'macroKey for ' + t.key);
    assert.equal(MACRO_LABELS[t.macroKey], t.macro, 'label for ' + t.key);
  });
});

test('macroOf: theme category, direct placement, tenant rename, none', () => {
  assert.equal(macroOf({ libKey: 'fire' }, {}), 'Fire & explosion');
  assert.equal(macroOf({ libKey: 'roadrisk' }, {}), 'Transport & driving');
  assert.equal(macroOf({ libKey: 'fire', macroKey: 'height' }, {}), 'Work at height');
  assert.equal(macroOf({ macroKey: 'legal' }, {}), 'Legal duties', 'the legal-duties macro has no theme but is a real category');
  assert.equal(macroOf({ macroKey: 'hsg65' }, {}), 'Consultant judgement (HSG65)', 'so is the judgement macro');
  assert.equal(macroOf({ macroKey: 'legal:s1' }, { requirements: [{ id: 's1', heading: 'Emergency procedures' }] }), 'Emergency procedures', 'a legal-duties risk groups under its duty area');
  assert.equal(macroOf({ macroKey: 'legal:s1' }, { requirements: [{ id: 's1', heading: 'Legal essentials - what you must have in place' }] }), 'Legal essentials', 'the essentials heading is trimmed');
  assert.equal(macroOf({ macroKey: 'legal:gone' }, {}), 'Legal duties', 'a vanished section still reads as Legal duties');
  assert.equal(macroOf({ libKey: 'fire' }, { macroNames: { fire: 'Burning' } }), 'Burning');
  assert.equal(macroOf({}, {}), '');
});

test('ladder and twin panels carry the macro tag', () => {
  const lad = riskLadder({ rungs: [{ band: 'High', colour: '#EA580C', sub: '', range: '', chips: [{ name: 'X', dot: '#DC2626', macro: 'Fire & explosion' }] }], unrated: [] });
  assert.ok(lad.includes('r-mac">Fire &amp; explosion'), 'ladder chip carries the tag');
  const twin = twinPanels({ left: { title: 'L', rows: [{ name: 'X', band: 'HIGH', bandColour: '#EA580C', word: 'needs attention', atTarget: false, macro: 'Work at height' }] }, right: { title: 'R', rows: [] } });
  assert.ok(twin.includes('r-mac">Work at height'), 'twin row carries the tag');
});

test('review due: the risk-level review date has passed on a controlled risk', () => {
  const risk = { id: 'r1', activity: 'Fire breaking out', likelihood: '2', severity: '3', targetL: '2', targetS: '3', reviewDue: '2026-06-01', actions: [{ id: 'p1', desc: 'Policy written', status: 'Complete' }] };
  assert.equal(reviewDueOf(risk, { today: '2026-08-18' }), true, 'past the date: due');
  assert.equal(reviewDueOf(risk, { today: '2026-05-01' }), false, 'before the date: not due');
  assert.equal(reviewDueOf(risk, { today: '2026-06-01' }), false, 'the day itself is not yet due');
  assert.equal(reviewDueOf({ reviewDue: '' }, { today: '2026-08-18' }), false, 'no date, never due');
  const B = boardModelOf({ riskProfile: [risk] }, { today: '2026-08-18' });
  assert.equal(B.rows[0].atTarget, true); assert.equal(B.rows[0].reviewDue, true, 'the board row carries the flag');
  const above = boardModelOf({ riskProfile: [Object.assign({}, risk, { likelihood: '4' })] }, { today: '2026-08-18' });
  assert.equal(above.rows[0].reviewDue, false, 'review due only decorates a controlled risk');
});

test('ladder and twin panels render review due in amber wording', () => {
  const lad = riskLadder({ rungs: [{ band: 'Low', colour: '#16A34A', sub: '', range: '', chips: [{ name: 'Fire', dot: '#D97706', reviewDue: true }] }], unrated: [] });
  assert.ok(lad.includes('color:#B45309') && lad.includes('controlled - review due'), 'ladder chip amber, key names the state');
  const twin = twinPanels({ left: { title: 'L', rows: [{ name: 'Fire', band: 'LOW', bandColour: '#16A34A', word: 'controlled - review due', atTarget: true, reviewDue: true }] }, right: { title: 'R', rows: [] } });
  assert.ok(twin.includes('color:#B45309') && twin.includes('controlled - review due'), 'twin row amber');
});

// Simon, 3 December 2026: a risk the client has accepted carries the
// acceptance wherever the risk is printed, and the consultant's private notes
// on a risk are never printed anywhere.
test('accepted risk: the acceptance prints with the risk in every report; notes never print', () => {
  const WHY = 'Doors replaced in the spring refit';
  const state = { company: { legalName: 'Acceptance Ltd' }, riskProfile: [
    { id: 'k1', activity: 'Fire at the office', category: 'Fire', likelihood: '3', severity: '4', targetL: '2', targetS: '3', controls: 'alarm', controlLevel: 'prevent',
      remNotes: [{ id: 'n1', text: 'PRIVATE NOTE ON K1', who: 'SA', createdAt: '2026-12-01' }],
      actions: [ { id: 'c1', desc: 'Alarm serviced', owner: 'AB', status: 'Complete', hideFromPlan: true },
                 { id: 'a1', desc: 'Replace the old fire doors', owner: 'AB', due: '2026-01-01', status: 'Accepted', acceptedBy: 'Ann Reed', acceptDate: '2026-11-20', acceptReason: WHY, top5: '2026-12' } ] },
    { id: 'k2', activity: 'Road collision driving for work', category: 'Physical', likelihood: '3', severity: '4', targetL: '2', targetS: '2',
      remNotes: [{ id: 'n2', text: 'PRIVATE NOTE ON K2', who: 'SA', createdAt: '2026-12-01' }],
      actions: [ { id: 'a2', desc: 'Check licences', owner: 'AB', due: '2099-01-01', status: 'In progress' } ] } ] };
  const line = 'Accepted by Ann Reed on 20 Nov 2026: ' + WHY;
  for (const id of Object.keys(REPORTS)) for (const f of (REPORTS[id].formats || [{ id: undefined }])) {
    const html = reportHTML(buildReport(state, id, { period: 'Q4 2026', today: '2026-12-03', format: f.id }));
    assert.ok(!html.includes('PRIVATE NOTE'), id + '/' + (f.id || 'default') + ': a private note was printed');
    assert.ok(html.includes(line), id + '/' + (f.id || 'default') + ': the acceptance is missing');
    assert.ok(!/#DC2626|#B91C1C|rgb\(220,\s*38,\s*38\)/i.test((html.match(/<span class="r-acc">[\s\S]*?<\/span><\/span>/g) || []).join('')), id + ': red in an acceptance box');
  }
  const board = reportHTML(buildReport(state, 'board-report', { period: 'Q4 2026', today: '2026-12-03' }));
  assert.ok(board.includes('accepted by client'), 'the five lists say accepted by client for the accepted Top 5 risk');
});
