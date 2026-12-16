// ══════════════════════════════════════════════════════════════
//  One Top 5 list (Simon, 16 December 2026: "nothing makes sense the top
//  five are different to the what comeup when the top 5 report is clicked
//  or pdf'ed"). The five are the risks he picks and they stay until he
//  changes them: no month, no top-up from the ranking, nothing taken off by
//  itself. One order, the ladder's, everywhere.
//  In the user's order, the build spec's fourteen checks: set once from the
//  last sheet -> the same five everywhere (ladder, cockpit, profile, plan
//  marks and banner, the meeting, the PDF, the board report) -> untick ->
//  tick on the profile -> a sixth refused -> off and on in the meeting ->
//  next month -> a rating change -> all actions done -> Send and reopen ->
//  three only -> reload after the changes -> read only -> the Risk Action
//  Sheet still by month -> first use with no data.
//  Run: npm run test:ui
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, openRegister, reporter } from './harness.mjs';
import { buildReport } from '../../public/reports/templates/index.js';

const R = reporter('Top 5 - one list, the same five everywhere');
const { browser, page, errors } = await openApp({ width: 1366, height: 900 });
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const act = (id, k = 'a') => ({ id: id + k, desc: 'Action ' + id + k, owner: 'Ann Reed', due: day(20), status: 'Not started', priority: 'High' });
const risk = (id, activity, l, s, more) => ({ id, activity, hazard: activity, likelihood: String(l), severity: String(s), targetL: '1', targetS: '1', controls: '', actions: [act(id)].concat(more || []) });
// highest first, so the ladder's order is r1 .. r8
const RISKS = () => [
  risk('r1', 'Collapse of a trench', 5, 5),
  risk('r2', 'Fall from a scaffold', 4, 5),
  risk('r3', 'Fire in the store', 4, 4, [act('r3', 'b')]),
  risk('r4', 'Work at height on roofs', 3, 5),
  risk('r5', 'Strike on a buried cable', 3, 4),
  risk('r6', 'Driving for work', 3, 3),
  risk('r7', 'Manual handling of kit', 2, 4),
  risk('r8', 'Slips on the stairs', 2, 3),
];
const COMPANY = { tradingName: 'Testing Client Ltd', slt: [{ name: 'Jo Fine', role: 'MD', email: 'jo@example.test' }], personnel: [] };
const list = () => page.evaluate(() => _top5Risks().map(r => r.id).join());
const watch = () => page.evaluate(() => {
  window.__toasts = []; if (!window.__keepToast) window.__keepToast = showToast;
  window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return window.__keepToast(m, ...a); };
  window.__saved = []; window.__links = []; window.__draw = [];
  window._sltSaveBlob = (blob, name) => { window.__saved.push({ blob, name }); };
  window._sltOpenLink = href => { window.__links.push(href); };
  if (!window.__drawHook) { window.__drawHook = true; const d = PDFLib.PDFPage.prototype.drawText; PDFLib.PDFPage.prototype.drawText = function (t, o) { (window.__draw = window.__draw || []).push(String(t)); return d.call(this, t, o); }; }
});
const toasts = () => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const reload = async () => {
  await page.reload({ waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"', { timeout: 30000 });
  await wait(page, 400); await watch();
};
// every screen that shows the Top 5, read off the screen itself
const everywhere = () => page.evaluate(() => {
  const idOf = s => (String(s || '').match(/'(r\d+)'/) || [])[1] || '';
  switchTab('ladder');
  const lad = [...document.querySelectorAll('#ladderContainer .ckl-t5 input:checked')].map(i => idOf(i.getAttribute('onchange')));
  const ladHead = ((document.querySelector('#ladderContainer .ckl-head') || {}).textContent || '').trim();
  switchTab('cockpit');
  const panel = [...document.querySelectorAll('.ckx-panel')].find(p => /Putting us at risk today/.test((p.querySelector('h4') || {}).innerText || ''));
  let cock = [], cockHead = '';
  if (panel) { const right = panel.querySelectorAll(':scope > div > div')[1]; if (right) { cockHead = right.firstElementChild.innerText.trim(); cock = [...right.querySelectorAll('button[onclick^="_gotoRisk"]')].map(b => idOf(b.getAttribute('onclick'))); } }
  switchTab('risk'); const sec = document.getElementById('wfRegister'); if (sec) sec.open = true; _macroExpandAll(true);
  const prof = [...document.querySelectorAll('table.rpt td.rpt-t5 input:checked')].map(i => idOf(i.getAttribute('onchange'))).sort();
  switchTab('execplan'); const was = _epDetail; if (!was) toggleEpDetail();
  const marks = [...document.querySelectorAll('#tab-execplan span[title^="This risk is on the Top 5"]')].length;
  const ticks = document.querySelectorAll('#tab-execplan input[onchange*="toggleTop5"]').length;
  const bh = [...document.querySelectorAll('#tab-execplan span')].find(s => /^Top 5: \d of 5 chosen$/.test(s.innerText.trim()));
  const banner = bh ? (bh.innerText.trim() + ' | ' + (bh.nextElementSibling ? bh.nextElementSibling.innerText.trim() : '')) : '';
  if (!was) toggleEpDetail();
  openLiveTop5();
  const live = _t5W().items.map(i => (_execRiskOf({ ref: i.ref }) || {}).id).join();
  const nav = [...document.querySelectorAll('#t5Ov .t5-nb')].length;
  const liveHead = ((document.querySelector('#t5Ov .slt-k') || {}).textContent || '').trim();
  closeLiveTop5();
  return { lad: lad.join(), ladHead, cock: cock.join(), cockHead, prof: prof.join(), marks, ticks, banner, live, nav, liveHead };
});
const same = (e, l, label) => {
  const sorted = l.split(',').filter(Boolean).sort().join();
  R.ok(e.lad === l, label + ': the ladder ticks, in the ladder order: ' + e.lad);
  R.ok(e.cock === l, label + ': the cockpit, in the same order: ' + e.cock);
  R.ok(e.prof === sorted, label + ': the risk profile ticks: ' + e.prof);
  R.ok(e.live === l, label + ': the meeting, in the same order: ' + e.live);
};
// Send the meeting and read the PDF's Priority bars back from what was drawn
const sendAndRead = () => page.evaluate(async () => {
  window.__draw = []; openLiveTop5(); await t5Send();
  const d = window.__draw.slice(), bars = [];
  d.forEach((t, i) => { const m = /^PRIORITY (\d+) OF (\d+)$/.exec(t); if (m && !bars.some(b => b.n === +m[1])) bars.push({ n: +m[1], of: +m[2], ref: d[i + 1] }); });
  const s = S.actionSheets.list.filter(x => x.kind === 'top5').sort((a, b) => b.no - a.no)[0];
  closeLiveTop5();
  return { bars, ids: s.items.map(it => (_execRiskOf({ ref: it.ref }) || {}).id).join(), no: s.no };
});

// ── the client as it is: risks with actions, and a Top 5 sheet sent a month ago ──
await seed(page, { riskProfile: RISKS(), company: COMPANY, actionPlan: [{ id: 'p1', desc: 'Order new signage', owner: 'Ann Reed', due: day(30), status: 'Not started' }] }, 'risk');
await page.evaluate(d => {
  delete S.actionSheets; const st = _asState();
  st.list.push({ id: 'as_last', kind: 'top5', no: 1, formV: 3, colsV: 2, createdAt: d + 'T10:00:00.000Z', issuedAt: d, meetingDate: d, firstIssue: '', returnedAt: '', returnedBy: '', file: '',
    items: ['r7', 'r3', 'r5', 'r4', 'r6'].map(id => { const ref = { t: 'risk', a: id, b: id + 'a' }; return { key: _asKey(ref), ref, desc: 'Action ' + id + 'a', risk: id, riskRef: '', band: 'High', owner: 'Ann Reed', due: '', rec: '', carriedFrom: 0, why: 'ladder', resp: { outcome: '', what: '', date: '', by: '' }, decision: '', decidedAt: '', dnote: '', acceptedBy: '' }; }), stickOpen: [] });
  try { localStorage.removeItem(_top5NoteKey()); } catch (e) {}
}, day(-30));
await watch();
const REF = await page.evaluate(() => Object.fromEntries((_riskRefsEnsure(), S.riskProfile).map(r => [r.id, _riskRefOf(r)])));
const SHORT = await page.evaluate(() => Object.fromEntries(S.riskProfile.map(r => [r.id, _riskShort(r)])));
const refs = l => l.split(',').map(id => String(REF[id] || '').toUpperCase()).join();

// ── 1. set once from the last sheet, and said once ──
{
  // saved before the one-off message shows: the record carries the list and nothing about the message
  const rec = await page.evaluate(() => { switchTab('ladder'); saveData(); const p = JSON.parse(localStorage.getItem('ahs:workplace-inspection:v3') || '{}'); const a = (p.S && p.S.actionSheets) || {}; return { list: (a.top5Risks || []).join(), keys: Object.keys(a).filter(k => /^top5/.test(k)).sort().join() }; });
  R.ok(rec.list === 'r3,r4,r5,r6,r7' && rec.keys === 'top5Risks,top5SeededAt', 'a save straight after the list is set carries the list and when it was set, and nothing about the message (' + rec.keys + ')');
  await wait(page, 1300);
  const tt = await toasts();
  R.ok(await list() === 'r3,r4,r5,r6,r7', 'the list is set from the last Top 5 sheet, in the ladder order: ' + await list());
  R.ok(tt.filter(x => /^Your Top 5 is now one list\. It has been set from your last Top 5 sheet\. Change it on the Risk ladder\.$/.test(x)).length === 1, 'the one-off message says so: ' + tt.join(' / '));
  await page.evaluate(() => { switchTab('cockpit'); switchTab('ladder'); switchTab('execplan'); }); await wait(page, 1300);
  R.ok(!(await toasts()).some(x => /now one list/.test(x)), 'and it is said once');
  await page.evaluate(() => saveData());
  await reload(); await wait(page, 1200);
  R.ok(await list() === 'r3,r4,r5,r6,r7', 'after a reload the list is the one saved');
  R.ok(!(await page.evaluate(() => document.body.innerText.includes('now one list'))), 'and the message does not come back');
}
// ── 2. the same five, in the same order, everywhere ──
{
  const e = await everywhere(), l = 'r3,r4,r5,r6,r7';
  same(e, l, 'five chosen');
  R.ok(e.ladHead === 'Top 5 · 5 of 5 chosen' && e.cockHead === 'Top 5: 5 of 5 chosen', 'the ladder and the cockpit count the list, with no month: ' + e.ladHead + ' / ' + e.cockHead);
  R.ok(e.marks === 6 && e.ticks === 0, 'the plan marks every open action on those risks (two on one risk) and has no tick box: ' + e.marks + ' marks, ' + e.ticks + ' boxes');
  R.ok(e.banner === 'Top 5: 5 of 5 chosen | ' + l.split(',').map(id => REF[id] + ' ' + SHORT[id]).join(' · '), 'the plan banner names the five in the ladder order: ' + e.banner);
  R.ok(e.liveHead.startsWith('Top 5 · ') && e.nav === 5, 'the meeting says Top 5, not this month\'s, with a tab a risk: ' + e.liveHead);
  const banner = await page.evaluate(() => { switchTab('execplan'); return document.getElementById('tab-execplan').innerText; });
  R.ok(!/Last month:/.test(banner), 'the banner no longer counts last month\'s delivered');
}
// ── 3. untick on the ladder: gone everywhere, its actions still on the plan ──
{
  await page.evaluate(() => switchTab('ladder'));
  await page.click('#ladderContainer .ckl-t5 input[onchange*="\'r5\'"]'); await wait(page, 300);
  const tt = await toasts(), e = await everywhere(), l = 'r3,r4,r6,r7';
  same(e, l, 'r5 unticked');
  R.ok(tt.some(x => x.includes(REF.r5) && /taken off the Top 5\. Its actions stay on the plan\./.test(x)), 'the untick says so: ' + tt[0]);
  R.ok(e.ladHead === 'Top 5 · 4 of 5 chosen' && e.cockHead === 'Top 5: 4 of 5 chosen' && e.banner.startsWith('Top 5: 4 of 5 chosen'), 'four chosen shows four, nothing filled in from the ranking');
  const plan = await page.evaluate(() => { switchTab('execplan'); return document.getElementById('tab-execplan').innerText; });
  R.ok(/Action r5a/.test(plan) && e.marks === 5, 'its action is still on the plan, without the mark: ' + e.marks);
  await reload();
  R.ok(await list() === l, 'after a reload it is still off: ' + await list());
}
// ── 4. a tick on the risk profile shows everywhere, in the ladder order ──
{
  await openRegister(page);
  await page.click('tr.rpt-row[onclick*="\'r8\'"] td.rpt-t5 input'); await wait(page, 300);
  const open = await page.evaluate(() => _riskModalOpen); await toasts();
  const e = await everywhere(), l = 'r3,r4,r6,r7,r8';
  R.ok(!open, 'the tick does not open the risk');
  same(e, l, 'r8 ticked on the profile');
  await reload();
  R.ok(await list() === l, 'after a reload it is still on');
}
// ── 5. a sixth is refused, and no stray tick is left ──
{
  await openRegister(page);
  await page.click('tr.rpt-row[onclick*="\'r1\'"] td.rpt-t5 input'); await wait(page, 300);
  const tt = await toasts();
  const box = await page.evaluate(() => document.querySelector('tr.rpt-row[onclick*="\'r1\'"] td.rpt-t5 input').checked);
  R.ok(tt.includes('Five are already on the Top 5. Take one off first.'), 'a sixth is refused in the spec\'s words: ' + tt.join(' / '));
  R.ok(box === false && await list() === 'r3,r4,r6,r7,r8', 'its box is unticked again and the list is unchanged');
  await page.evaluate(() => { switchTab('ladder'); }); await page.click('#ladderContainer .ckl-t5 input[onchange*="\'r2\'"]'); await wait(page, 300);
  const lad = await page.evaluate(() => document.querySelector('#ladderContainer .ckl-t5 input[onchange*="\'r2\'"]').checked);
  R.ok(!lad && (await toasts()).includes('Five are already on the Top 5. Take one off first.'), 'the same on the ladder');
}
// ── 6. in the meeting: take one off and add a suggestion; the ladder follows ──
{
  const t = await page.evaluate(() => {
    openLiveTop5(); const w = _t5W(); const i = w.items.findIndex(it => it.ref.a === 'r7'); t5Go(i);
    document.querySelector('#t5Ov .t5-off').click();
    const strip = [...document.querySelectorAll('#t5Ov .t5-strip')].map(s => s.innerText);
    const add = [...document.querySelectorAll('#t5Ov .t5-strip-add button')].find(b => /t5AddRisk/.test(b.getAttribute('onclick') || '') && /r1/.test(b.getAttribute('onclick') || ''));
    const o = { strip, hadAdd: !!add };
    if (add) add.click();
    o.items = _t5W().items.map(it => it.ref.a).join(); o.why = _t5WhyOf(_t5W().items.find(it => it.ref.a === 'r1') || {});
    closeLiveTop5(); return o;
  });
  const tt = await toasts();
  R.ok(t.strip.some(s => /^Suggested \(\d+\):/.test(s)) && !t.strip.some(s => /for this month/.test(s)), 'with room, the meeting offers "Suggested", not "Suggested for this month": ' + t.strip.find(s => /Suggested/.test(s)));
  R.ok(!t.strip.some(s => /Ticked on the risk ladder for this month/.test(s)), 'the old month-tick strip has gone');
  R.ok(tt.some(x => x.includes(REF.r7) && /taken off the Top 5/.test(x)), 'taking a risk off the sheet takes it off the Top 5: ' + tt[0]);
  R.ok(t.hadAdd && t.items === 'r1,r3,r4,r6,r8', 'Add puts the suggestion on, in the ladder order: ' + t.items);
  R.ok(t.why.length > 0, 'the added line keeps its reason: ' + t.why);
  const e = await everywhere();
  same(e, 'r1,r3,r4,r6,r8', 'after the meeting');
  await reload();
  R.ok(await list() === 'r1,r3,r4,r6,r8', 'after a reload the meeting\'s change holds');
}
// ── 7. next month: the list is unchanged ──
{
  const t = await page.evaluate(() => {
    const RD = Date, shift = 40 * 864e5; window.__RD = RD;
    class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } }
    window.Date = FD;
    const month = _top5Month(), ids = _top5Risks().map(r => r.id).join();
    switchTab('ladder'); const head = document.querySelector('#ladderContainer .ckl-head').textContent.trim();
    openLiveTop5(); const live = _t5W().items.map(it => it.ref.a).join(); closeLiveTop5();
    window.Date = RD; return { month, ids, head, live };
  });
  R.ok(t.month > new Date().toISOString().slice(0, 7), 'the clock is in the next month: ' + t.month);
  R.ok(t.ids === 'r1,r3,r4,r6,r8' && t.head === 'Top 5 · 5 of 5 chosen' && t.live === t.ids, 'the list, the ladder and the meeting are unchanged: ' + t.ids);
}
// ── 8. a rating change reorders only; a new highest risk is a suggestion, unticked ──
{
  await page.evaluate(() => { switchTab('ladder'); updateRiskField('r1', 'likelihood', '1'); updateRiskField('r1', 'severity', '2'); updateRiskField('r7', 'likelihood', '5'); updateRiskField('r7', 'severity', '5'); saveData(); switchTab('ladder'); });
  await wait(page, 300);
  const t = await page.evaluate(() => {
    const sug = [...document.querySelectorAll('#ladderContainer div')].find(d => d.firstElementChild && /^Suggested five/i.test(d.firstElementChild.innerText || ''));
    const first = sug ? sug.querySelector('input[type=checkbox]') : null;
    return { list: _top5Risks().map(r => r.id).join(), stored: S.actionSheets.top5Risks.join(), sub: sug ? sug.firstElementChild.innerText : '', first: first ? first.getAttribute('onchange') : '', on: first ? first.checked : null };
  });
  const e = await everywhere();
  R.ok(t.list === 'r3,r4,r6,r8,r1', 'the same five, reordered by the new rating: ' + t.list);
  R.ok(t.stored === t.list, 'saved in the ladder order too, for the board report: ' + t.stored);
  same(e, 'r3,r4,r6,r8,r1', 'after the rating change');
  R.ok(/The five highest current risks\. Not on the Top 5 until ticked\./.test(t.sub), 'Suggested five says it is only a suggestion: ' + t.sub.replace(/\s+/g, ' '));
  R.ok(/'r7'/.test(t.first) && t.on === false, 'the new highest risk heads the suggested five, unticked: ' + t.first);
}
// ── 9. every action done: the risk stays, and says so ──
{
  await page.evaluate(d => { const a = S.riskProfile.find(r => r.id === 'r6').actions[0]; a.status = 'Complete'; a.completedDate = d; saveData(); switchTab('ladder'); }, day(0));
  const t = await page.evaluate(() => {
    const row = [...document.querySelectorAll('#ladderContainer .ckl-line')].find(l => l.querySelector('.ckl-t5 input[onchange*="\'r6\'"]'));
    openLiveTop5(); const w = _t5W(), i = w.items.findIndex(it => it.ref.a === 'r6'); t5Go(i);
    const page5 = document.querySelector('#t5Ov .t5-page'), o = { list: _top5Risks().map(r => r.id).join(), row: row ? row.innerText : '', strip: page5 ? (page5.querySelector('.t5-strip-done') || {}).innerText || '' : '', done: !!document.getElementById('t5r-r6a') };
    closeLiveTop5(); return o;
  });
  R.ok(t.list === 'r3,r4,r6,r8,r1', 'nothing comes off by itself: ' + t.list);
  R.ok(/All actions done\. Take it off the Top 5 when you are ready\./.test(t.row), 'the ladder says all its actions are done');
  R.ok(t.strip === 'All actions done. Take it off the Top 5 when you are ready.' && t.done, 'its page in the meeting says so and shows the work done');
}
// ── 10. Send: the PDF prints the list in the ladder order; the next meeting opens with the same list ──
{
  const t = await sendAndRead();
  const l = 'r3,r4,r6,r8,r1';
  R.ok(t.ids === l, 'the sheet as sent holds the list in the ladder order: ' + t.ids);
  R.ok(t.bars.length === 5 && t.bars.every((b, i) => b.n === i + 1 && b.of === 5), 'the PDF has Priority 1 of 5 to 5 of 5: ' + t.bars.map(b => b.n + '/' + b.of).join(' '));
  R.ok(t.bars.map(b => b.ref).join() === refs(l), 'each bar names the risk in the ladder order: ' + t.bars.map(b => b.ref).join());
  const again = await page.evaluate(() => { openLiveTop5(); const o = _t5W().items.map(it => it.ref.a).join(); closeLiveTop5(); return o; });
  R.ok(again === l && await list() === l, 'reopened, the meeting holds the same list: ' + again);
  const marks = await page.evaluate(() => S.riskProfile.reduce((n, r) => n + (r.actions || []).filter(a => a.top5 && a.top5 === _top5Month()).length, 0));
  R.ok(marks === 0, 'Send writes no month marks on the actions');
}
// ── 11. three only: three everywhere, and the PDF says of 3 ──
{
  await page.evaluate(() => switchTab('ladder'));
  for (const id of ['r8', 'r1']) { await page.click('#ladderContainer .ckl-t5 input[onchange*="\'' + id + '\'"]'); await wait(page, 300); }
  await toasts();
  const e = await everywhere(), l = 'r3,r4,r6';
  same(e, l, 'three chosen');
  R.ok(e.ladHead === 'Top 5 · 3 of 5 chosen' && e.cockHead === 'Top 5: 3 of 5 chosen' && e.banner.startsWith('Top 5: 3 of 5 chosen') && e.nav === 3, 'three chosen says 3 of 5 and shows three, no filler: ' + e.ladHead);
  const t = await sendAndRead();
  R.ok(t.ids === l && t.bars.length === 3 && t.bars.every((b, i) => b.n === i + 1 && b.of === 3), 'the PDF says Priority 1 of 3 to 3 of 3: ' + t.bars.map(b => b.n + '/' + b.of).join(' '));
  await reload();
  R.ok(await list() === l, 'after a reload, still three');
}
// ── the board report and the briefing read the same list ──
{
  await page.evaluate(() => saveData());
  const st = await page.evaluate(() => JSON.parse(JSON.stringify(S)));
  const rep = buildReport(st, 'board-report', { tenant: { name: 'Testing Client Ltd' } });
  const blocks = (rep.pages || []).flatMap(p => p.blocks || []);
  const twin = blocks.find(b => b && b.type === 'twinPanels');
  const tbl = blocks.find(b => b && b.type === 'dataTable' && /^Top 5 priorities/.test(b.title || ''));
  const names = 'r3,r4,r6'.split(',').map(id => RISKS().find(r => r.id === id).activity);
  R.ok(twin && twin.right.title === 'Top 5: 3 of 5 chosen' && twin.right.rows.map(r => r.name).join() === names.join(), 'the board report\'s Top 5 panel is the list, in the ladder order: ' + (twin ? twin.right.title + ' - ' + twin.right.rows.map(r => r.name).join() : 'none'));
  R.ok(tbl && tbl.rows.length === 2 && tbl.rows.map(r => r[1]).join() === names.filter(n => n !== 'Driving for work').join(), 'its priorities table lists the open action on each, the done risk has nothing left to list: ' + (tbl ? tbl.rows.map(r => r[1]).join() : 'none'));
  const brief = buildReport(st, 'board-briefing', { tenant: { name: 'Testing Client Ltd' } });
  const pb = (brief.pages || []).flatMap(p => p.blocks || []).find(b => b && b.type === 'dataTable' && /^Priorities - the five/.test(b.title || ''));
  R.ok(pb && pb.rows.length === 2 && /Action r3a|Action r3b/.test(pb.rows[0][0]) && /Action r4a/.test(pb.rows[1][0]), 'the briefing\'s priorities are the same: ' + (pb ? pb.rows.map(r => r[0]).join(' / ') : 'none'));
}
// ── 13. read only: the marks show, nothing to press, nothing changes ──
{
  const t = await page.evaluate(() => {
    const keep = window._roLocked; window._roLocked = () => true;
    switchTab('ladder'); const lad = { boxes: document.querySelectorAll('#ladderContainer .ckl-t5 input').length, marks: [...document.querySelectorAll('#ladderContainer .ckl-t5')].filter(c => c.innerText.includes('✓')).length };
    switchTab('risk'); { const sec = document.getElementById('wfRegister'); if (sec) sec.open = true; } _macroExpandAll(true); const reg = { boxes: document.querySelectorAll('table.rpt td.rpt-t5 input').length, marks: [...document.querySelectorAll('table.rpt td.rpt-t5')].filter(c => c.innerText.includes('✓')).length };
    switchTab('execplan'); const wasD = _epDetail; if (!wasD) { _epDetail = true; renderExecPlan(); }
    const pm = document.querySelectorAll('#tab-execplan span[title^="This risk is on the Top 5"]').length;
    if (!wasD) { _epDetail = false; renderExecPlan(); }
    const before = _top5Risks().map(r => r.id).join(); toggleRiskTop5('r2'); const added = top5Add('r2'); const removed = top5Remove('r3');
    openLiveTop5(); const live = _t5W().items.map(it => it.ref.a).join(); const offBtn = document.querySelectorAll('#t5Ov .t5-off').length; closeLiveTop5();
    const after = _top5Risks().map(r => r.id).join();
    window._roLocked = keep; switchTab('ladder');
    return { lad, reg, pm, before, after, added, removed, live, offBtn };
  });
  R.ok(t.lad.boxes === 0 && t.lad.marks === 3 && t.reg.boxes === 0 && t.reg.marks === 3, 'read only, the ladder and the profile show the three marks and no boxes: ' + JSON.stringify([t.lad, t.reg]));
  R.ok(t.pm === 3, 'the plan still marks the open actions on them: ' + t.pm);
  R.ok(t.added === false && t.removed === false && t.before === t.after && t.after === 'r3,r4,r6', 'no tick, add or take-off gets through: ' + t.after);
  R.ok(t.live === 'r3,r4,r6' && t.offBtn === 0, 'the meeting shows the list, with nothing to press');
  await toasts();
}
// ── 14. the Risk Action Sheet still runs by the month, apart from the Top 5 ──
{
  const t = await page.evaluate(() => {
    toggleRiskSheet('r2'); const r = S.riskProfile.find(x => x.id === 'r2');
    const o = { sheet: r.sheet, month: _top5Month(), on: _sheetRisks().map(z => z.id).includes('r2'), list: _top5Risks().map(x => x.id).join() };
    toggleRiskSheet('r2'); o.off = !_sheetRisks().map(z => z.id).includes('r2'); return o;
  });
  R.ok(t.sheet === t.month && t.on && t.off, 'the Sheet tick still marks the month and comes off again');
  R.ok(t.list === 'r3,r4,r6', 'and it leaves the Top 5 alone: ' + t.list);
  await toasts();
}
// ── risks but no sheet ever sent: the list starts empty, never from the ranking ──
{
  await seed(page, { riskProfile: RISKS(), company: COMPANY }, 'risk');
  const t = await page.evaluate(() => { delete S.actionSheets; switchTab('ladder'); const head = document.querySelector('#ladderContainer .ckl-head').textContent.trim();
    openLiveTop5(); const o = { list: _top5Risks().length, head, items: _t5W().items.length, sug: [...document.querySelectorAll('#t5Ov .t5-strip')].some(s => /^Suggested \(/.test(s.innerText)) }; closeLiveTop5(); return o; });
  R.ok(t.list === 0 && t.items === 0 && t.head === 'Top 5 · 0 of 5 chosen', 'with no sheet sent, nothing is chosen for you: ' + JSON.stringify(t));
  R.ok(t.sug, 'the meeting offers suggestions to add');
  const tt = await toasts();
  R.ok(!tt.some(x => /now one list/.test(x)), 'and there is no message about a last sheet');
}
// ── first use: no risks, nothing breaks ──
{
  await seed(page, { riskProfile: [], company: { tradingName: 'Testing Client Ltd', slt: [], personnel: [] } }, 'cockpit');
  const t = await page.evaluate(() => { delete S.actionSheets; switchTab('ladder'); switchTab('cockpit'); switchTab('execplan'); openLiveTop5(); const o = { list: _top5Risks().length, items: _t5W().items.length }; closeLiveTop5(); return o; });
  R.ok(t.list === 0 && t.items === 0, 'with no risks the list is empty and the meeting opens empty');
}

await R.done(browser, errors);
