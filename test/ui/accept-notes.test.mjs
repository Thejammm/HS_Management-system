// ══════════════════════════════════════════════════════════════
//  Accept in the Top 5, notes on a risk, accepted-risk reminders (Simon's build
//  spec of 3 December 2026), in the order he works: the Top 5 with the client ->
//  accept an item with who and why -> reminders made notes, so the risk closes and
//  "Is this issue now under control?" comes up -> notes stay private and reach
//  Triage -> a note made an action again -> a High risk accepted whole clears
//  "needs attention" (option 1) and its acceptance shows with that risk only.
//  Run: npm run test:ui
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Top 5 accept, notes and accepted-risk reminders');
const { browser, page, errors } = await openApp();

const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const month = new Date().toISOString().slice(0, 7);
const risks = () => [
  { id: 'r1', ref: 'A-001', activity: 'Falls from roofs during surveys', hazard: 'Unprotected roof edges', likelihood: '5', severity: '5', targetL: '2', targetS: '3', actions: [
    { id: 'c1', desc: 'Edge protection on every roof', owner: 'Ben Cole', due: day(20), status: 'Not started', hideFromPlan: true },
    { id: 'a1', desc: 'Fit edge protection to the loading bay', owner: 'Ben Cole', due: day(10), status: 'Not started', priority: 'High', forCtl: 'c1' },
    { id: 'a2', desc: 'Brief the survey team', owner: 'Cara Hill', due: day(30), status: 'Not started', priority: 'High' }] },
  { id: 'r2', ref: 'A-002', activity: 'Asbestos disturbed during intrusive work', hazard: 'Asbestos in older buildings', likelihood: '4', severity: '5', targetL: '2', targetS: '4', actions: [
    { id: 'a5', desc: 'Obtain the survey before intrusive work', owner: 'Dan West', due: day(-3), status: 'Complete', completedDate: day(-3) },
    { id: 'a3', desc: 'Ring the surveyor about the loft', owner: 'Dan West', due: day(5), status: 'Not started', priority: 'High' },
    { id: 'a4', desc: 'Ask Ann for the old register', owner: 'Ann Reed', due: day(6), status: 'In progress', priority: 'High' }] },
  { id: 'r3', ref: 'A-003', activity: 'Fire at the office', hazard: 'Ignition sources in the office', likelihood: '3', severity: '5', targetL: '2', targetS: '5', actions: [
    { id: 'c3', desc: 'Fire alarm serviced', owner: 'Ann Reed', status: 'Complete', hideFromPlan: true },
    { id: 'a6', desc: 'Replace the old fire doors', owner: 'Ann Reed', due: day(40), status: 'Not started', priority: 'High', top5: month }] },
  { id: 'r4', ref: 'A-004', activity: 'Road collision driving for work', hazard: 'Grey fleet driving', likelihood: '3', severity: '3', targetL: '2', targetS: '2', actions: [
    { id: 'a8', desc: 'Check licences and insurance', owner: 'Ann Reed', due: day(12), status: 'Not started', priority: 'Medium' }] },
];
const risk = id => page.evaluate(id => JSON.parse(JSON.stringify(S.riskProfile.find(r => r.id === id))), id);
const act = (rid, aid) => risk(rid).then(r => (r.actions || []).find(a => a.id === aid) || null);
const hold = id => page.evaluate(id => { const r = S.riskProfile.find(x => x.id === id); const h = _riskHold(r); return { k: h.k, accepted: !!h.accepted }; }, id);
const breachIds = () => page.evaluate(() => _holdSummary().breaches.map(b => b.id));
const t5Index = rid => page.evaluate(rid => _t5W().items.findIndex(it => _t5RiskKey(it) === rid), rid);
const clickSel = sel => page.evaluate(sel => { const e = document.querySelector(sel); if (!e) throw new Error('no ' + sel); e.click(); }, sel);
const has = sel => page.evaluate(sel => !!document.querySelector(sel), sel);
// the words as written (headings here are set in capitals on screen, so innerText would read them upper case)
const text = sel => page.evaluate(sel => { const e = document.querySelector(sel); return e ? e.textContent : ''; }, sel);

await seed(page, { riskProfile: risks(), company: { tradingName: 'Testing Client Ltd', personnel: [] } }, 'cockpit');
// the Top 5 list (one list, 16 December 2026): the four risks, ticked on the ladder
await page.evaluate(() => { delete S.actionSheets; ['r1', 'r2', 'r3', 'r4'].forEach(id => toggleRiskTop5(id)); });

// ── baseline ──
R.ok((await breachIds()).includes('r3'), 'baseline: the High fire risk, above its target, needs attention first');
R.ok((await hold('r3')).k === 'notheld', 'baseline: it reads Uncontrolled');

// ── 5.1 Accept in the live Top 5 ──
await page.evaluate(() => openLiveTop5());
const i1 = await t5Index('r1');
R.ok(i1 >= 0, 'the roof risk is on the Top 5');
await page.evaluate(i => t5Go(i), i1); await wait(page, 150);
R.ok(await has('#t5r-a1 .t5-acc') && await has('#t5r-a2 .t5-acc'), 'every open row has Accept beside the Done tick');
R.ok(await has('#t5r-a1 .t5-mknote'), 'an open row offers Make this a note');
await page.evaluate(i => t5AcceptAsk(i, 'a1'), i1); await wait(page, 100);
R.ok((await text('#t5AccOv')).includes('Client accepts this') && (await text('#t5AccOv')).includes('It goes on the acceptance register'), 'the box says what accepting means');
await clickSel('#t5AccOv .btn-primary'); await wait(page, 100);
R.ok((await act('r1', 'a1')).status !== 'Accepted' && await has('#t5AccOv'), 'it will not save with both boxes empty');
await page.evaluate(() => { document.getElementById('t5AccWho').value = 'Jo Client'; });
await clickSel('#t5AccOv .btn-primary'); await wait(page, 100);
R.ok((await act('r1', 'a1')).status !== 'Accepted', 'nor without a reason');
await page.evaluate(() => { document.getElementById('t5AccWho').value = ''; document.getElementById('t5AccWhy').value = 'Bay is being demolished in spring'; });
await clickSel('#t5AccOv .btn-primary'); await wait(page, 100);
R.ok((await act('r1', 'a1')).status !== 'Accepted', 'nor without who');
await page.evaluate(() => { document.getElementById('t5AccWho').value = 'Jo Client, Director'; });
await clickSel('#t5AccOv .btn-primary'); await wait(page, 500);
const a1 = await act('r1', 'a1');
R.ok(a1.status === 'Accepted' && a1.acceptedBy === 'Jo Client, Director' && a1.acceptReason === 'Bay is being demolished in spring' && /^\d{4}-\d{2}-\d{2}$/.test(a1.acceptDate || ''), 'saved as the returned sheet saves it: status, who, why, date (' + JSON.stringify({ s: a1.status, by: a1.acceptedBy, d: a1.acceptDate }) + ')');
R.ok((a1.log || []).some(l => l.type === 'accepted' && /Jo Client/.test(l.text) && /demolished/.test(l.text)), 'the history says who accepted it and why');
{ const c1 = await act('r1', 'c1');
  R.ok(c1.status === 'Not started' && !c1.t5Flip, 'the control it was for is not marked in place: accepting is deciding not to do it (' + c1.status + ')'); }
R.ok(!(await has('#t5AccOv')), 'the box closes');
R.ok(await has('#t5r-a1') && !(await has('#t5r-a1 .t5-acc')) && (await text('#t5r-a1')).includes('Accepted by Jo Client, Director'), 'the row stays, closed, reading Accepted by [who]');
R.ok(await page.evaluate(() => document.getElementById('t5t-a1').disabled && document.getElementById('t5t-a1').checked), 'its Done tick is ticked and cannot be taken back here');
R.ok(await page.evaluate(() => _acceptedActions().some(x => x.id === 'a1')), 'it is on the acceptance register');
R.ok(await page.evaluate(() => _execActions().some(x => x.ref && x.ref.b === 'a1' && _actionStatus(_execOrigin(x.ref)) === 'Accepted')), 'the execution plan reads it as accepted');
R.ok((await text('.t5-page')).includes('Risk accepted by the client') && (await text('.t5-page')).includes('Accepted by Jo Client, Director on'), 'the Top 5 page for that risk carries the reminder');
R.ok((await act('r1', 'a2')).status === 'Not started', 'the other row is untouched');
await page.evaluate(() => closeLiveTop5()); await wait(page, 200);

// ── 5.2 notes: the two reminders left on the asbestos risk ──
await page.evaluate(() => { _gotoRisk('r2'); }); await wait(page, 400);
await page.evaluate(() => _riskDetailTab('actions')); await wait(page, 300);
R.ok(await has('#riskModalOverlay .rem-box') && (await text('#riskModalOverlay .rem-box')).includes('Notes (only you see these)'), 'the risk card has the notes block');
R.ok(await page.evaluate(() => [...document.querySelectorAll('#riskModalOverlay .t5-mknote')].map(b => b.getAttribute('onclick')).join('|')).then(s => s.includes("'a3'") && s.includes("'a4'") && !s.includes("'a5'")), 'Make this a note is on the open actions, not the finished one');
await page.evaluate(() => { const b = [...document.querySelectorAll('#riskModalOverlay .t5-mknote')].find(x => x.getAttribute('onclick').includes("'a3'")); b.click(); }); await wait(page, 400);
R.ok(!(await has('#rescoreOverlay')), 'one reminder left open: no question yet');
await page.evaluate(() => { const b = [...document.querySelectorAll('#riskModalOverlay .t5-mknote')].find(x => x.getAttribute('onclick').includes("'a4'")); b.click(); }); await wait(page, 700);
let r2 = await risk('r2');
R.ok(!(r2.actions || []).some(a => a.id === 'a3' || a.id === 'a4'), 'both are off the risk’s actions');
R.ok((r2.remNotes || []).length === 2 && r2.remNotes.every(n => !n.doneAt && n.createdAt && n.fromAction) && r2.remNotes.some(n => n.text === 'Ring the surveyor about the loft' && n.who === 'Dan West'), 'both are notes, with their words and owner, and the action they came from');
R.ok((r2.log || []).filter(l => /^Action changed to a note: /.test(l.text)).length === 2, 'the risk’s history logs each change');
R.ok(await has('#rescoreOverlay') && (await text('#rescoreOverlay')).includes('Is this issue now under control?'), 'the risk closes: "Is this issue now under control?" comes up');
await page.evaluate(() => { [...document.querySelectorAll('#rescoreOverlay button')].find(b => /under control/.test(b.textContent)).click(); }); await wait(page, 500);
r2 = await risk('r2');
R.ok(r2.reviewed && r2.likelihood === '2' && r2.severity === '4' && (r2.scoreHistory || []).length === 1, 'Yes re-scores it to the target and signs it off (' + r2.likelihood + 'x' + r2.severity + ')');
R.ok((await hold('r2')).k === 'held' && !(await breachIds()).includes('r2'), 'and the cockpit reads it Assured, out of needs attention');

// ── notes stay private ──
for (const mode of ['management', 'employee']) {
  await page.evaluate(m => { setViewMode(m); _keepScroll(renderRiskProfile); renderTriage(); }, mode); await wait(page, 300);
  const seen = await page.evaluate(() => ({ box: !!document.querySelector('.rem-box'), mk: !!document.querySelector('.t5-mknote'), tri: (document.getElementById('triageNotes') || {}).innerHTML || '', html: _remBlockHTML(S.riskProfile.find(r => r.id === 'r2'), 'card'), words: document.body.innerText.includes('Ring the surveyor about the loft') }));
  R.ok(!seen.box && !seen.mk && !seen.tri && !seen.html && !seen.words, 'in the ' + mode + ' view no note, notes block or Make this a note shows');
}
await page.evaluate(() => { setViewMode('consultant'); }); await wait(page, 300);
R.ok(await page.evaluate(() => Object.keys(window).filter(k => /^build\w*(PDF|Report)$/.test(k) && typeof window[k] === 'function').every(k => !/remNotes|_remOpen|_remNotes/.test(String(window[k])))), 'no PDF or report builder reads the notes');

// ── 5.3 Triage ──
await page.evaluate(() => { _riskCloseModal && _riskCloseModal(); switchTab('triage'); }); await wait(page, 300);
let tri = await text('#triageNotes');
const ref2 = await page.evaluate(() => _riskRefOf(S.riskProfile.find(r => r.id === 'r2')));      // the app gives the risk its reference
R.ok(tri.includes('Risk notes') && tri.includes('Ring the surveyor about the loft') && tri.includes('Ask Ann for the old register') && !!ref2 && tri.split(ref2 + ' Asbestos').length === 3, 'Triage lists both notes against their risk (' + ref2 + ')');
R.ok(await page.evaluate(() => { const c = document.getElementById('triageQueries'), n = document.getElementById('triageNotes'), l = document.getElementById('triageList'); return !!(c.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(n.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING); }), 'the card sits between Client queries and the minutes');
await page.evaluate(() => { [...document.querySelectorAll('#triageNotes button.t5-link')][0].click(); }); await wait(page, 500);
R.ok(await page.evaluate(() => !!document.getElementById('riskModalOverlay') && _riskSel === 'r2'), 'clicking the risk opens it');
await page.evaluate(() => { _riskCloseModal && _riskCloseModal(); switchTab('triage'); }); await wait(page, 300);
const n1 = (await risk('r2')).remNotes.find(n => n.text === 'Ask Ann for the old register').id;
await page.evaluate(() => { const cb = document.querySelector('#triageNotes input[type=checkbox]'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(page, 300);
tri = await text('#triageNotes');
r2 = await risk('r2');
R.ok(r2.remNotes.filter(n => !n.doneAt).length === 1 && !tri.includes(r2.remNotes.find(n => n.doneAt).text), 'Done takes it off Triage and off the risk');

// ── a note made an action again ──
const left = r2.remNotes.find(n => !n.doneAt);
await page.evaluate((nid) => remToAction('r2', nid), left.id); await wait(page, 300);
r2 = await risk('r2');
R.ok((r2.actions || []).some(a => a.id === left.fromAction.id && a.desc === left.text && a.status === left.fromAction.status && a.owner === left.who && a.due === left.fromAction.due) && !r2.remNotes.some(n => n.id === left.id), 'Restore the action puts it back on the plan as the action it was, status and date included (Simon, 16 Dec 2026: a mistaken note "needs to be put back")');
R.ok(await page.evaluate(() => _riskPlanState(S.riskProfile.find(r => r.id === 'r2')).k) === 'open', 'and the risk is open again');
R.ok(!(await page.evaluate(() => (document.getElementById('triageNotes') || {}).innerText || '')).includes(left.text), 'Triage no longer lists it');
void n1;

// ── 5.4 a High risk accepted whole ──
await page.evaluate(() => openAcceptRisk('r3')); await wait(page, 200);
const box = await page.evaluate(() => document.getElementById('acceptRiskOv').innerHTML);
R.ok(!/DC2626/i.test(box) && /This is a High risk\.<\/b> The acceptance is recorded and will be printed on every report that covers this risk, so the client is always reminded of it\./.test(box), 'the High-risk box is neutral and says the acceptance will print');
await page.evaluate(() => { document.getElementById('arWhy').value = 'Doors replaced in the spring refit'; document.getElementById('arWho').value = 'Ann Reed, MD'; confirmAcceptRisk('r3'); }); await wait(page, 400);
R.ok(JSON.stringify(await hold('r3')) === JSON.stringify({ k: 'held', accepted: true }), 'it reads 4 · Assured, accepted, though still above its target');
R.ok(!(await breachIds()).includes('r3'), 'it leaves needs attention');
{ const acc3 = (await risk('r3')).actions.filter(a => a.status === 'Accepted');
  R.ok(acc3.length === 2 && acc3.every(a => a.acceptReason === 'Doors replaced in the spring refit' && a.acceptedBy === 'Ann Reed, MD'),
    'the reason is saved on every row the acceptance closes, as the acceptance register reads it (' + acc3.map(a => a.acceptReason || 'none').join(' / ') + ')'); }
await page.evaluate(() => switchTab('cockpit')); await wait(page, 500);
const five = await page.evaluate(() => { const p = [...document.querySelectorAll('.ckx-panel')].find(x => /Putting us at risk today/.test(x.innerText)); return p ? p.innerText : ''; });
const [leftList, rightList] = five.split(/Top 5: \d of 5 chosen/);      // the right-hand list is the Top 5 list (one list, 16 December 2026)
R.ok(!!five && !/Fire at the office/.test(leftList || ''), 'it is off the cockpit’s left list');
R.ok(/Fire at the office[\s\S]*accepted by client/i.test(rightList || ''), 'on the Top 5 it stays, and reads accepted by client - nothing comes off by itself');

// ── 5.5 the reminder shows with that risk and nowhere else ──
const lines = await page.evaluate(() => Object.fromEntries(S.riskProfile.map(r => [r.id, _riskAccLines(r)])));
R.ok(lines.r3.length === 1 && /^Accepted by Ann Reed, MD on .+: Doors replaced in the spring refit$/.test(lines.r3[0]), 'one line for the whole-risk acceptance, the action it closed folded in (' + lines.r3.join(' / ') + ')');
R.ok(lines.r1.length === 1 && /^Accepted by Jo Client, Director on .+: Bay is being demolished in spring$/.test(lines.r1[0]), 'the Top 5 acceptance reads the same way');
R.ok(!lines.r2.length && !lines.r4.length, 'risks with no acceptance have no line');
await page.evaluate(() => switchTab('ladder')); await wait(page, 500);
const lad = await page.evaluate(() => [...document.querySelectorAll('.ckl-line')].map(l => ({ t: (l.querySelector('.ckl-title') || {}).textContent || '', acc: (l.querySelector('.acc-lad') || {}).innerText || '' })));
const ladOf = t => lad.find(x => x.t.includes(t)) || {};
R.ok(/Accepted by Ann Reed, MD/.test(ladOf('Fire at the office').acc) && /Accepted by Jo Client/.test(ladOf('Falls from roofs').acc), 'the ladder row carries the reminder under each accepted risk');
R.ok(!ladOf('Road collision').acc && lad.filter(x => x.acc).length === 2, 'and under no other risk');
await page.evaluate(() => _gotoRisk('r3')); await wait(page, 500);
R.ok((await text('#riskModalOverlay .acc-card')).includes('Risk accepted by the client'), 'the risk card header carries it');
await page.evaluate(() => _gotoRisk('r4')); await wait(page, 500);
R.ok(!(await has('#riskModalOverlay .acc-card')), 'a risk with no acceptance has no reminder on its card');
await page.evaluate(() => _riskCloseModal && _riskCloseModal());
const epHead = await page.evaluate(() => ({ r3: _epRiskHeadHTML(S.riskProfile.find(r => r.id === 'r3')), r4: _epRiskHeadHTML(S.riskProfile.find(r => r.id === 'r4')) }));
R.ok(/acc-ep/.test(epHead.r3) && /Doors replaced in the spring refit/.test(epHead.r3) && !/acc-ep/.test(epHead.r4), 'the execution plan carries it under the accepted risk’s head, and under no other');

// ── 5.5 on paper: every in-browser PDF that prints the risk prints its acceptance ──
// (jsPDF writes its text uncompressed, so the finished file is read at save;
// pdf-lib cannot read text back, so drawText is watched while it builds)
const paper = await page.evaluate(async () => {
  const out = {};
  const J = window.jspdf.jsPDF.API, oS = J.save; let said = '';
  const shown = pdf => { const o = []; const re = /\(((?:\\.|[^\\)])*)\)\s*Tj/g; let m; while ((m = re.exec(pdf))) o.push(m[1].replace(/\\([()\\])/g, '$1')); return o.join('\n'); };
  J.save = function () { said = shown(this.output()); return this; };
  const run = (k, fn) => { said = ''; try { fn(); out[k] = said; } catch (e) { out[k] = 'ERR ' + e.message; } };
  try {
    run('profile', () => buildRiskProfileReportPDF());
    run('pathway', () => downloadPathwayReport());
    run('kept', () => _keptDraw(_keptSnapshot()));
    run('feedback', () => buildFeedbackReportPDF());
  } finally { J.save = oS; }
  const P = PDFLib.PDFPage.prototype, oD = P.drawText; let drawn = [];
  P.drawText = function (t, o) { drawn.push(String(t)); return oD.call(this, t, o); };
  try {
    drawn = []; await buildActionPlanPDF(); out.plan = drawn.join('\n');
    S.riskProfile.forEach(r => { r.sheet = ''; }); toggleRiskSheet('r1'); toggleRiskSheet('r4');
    openActionSheets('risk'); asNewSheet('risk'); closeActionSheets();
    const sh = _asList('risk')[0];
    out.sheetItems = (sh.items || []).map(i => String(i.risk || '')).join(', ');
    drawn = []; await buildActionSheetPDF(sh.id); out.sheet = drawn.join('\n');
  } catch (e) { out.err = e.message; } finally { P.drawText = oD; }
  return out;
});
const flat = t => String(t || '').replace(/\s+/g, ' ');
const n = (t, re) => (flat(t).match(re) || []).length;
const R3 = /Accepted by Ann Reed, MD on \d{1,2} [A-Z][a-z]{2} \d{4}: Doors replaced in the spring refit/g, R1 = /Accepted by Jo Client, Director on \d{1,2} [A-Z][a-z]{2} \d{4}: Bay is being demolished in spring/g;
R.ok(!paper.err, 'the pdf-lib documents build (' + (paper.err || 'ok') + ')');
for (const k of ['profile', 'pathway', 'kept', 'feedback']) {
  R.ok(!/^ERR/.test(paper[k] || '') && n(paper[k], R3) === 1 && n(paper[k], R1) === 1 && /risk accepted by the client/i.test(flat(paper[k])),
    k + ' report: each acceptance printed once, under its own risk (' + (/^ERR/.test(paper[k] || '') ? paper[k] : (n(paper[k], R3) + '/' + n(paper[k], R1))) + ')');
}
R.ok(n(paper.plan, R1) === 1 && n(paper.plan, /RISK ACCEPTED BY THE CLIENT/g) <= 2, 'execution plan PDF: the acceptance under the risk head (' + n(paper.plan, R1) + ')');
R.ok(n(paper.sheet, R1) === 1 && n(paper.sheet, /RISK ACCEPTED BY THE CLIENT/g) === 1, 'risk action sheet: on the page of the risk with an acceptance and work still open, and not on the other (' + n(paper.sheet, /RISK ACCEPTED BY THE CLIENT/g) + ' / ' + paper.sheetItems + ')');

// ── the register: a whole-risk acceptance saved before the reason was, and one saved now ──
const reg = await page.evaluate(() => {
  S.riskProfile.find(r => r.id === 'r4').actions.push({ id: 'old1', desc: 'Risk accepted with current controls: Fleet replaced last year', owner: 'Ann Reed', status: 'Accepted', acceptedBy: 'Ann Reed', acceptDate: '2026-06-01' });
  const J = window.jspdf.jsPDF.API, oS = J.save; let said = '';
  const shown = pdf => { const o = []; const re = /\(((?:\\.|[^\\)])*)\)\s*Tj/g; let m; while ((m = re.exec(pdf))) o.push(m[1].replace(/\\([()\\])/g, '$1')); return o.join('\n'); };
  J.save = function () { said = shown(this.output()); return this; };
  try { buildRiskAcceptanceRegisterPDF(); } finally { J.save = oS; }
  return { pdf: said, why: _acceptWhy(S.riskProfile.find(r => r.id === 'r4').actions.find(a => a.id === 'old1')) };
});
R.ok(reg.why === 'Fleet replaced last year' && /Fleet replaced last year/.test(flat(reg.pdf).replace(/Risk accepted with current controls: Fleet replaced last year/, '')), 'an acceptance recorded before the reason was saved prints its reason in the register, not "not recorded"');
R.ok(/Doors replaced in the spring refit/.test(flat(reg.pdf)) && !/not recorded/.test(flat(reg.pdf)), 'the register PDF has no "not recorded" for whole-risk acceptances');

// ── old data: no notes field, no acceptances ──
await seed(page, { riskProfile: [{ id: 'o1', activity: 'Old risk', likelihood: '2', severity: '3', actions: [{ id: 'o1a', desc: 'Old action', status: 'In progress', owner: 'X', due: day(9) }] }] }, 'cockpit');
const old = await page.evaluate(() => { const r = S.riskProfile[0]; _gotoRisk('o1'); _riskDetailTab('actions'); renderTriage(); return { notes: _remOpen(r).length, acc: _riskAccLines(r).length, k: _riskHold(r).k, field: 'remNotes' in r, tri: document.getElementById('triageNotes').innerText }; });
R.ok(old.notes === 0 && old.acc === 0 && old.k === 'working' && !old.field && /No open notes on any risk\./.test(old.tri), 'a record with no notes and no acceptances behaves as before (' + JSON.stringify(old).slice(0, 120) + ')');

await R.done(browser, errors);
