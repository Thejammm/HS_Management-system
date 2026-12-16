// ══════════════════════════════════════════════════════════════
//  The Completed Actions report and the action sheets' new look (Simon's build
//  spec of 9 December 2026), in the order he works: the review screen's history,
//  a period, the download; a period with nothing in it; a private note that
//  must never print; a Top 5 sheet made and read back; then a reload.
//  The report: each risk (then each legal duty, then anything not linked) with
//  something done or accepted in the period, highest rated first, as risk >
//  what is needed > its actions, each marked Done, Accepted or Still to do.
//  No red in either report.
//  Run: npm run test:ui
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Completed Actions report and the sheets\' new look');
const { browser, page, errors } = await openApp();

const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const NOTE = 'Private note: chase the landlord about the roof hatch';
const done = (id, desc, n, by, x) => Object.assign({ id, desc, status: 'Complete', completedDate: day(n), completedBy: by, owner: by }, x || {});
const open = (id, desc, due, owner, x) => Object.assign({ id, desc, status: 'Not started', due, owner }, x || {});
const LONE = 'ABCDEFGHIJKLMNOP'.split('');
const risks = () => [
  { id: 'r1', ref: 'A-001', activity: 'Surveys on or in pre-2000 buildings', category: 'Health', likelihood: '3', severity: '4', targetL: '1', targetS: '4', personsAtRisk: ['Employees'],
    remNotes: [{ id: 'n1', text: NOTE, who: 'Ann Reed', createdAt: new Date().toISOString(), doneAt: '' }], actions: [
      { id: 'c1', desc: 'Asbestos information in hand before the survey starts', hideFromPlan: true, status: 'Complete', completedDate: day(-7) },
      done('a1', 'Ask for the asbestos register when each survey is booked', -7, 'Office manager', { forCtl: 'c1', meetingComment: 'Added to the booking form' }),
      done('a2', 'Refresh asbestos awareness training for all surveyors', -11, 'Director', { forCtl: 'c1' }),
      { id: 'c2', desc: 'A set way of working when no asbestos information is given', hideFromPlan: true, status: 'Not started' },
      done('a3', 'Write the no information, no intrusive work rule', -19, 'Director', { forCtl: 'c2' }),
      { id: 'a4', desc: 'Visual surveys go ahead without a register', forCtl: 'c2', status: 'Accepted', acceptDate: day(-7), acceptedBy: 'Dave Marlow', acceptReason: 'visual surveys only', owner: 'Director' },
      open('a5', 'Issue the procedure to all surveyors', day(37), 'Office manager', { forCtl: 'c2' }),
      open('a6', 'Label each survey kit about asking for the register', day(-5), 'Lead surveyor', { status: 'In progress' })] },
  { id: 'r2', ref: 'A-002', activity: 'A fall from height during roof inspections', category: 'Physical', likelihood: '5', severity: '5', targetL: '2', targetS: '4', actions: [
      { id: 'c3', desc: 'Edge protection or a harness on every roof', hideFromPlan: true, status: 'Not started' },
      done('a7', 'Buy two harness kits and lanyards', -3, 'Director', { forCtl: 'c3' }),
      open('a8', 'Harness training for both roof surveyors', day(10), 'Director', { forCtl: 'c3' })] },
  { id: 'r3', reqKey: 'line|it1', reqSec: 'sec1', suggestedBy: 'legal', activity: 'Health & Safety Policy', titleAuto: true, category: 'Legal / Regulatory', macroKey: 'legal:sec1', actions: [
      done('a9', 'Write the health and safety policy', -25, 'AHS', { reqItem: 'it1', reqKey: 'line|it1' }),
      open('a11', 'Issue the policy to all staff and keep a signed record', day(22), 'Office manager', { reqItem: 'it1', reqKey: 'line|it1' })] },
  { id: 'r4', ref: 'A-004', activity: 'Manual handling in the stores', category: 'Ergonomic', likelihood: '2', severity: '4', actions: [
      open('a12', 'Shelving rearranged so heavy items sit at waist height', day(30), 'Stores lead')] },
  { id: 'r5', ref: 'A-005', activity: 'Driving for work', category: 'Physical', likelihood: '3', severity: '3', targetL: '2', targetS: '3', actions: [
      done('a13', 'Check the driving licences of all staff who drive', -400, 'Office manager')] },
  { id: 'r6', ref: 'A-006', activity: 'Lone working on empty properties', category: 'Physical', likelihood: '4', severity: '4', targetL: '2', targetS: '4', actions: [
      { id: 'c6', desc: 'A check-in system for anyone working alone', hideFromPlan: true, status: 'Not started' },
      ...LONE.map((L, i) => done('l' + L, 'Lone working task ' + L + ': a longer description of the work so the row runs over two lines', -(i + 1), i % 2 ? 'Director' : 'Office manager', { forCtl: 'c6' }))] },
];
const STATE = () => ({
  riskProfile: risks(),
  requirements: [{ id: 'sec1', legal: true, heading: 'Legal essentials', items: [{ id: 'it1', legalKey: 'policy', requirement: 'Health & Safety Policy', citation: 'HSWA 1974 s.2(3)', present: 'No', actions: [] }] }],
  actionPlan: [{ id: 'f1', desc: 'Fire door signage replaced', status: 'Complete', completedDate: day(-2), completedBy: 'Caretaker', source: 'Assurance', sourceLabel: 'Fire door check' }],
  company: { tradingName: 'Fairbank Fabrications Ltd', slt: [{ name: 'Dave Marlow', role: 'Operations Director' }] },
});
await seed(page, STATE(), 'review');
const settle = () => page.evaluate(() => { ['risk', 'requirements', 'execplan', 'review'].forEach(t => switchTab(t)); });
await settle();

// The report as drawn. jsPDF cannot read its text back, so the document _mkPdf
// makes is watched while the report is built: every string (with its page,
// place, size, weight and colour) and every rectangle, in the order drawn. The
// footer's lines are marked; the file is not saved, only its name kept.
const inject = () => page.evaluate(() => {
  window.__report = click => {
    const ev = [], out = { ev, saved: '', pages: 0 }; let foot = false;
    const om = _mkPdf, of = _pdfFooter;
    window._pdfFooter = function () { foot = true; try { return of.apply(this, arguments); } finally { foot = false; } };
    window._mkPdf = function () {
      const K = om.apply(this, arguments), d = K.doc, pg = () => d.internal.getCurrentPageInfo().pageNumber;
      const ot = d.text, or = d.rect;
      d.text = function (t, x, y) { ev.push({ k: 't', s: Array.isArray(t) ? t.join(' ') : String(t), x, y, p: pg(), z: d.getFontSize(), b: /bold/.test(d.getFont().fontStyle), c: String(d.getTextColor()).toUpperCase(), foot }); return ot.apply(this, arguments); };
      d.rect = function (x, y, w, h, st) { ev.push({ k: 'r', x, y, w, h, st: st || '', p: pg(), f: String(d.getFillColor()).toUpperCase(), l: String(d.getDrawColor()).toUpperCase(), foot }); return or.apply(this, arguments); };
      d.save = function (n) { out.saved = n; out.pages = d.getNumberOfPages(); return d; };
      return K;
    };
    window.__toasts = [];
    const kt = showToast; window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return kt(m, ...a); };
    try { click(); } finally { window._mkPdf = om; window._pdfFooter = of; window.showToast = kt; }
    out.toasts = window.__toasts.slice();
    return out;
  };
  // what the report should hold for a period, worked out from the plan itself
  window.__expect = period => {
    const closed = a => a.status === 'Complete' || a.status === 'Accepted';
    const inP = a => closed(a) && _actionInPeriod(a.resolvedDate, period);
    const rows = _execActions().map(a => {
      let r = _execRiskOf(a); if (!r && a.ref && a.ref.t === 'mgmt') r = _reqLineRiskOf(a.ref.b);
      const duty = !!(r && ((r.reqKey && String(r.reqKey).indexOf('line|') === 0) || r.suggestedBy === 'legal'));
      const c = (r && a.ref && a.ref.t === 'risk') ? _ctlOfAction(r, _execOrigin(a.ref)) : null;
      const it = duty ? (_reqSecOfItem(String(r.reqKey || '').slice(5)) || {}).it : null;
      const need = c ? String(c.desc) : (duty && it && _legalMeta(it.legalKey) ? _legalMeta(it.legalKey).why : (r ? 'Other actions' : ''));
      return { desc: a.desc, status: a.status, inP: inP(a), closed: closed(a), risk: r ? (r.activity || r.hazard) : 'Not linked to a risk', rid: r ? r.id : '', duty, need, due: a.due || '' };
    });
    const live = new Set(rows.filter(x => x.inP).map(x => x.rid || 'loose'));
    const printed = rows.filter(x => live.has(x.rid || 'loose') && (x.inP || (!x.closed && x.rid)));
    const order = [...live].map(k => k === 'loose' ? null : S.riskProfile.find(r => r.id === k));
    const dutyR = r => !!((r.reqKey && String(r.reqKey).indexOf('line|') === 0) || r.suggestedBy === 'legal');
    const bars = order.filter(Boolean).sort((x, y) => (dutyR(x) - dutyR(y)) || _ladderCmp(x, y)).map(r => r.activity || r.hazard).concat(live.has('loose') ? ['Not linked to a risk'] : []);
    return { printed, bars, total: _completedActions(period).length, nDone: printed.filter(x => x.inP && x.status === 'Complete').length, nAcc: printed.filter(x => x.inP && x.status === 'Accepted').length };
  };
});
await inject();

// Reading the drawing back: the dark bars and their names, each "what is
// needed" row, and each action row with its outcome block, tint and cells.
const OUTW = ['DONE', 'ACCEPTED', 'STILL TO DO'];
const rgb = h => { const m = /^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/i.exec(h || ''); return m ? m.slice(1).map(x => parseInt(x, 16)) : null; };
const cn = (h, want) => { const a = rgb(h), b = rgb(want); return !!(a && b) && a.every((v, i) => Math.abs(v - b[i]) <= 3); };   // jsPDF rounds a colour a little
const near = (a, b) => Math.abs(a - b) < 0.6, nz = (a, b) => Math.abs(a - b) < 0.05;   // a place (mm), a font size (pt)
function read(rep) {
  const ev = rep.ev, bars = [], rows = []; let bar = null, need = null, row = null, tint = false, inKey = false, lastBar = false, lastNeed = false;
  const close = () => { if (row) rows.push(row); row = null; };
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.foot) continue;
    if (e.k === 'r') {
      if (cn(e.f, '#3D3D3D') && e.st === 'F') { close(); bar = { name: '', label: [], right: [], p: e.p, y: e.y, h: e.h, i, rows: [], tints: 0, amber: 0 }; bars.push(bar); need = null; lastBar = true; lastNeed = false; continue; }
      if (cn(e.f, '#ECECEE') && e.st === 'FD') { close(); need = { words: '', label: '' }; lastNeed = true; lastBar = false; continue; }
      if (cn(e.f, '#FFF8E6')) { tint = true; if (bar) bar.tints++; continue; }
      if (cn(e.f, '#F59E0B') && bar) bar.amber++;
      continue;
    }
    if (e.s === 'KEY' && e.z < 7) { close(); inKey = true; }
    if (inKey) continue;
    if (lastBar && cn(e.c, '#9FD3DE')) { bar.label.push(e.s); continue; }
    if (lastBar && cn(e.c, '#FFFFFF') && nz(e.z, 10.2)) { bar.name += (bar.name ? ' ' : '') + e.s; continue; }
    if (lastBar && (cn(e.c, '#FFFFFF') || cn(e.c, '#FBD38D') || cn(e.c, '#D6D6D8')) && e.z < 8) { bar.right.push({ s: e.s, c: e.c }); if (cn(e.c, '#FBD38D')) bar.amber++; continue; }
    if (lastNeed && cn(e.c, '#277585')) { need.label = e.s; continue; }
    if (lastNeed && nz(e.z, 8.4) && e.b) { need.words += (need.words ? ' ' : '') + e.s; continue; }
    if (nz(e.z, 6.2)) { close(); lastBar = false; lastNeed = false; continue; }    // a table header, or "(continued)"
    if (nz(e.z, 7.9) && !e.b && near(e.x, 17.8)) {                                   // a line of an action
      lastBar = false; lastNeed = false;
      if (row && row.block) close();
      if (!row) { row = { lines: [], cells: [], block: '', tint, p: e.p, y: e.y, bar, need: need ? need.words : '' }; tint = false; if (bar) bar.rows.push(row); }
      row.lines.push(e.s); continue;
    }
    if (row && OUTW.includes(e.s) && e.b) { row.block = e.s; row.blockC = e.c; continue; }
    if (row && nz(e.z, 7.9)) { row.cells.push({ s: e.s, b: e.b, x: e.x }); continue; }
  }
  close();
  rows.forEach(r => { r.text = r.lines.join(' '); });
  return { bars, rows };
}
const redish = h => { const m = /^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/.exec(h || ''); if (!m) return false; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16)); return r >= 0xB0 && g < 0x80 && b < 0x80; };

// ── 1. the history on the review screen: All time, then the download ──
const download = period => page.evaluate(p => {
  const btn = l => [...document.querySelectorAll('#reviewContainer button')].find(b => b.textContent.trim() === l);
  btn({ month: 'This month', quarter: 'This quarter', year: 'This year', all: 'All time' }[p]).click();
  return window.__report(() => [...document.querySelectorAll('#reviewContainer button')].find(b => /downloadCompletedActionsReport/.test(b.getAttribute('onclick') || '')).click());
}, period);
const before = await page.evaluate(() => JSON.stringify(S));
let rep = await download('all');
let x = await page.evaluate(() => __expect('all'));
let d = read(rep);
{
  R.ok(rep.saved === 'completed-actions-' + (await page.evaluate(() => ((_consultantView && _consultantView.name) || (S.branding && S.branding.name) || 'Client').replace(/[^a-z0-9]+/gi, '-').toLowerCase())) + '.pdf' && rep.toasts.some(t => /Completed actions report created/.test(t)), 'the download button on the plan\'s history makes the report, under the same file name as before: ' + rep.saved);
  R.ok(rep.ev.some(e => e.k === 't' && /^What has been done on each risk, what the client has accepted, and what is still to do/.test(e.s)), 'it opens with one plain line on what it shows');
  R.ok(d.bars.map(b => b.name).join(' | ') === x.bars.join(' | '), 'one dark bar per risk or duty with something done or accepted, risks by the ladder, then legal duties, then anything not linked: ' + d.bars.map(b => b.name).join(' | '));
  R.ok(!d.bars.some(b => /Manual handling/.test(b.name)), 'a risk with nothing done or accepted is not in it');
  // spec 8.2: every action resolved is there once, under its own risk and its own "what is needed"
  const miss = x.printed.filter(a => { const m = d.rows.filter(r => r.text.startsWith(a.desc.slice(0, 30))); return m.length !== 1 || !m[0].bar || m[0].bar.name !== a.risk || (a.need && m[0].need !== a.need); });
  R.ok(!miss.length && d.rows.length === x.printed.length, 'every action prints once, under its own risk and its own "what is needed" line (' + d.rows.length + ' of ' + x.printed.length + ')' + (miss.length ? ' - wrong: ' + miss.map(a => a.desc).join(' / ') : ''));
  const strip = rep.ev.filter(e => e.k === 't' && nz(e.z, 17)).map(e => +e.s);
  R.ok(strip.length === 4 && strip[1] === x.nDone && strip[2] === x.nAcc && strip[1] + strip[2] === x.total && strip[3] === d.rows.filter(r => r.block === 'STILL TO DO').length, 'the counts: done plus accepted is every action closed in the period, as the old report counted (' + strip.join(', ') + ')');
  R.ok(d.rows.filter(r => r.block === 'DONE').length === x.nDone && d.rows.filter(r => r.block === 'ACCEPTED').length === x.nAcc, 'and each row\'s block matches it: Done, Accepted, Still to do');
}
// spec 8.3: what is still to do on a printed risk shows, tinted, with its date
{
  const todo = d.rows.filter(r => r.block === 'STILL TO DO'), late = todo.find(r => /^Label each survey kit/.test(r.text)), soon = todo.find(r => /^Issue the procedure/.test(r.text));
  R.ok(todo.length === 4 && todo.every(r => r.tint) && d.rows.filter(r => r.block !== 'STILL TO DO').every(r => !r.tint), 'every action still to do on a printed risk is listed, amber block and tinted row; nothing else is tinted');
  R.ok(late && late.cells[0] && /^Was due /.test(late.cells[0].s) && late.cells[0].b, 'an overdue one reads "Was due" its date, in bold: ' + (late && late.cells[0] && late.cells[0].s));
  R.ok(soon && soon.cells[0] && /^Due /.test(soon.cells[0].s) && !soon.cells[0].b, 'one not yet due reads "Due" its date: ' + (soon && soon.cells[0] && soon.cells[0].s));
  const drive = d.bars.find(b => b.name === 'Driving for work'), lone = d.bars.find(b => /^Lone working/.test(b.name));
  R.ok(drive && !drive.tints && !drive.amber && drive.rows.every(r => r.block === 'DONE'), 'a risk with nothing left to do shows no amber at all');
  R.ok(lone && lone.right.some(t => /^Rating 16 CRITICAL\s+>\s+Target 8 MEDIUM$/.test(t.s)), 'the bar gives the rating and the target, the band word beside each number');
  const asb = d.bars.find(b => /^Surveys on or in/.test(b.name));
  R.ok(asb && asb.right.some(t => t.s === '2 actions still to do' && cn(t.c, '#FBD38D')) && asb.label.join(' ').includes(await page.evaluate(() => _riskRefOf(S.riskProfile.find(r => r.id === 'r1')))), 'and how many are still to do, with the risk\'s reference');
}
// spec 8.4 and 8.5: the accepted action says who and why; the legal duty is a block of its own
{
  const acc = d.rows.find(r => r.block === 'ACCEPTED');
  R.ok(acc && /Accepted by Dave Marlow: visual surveys only/.test(acc.cells.map(c => c.s).join(' ')), 'an accepted action says who accepted it and why: ' + (acc && acc.cells.map(c => c.s).join(' ')));
  const duty = d.bars.find(b => b.name === 'Health & Safety Policy');
  const why = await page.evaluate(() => _legalMeta('policy').why);
  R.ok(duty && duty.label.join(' ') === 'LEGAL DUTY HSWA 1974 S.2(3)' && duty.rows.length === 2, 'a legal duty with work done prints as its own block, its citation on the bar: ' + (duty && duty.label.join(' ')));
  R.ok(duty && duty.rows.every(r => r.need === why), 'a duty with no control of its own prints the duty\'s own purpose as what is needed: ' + why.slice(0, 50));
  const loose = d.bars.find(b => b.name === 'Not linked to a risk');
  R.ok(loose && loose.rows.length === 1 && loose.rows[0].need === '' && /^Fire door signage replaced/.test(loose.rows[0].text), 'work on no risk comes last, as "Not linked to a risk"');
  const other = d.rows.find(r => /^Label each survey kit/.test(r.text));
  R.ok(other && other.need === 'Other actions', 'an action on a risk but under no control sits under "Other actions"');
}
// spec 8.8: a long list runs over the pages - no bar left alone at a page foot, nothing under the footer
{
  const ev = rep.ev, body = ev.filter(e => !e.foot);
  const alone = d.bars.filter(b => { const nxt = ev.slice(b.i + 1).find(e => e.k === 't' && OUTW.includes(e.s) && e.b); return !nxt || nxt.p !== b.p; });
  R.ok(rep.pages >= 2 && !alone.length, 'the report runs to ' + rep.pages + ' pages and every bar has its first action on the same page');
  R.ok(body.every(e => e.k === 't' ? (e.y <= 280 && e.y >= 10) : (e.y + e.h <= 280)), 'nothing reaches the footer: every line and box ends above the document control line at 283mm');
  R.ok(rep.ev.some(e => e.k === 't' && / \(CONTINUED\)$/.test(e.s)), 'a table carried over a page says which risk it continues');
}
// spec 8.12 and 8.13: no red, and each outcome can be told by its word alone
{
  R.ok(!rep.ev.some(e => redish(e.k === 't' ? e.c : e.f) || (e.k === 'r' && redish(e.l))), 'no red or red-orange anywhere in the report');
  R.ok(await page.evaluate(() => !/DC2626|EA580C/i.test(String(buildCompletedActionsReportPDF)) && !/DC2626|EA580C/i.test(String(buildActionSheetPDF))), 'neither builder holds the old reds (DC2626, EA580C)');
  const blocks = rep.ev.filter(e => e.k === 't' && OUTW.includes(e.s) && e.b && !cn(e.c, '#5F6163'));   // the count strip's grey labels are not blocks
  R.ok(blocks.length > 0 && blocks.every(t => rep.ev.some(r => r.k === 'r' && r.p === t.p && r.st === 'F' && ['#15803D', '#46698C', '#F59E0B'].some(c => cn(r.f, c)) && t.x > r.x && t.x < r.x + r.w && t.y > r.y && t.y < r.y + r.h + 0.2)), 'every outcome is a square block with its word in it, so a greyscale print still reads');
}
// spec 8.9: the private note on a risk is in neither report
R.ok(!rep.ev.some(e => e.k === 't' && e.s.includes(NOTE.slice(0, 20))), 'the private note on a risk is not printed');
// the first report ever made for a client sets up its document control, as every report always has (_docFor); nothing else
R.ok(await page.evaluate(b => { const o = JSON.parse(b), n = JSON.parse(JSON.stringify(S)); delete o.docControl; delete n.docControl; return JSON.stringify(n) === JSON.stringify(o); }, before), 'making the report changes nothing stored (bar the document control every report sets up the first time)');

// ── 2. the periods: only what was resolved in each ──
for (const p of ['month', 'quarter', 'year']) {
  const r = await download(p), e = await page.evaluate(p => __expect(p), p), dd = read(r);
  const strip = r.ev.filter(z => z.k === 't' && nz(z.z, 17)).map(z => +z.s);
  if (!e.total) { R.ok(r.ev.some(z => z.k === 't' && z.s === 'No actions resolved this ' + p + '.') && /^completed-actions-/.test(r.saved), 'this ' + p + ': nothing resolved, the report says so and still saves'); continue; }
  R.ok(dd.bars.map(b => b.name).join(' | ') === e.bars.join(' | ') && strip[1] + strip[2] === e.total, 'this ' + p + ': only the risks with something resolved in it print (' + dd.bars.length + '), and the counts are its own (' + (strip[1] + strip[2]) + ')');
}
{
  const y = read(await download('year'));
  R.ok(!y.bars.some(b => b.name === 'Driving for work'), 'work done over a year ago is not in this year\'s report');
}

// ── 3. a period with nothing in it ──
await seed(page, { riskProfile: [{ id: 'q1', activity: 'Slips on the yard', likelihood: '2', severity: '3', actions: [done('q1a', 'Grit bin filled', -500, 'Caretaker')] }], company: { tradingName: 'Fairbank Fabrications Ltd' } }, 'review');
await inject();
{
  const r = await download('month');
  R.ok(r.ev.some(e => e.k === 't' && e.s === 'No actions resolved this month.') && /^completed-actions-.+\.pdf$/.test(r.saved) && !r.ev.some(e => e.k === 'r' && cn(e.f, '#3D3D3D')), 'an empty period prints "No actions resolved this month." and the file still saves');
}

// ── 4. read only: the report is a read, so it still comes out, and writes nothing ──
await seed(page, STATE(), 'review');
await inject();
{
  const t = await page.evaluate(() => {
    const was = [_consultantView, _consultantEdit]; _consultantView = { name: 'Testing Client Ltd' }; _consultantEdit = false;
    const s0 = JSON.stringify(S); let r;
    try { r = window.__report(() => downloadCompletedActionsReport()); } finally { _consultantView = was[0]; _consultantEdit = was[1]; }
    return { saved: r.saved, same: JSON.stringify(S) === s0, note: r.ev.some(e => e.k === 't' && e.s.includes('Private note')) };
  });
  R.ok(t.saved === 'completed-actions-testing-client-ltd.pdf' && t.same && !t.note, 'opened read only, the report still comes out under the client\'s name, writes nothing, and keeps the note private');
}

// ── 5. a Top 5 sheet in the new look: made, filled in, read back ──
{
  const t = await page.evaluate(async () => {
    delete S.actionSheets; window._sltSaveBlob = () => {};
    _asState().top5Risks = S.riskProfile.filter(r => r && !r.deleted && _riskTop5Action(r)).map(r => r.id).slice(0, 5);      // the Top 5 list (one list, 16 December 2026)
    openActionSheets(); asNewSheet(); const s = S.actionSheets.list[0];
    const P = PDFLib.PDFPage.prototype, orig = { t: P.drawText, r: P.drawRectangle, l: P.drawLine }, said = [], marks = [];
    const hex = c => (c && typeof c.red === 'number') ? [c.red, c.green, c.blue].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase() : '';
    P.drawText = function (x, o) { o = o || {}; said.push({ s: String(x), c: hex(o.color), x: o.x, y: o.y }); return orig.t.call(this, x, o); };
    P.drawRectangle = function (o) { o = o || {}; marks.push({ c: hex(o.color), b: hex(o.borderColor), x: o.x, y: o.y, w: o.width, h: o.height }); return orig.r.call(this, o); };
    P.drawLine = function (o) { o = o || {}; marks.push({ c: hex(o.color), b: '' }); return orig.l.call(this, o); };
    let bytes; try { await downloadActionSheet(s.id); bytes = await buildActionSheetPDF(s.id); } finally { P.drawText = orig.t; P.drawRectangle = orig.r; P.drawLine = orig.l; }
    const doc = await PDFLib.PDFDocument.load(bytes), form = doc.getForm(), names = form.getFields().map(f => f.getName());
    const meta = JSON.parse(form.getTextField('as__meta').getText());
    // the leadership team writes a comment against the first row, and it comes back
    const cmt = names.find(n => /^as_1_r1_cmt$/.test(n)); if (cmt) form.getTextField(cmt).setText('Booked for next week.');
    await _asImportFiles([new File([await doc.save()], 'returned.pdf', { type: 'application/pdf' })]);
    const it = S.actionSheets.list[0].items[0];
    return { said, marks, names, meta: !!meta && Object.keys(meta).length > 0, cmt: !!cmt, back: JSON.stringify(it.resp || {}).includes('Booked for next week.'), toast: document.getElementById('toast').textContent };
  });
  const words = t.said.map(z => z.s);
  R.ok(t.meta && t.cmt && t.names.includes('as_1_what') && t.names.includes('as__general'), 'the sheet keeps its form: the same boxes and the hidden record it is read back by');
  R.ok(t.back, 'filled in and imported, the comment comes back against its row: ' + t.toast.slice(0, 90));
  // Simon, 9 December 2026 (after this morning's restyle went live): "it should just be a same format report as you
  // have just done" - the Top 5 is set out as the Completed Actions report, with its boxes kept
  R.ok(words.includes('STILL TO DO') && t.marks.some(m => m.c === 'F59E0B') && t.said.some(z => z.s === 'STILL TO DO' && z.c === '1D1F20'), 'each action carries its outcome as a block: Still to do, in ink on amber');
  R.ok(t.marks.some(m => m.c === 'FFF8E6'), 'and a row still to do is tinted');
  R.ok(!words.some(w => /^(Not started|In progress|Overdue|Complete|Accepted) · /.test(w)), 'no grey status words beside the block: the block says it, as on the Completed Actions report');
  R.ok(t.marks.some(m => m.c === '3D3D3D' && m.w > 400) && t.said.some(z => /^PRIORITY \d+ OF \d+$/.test(z.s) && z.c === '9FD3DE') && t.said.some(z => z.s === 'WHAT IS NEEDED' && z.c === '277585') && t.marks.some(m => m.c === 'ECECEE'),
    'each risk opens on a dark bar headed PRIORITY n OF N in light teal; each control is a grey What is needed row, its label in teal');
  R.ok(!t.marks.some(m => redish('#' + m.c) || redish('#' + m.b)) && !t.said.some(z => redish('#' + z.c)), 'no red or red-orange anywhere on the sheet');
  R.ok(t.said.some(z => /^Rating \d+ CRITICAL/.test(z.s) && z.c === 'FFFFFF') && !t.marks.some(m => m.c === 'DC2626' || m.c === 'EA580C'), 'a Critical rating reads in white on the risk\'s dark bar, never as a red block');
  R.ok(!words.some(w => w.includes(NOTE.slice(0, 20))), 'the private note on a risk is not on the sheet either');
}
// an action the client accepts at the meeting: the sheet Send makes keeps the row (its rows are a snapshot, as
// _t5Freeze takes them) and prints who accepted it, read off the real action
{
  const t = await page.evaluate(async () => {
    const s = S.actionSheets.list[0], it = s.items.find(i => _execRiskOf({ ref: i.ref }));
    const r = _execRiskOf({ ref: it.ref }), a = r.actions.find(x => !x.hideFromPlan && !_actClosed(x));
    a.status = 'Accepted'; a.acceptedBy = 'Ann Reed'; a.acceptDate = _asToday(); a.acceptReason = 'Covered by the landlord';
    it.sentRows = _t5Rows({ closed: { [a.id]: 'Not started' } }, it).map(_t5Snap);
    const P = PDFLib.PDFPage.prototype, ot = P.drawText, or = P.drawRectangle, said = [], fills = [];
    const hex = c => (c && typeof c.red === 'number') ? [c.red, c.green, c.blue].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase() : '';
    P.drawText = function (x, o) { o = o || {}; said.push({ s: String(x), c: hex(o.color) }); return ot.call(this, x, o); };
    P.drawRectangle = function (o) { o = o || {}; fills.push(hex(o.color)); return or.call(this, o); };
    try { await buildActionSheetPDF(s.id); } finally { P.drawText = ot; P.drawRectangle = or; }
    return { said, fills, desc: a.desc };
  });
  const blk = t.said.find(z => z.s === 'ACCEPTED' && z.c === 'FFFFFF'), by = t.said.find(z => z.s === 'by Ann Reed');
  R.ok(blk && by && t.fills.includes('46698C'), 'an action accepted at the meeting prints Accepted, in white on the slate block, and who accepted it under it: ' + (blk ? blk.s + ' / ' + (by ? by.s : 'no "by"') : 'not drawn'));
  R.ok(!t.said.some(z => /^Accepted( · \w+)?$/.test(z.s)), 'and no grey status words beside it');
}

// ── 6. a reload: nothing stored has changed shape ──
// A record made in a test is filled out with the app's standard fields the first
// time it loads; a client's has been through that many times. So load it once,
// as his has been, then save, reload and compare.
const reload = async () => { await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400); };
{
  await page.evaluate(() => saveData()); await reload();
  const saved = await page.evaluate(() => { saveData(); return JSON.stringify(S); });
  await reload();
  R.ok(await page.evaluate(s => JSON.stringify(S) === s, saved), 'after a reload everything reads back exactly as saved');
  await inject();
  const r = await page.evaluate(() => { switchTab('review'); return window.__report(() => downloadCompletedActionsReport()); });
  R.ok(/^completed-actions-/.test(r.saved) && read(r).bars.length === (await page.evaluate(() => __expect(_apHistoryPeriod))).bars.length, 'and the report comes out the same way after it');
}

await R.done(browser, errors);
