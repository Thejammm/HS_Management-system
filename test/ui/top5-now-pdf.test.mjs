// ══════════════════════════════════════════════════════════════
//  The Top 5 PDF is the Top 5 on the screen (Simon, 16 December 2026: "the
//  top five sheet is still not correctly pulling the right data as you can
//  see the pdf report is different to the top five in the ui"). The Top 5
//  action sheets list opened with the newest saved sheet, the record of an
//  earlier meeting, and its PDF printed the risks it was made with. Now the
//  list opens with the Top 5 now - the five ticked on the Risk ladder - and
//  Download the Top 5 now prints them, made as the meeting's Send makes its
//  record, recording nothing. A kept sheet that does not hold the Top 5 now
//  says so. Followed in Simon's order: a meeting sent, the ticks moved on,
//  the list opened, the PDF downloaded, the meeting opened and sent.
//  Run: npm run test:ui
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Top 5 - the PDF is the Top 5 on the screen');
const { browser, page, errors } = await openApp();

const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const r = (id, activity, l, s) => ({ id, activity, likelihood: String(l), severity: String(s), targetL: '1', targetS: String(s),
  actions: [{ id: id + '1', desc: 'First action on ' + activity, owner: 'Jo', due: day(20), status: 'Not started' },
            { id: id + '2', desc: 'Second action on ' + activity, owner: 'Sam', due: day(40), status: 'Not started' }] });
await seed(page, { company: { legalName: 'Example Architects Group Ltd' }, riskProfile: [
  r('a', 'Asbestos on intrusive surveys', 5, 5), r('b', 'Fall through a fragile roof', 4, 5), r('c', 'Fire at the studio', 4, 4),
  r('d', 'Driving for work', 3, 5), r('e', 'Lone working', 3, 4), r('f', 'Manual handling', 3, 3), r('g', 'Display screens', 2, 4),
  r('h', 'Slips and trips', 2, 3), r('i', 'Stress at work', 2, 2), r('j', 'Visitors on site', 1, 3),
] }, 'cockpit');
await wait(page, 300);

// the PDF builder is watched, not replaced: every Top 5 PDF made is the real one, and the record it was made from is kept
const watch = () => page.evaluate(() => {
  window.__made = []; window.__saved = []; window.__links = [];
  const real = _buildSheetAsReportPDF;
  window._buildSheetAsReportPDF = async s => { const bytes = await real(s); window.__made.push({ s: JSON.parse(JSON.stringify(s)), bytes }); return bytes; };
  window._sltSaveBlob = (b, n) => window.__saved.push({ b, n });
  window._sltOpenLink = u => window.__links.push(u);
  window.__refs = s => (s.items || []).map(it => { const x = _execRiskOf({ ref: it.ref }); return x ? x.id : '?'; });
  window.__pages = async bytes => (await PDFLib.PDFDocument.load(bytes)).getPageCount();
});
await watch();

// ── 1. last month's meeting: five ticked, the meeting held and sent ──
const m1 = await page.evaluate(async () => {
  delete S.actionSheets;
  ['a', 'b', 'c', 'd', 'e'].forEach(id => toggleRiskTop5(id));
  openLiveTop5(); await new Promise(x => setTimeout(x, 150));
  const past = new Date(); past.setDate(past.getDate() - 35); const md = past.toISOString().slice(0, 10);
  t5MeetDate(md);
  await t5Send(); await new Promise(x => setTimeout(x, 150));
  closeLiveTop5();
  const s = _asList('top5').slice(-1)[0];
  return { n: _asList('top5').length, meeting: s && s.meetingDate, md, refs: s ? __refs(s) : [] };
});
R.ok(m1.n === 1 && m1.meeting === m1.md && m1.refs.join(',') === 'a,b,c,d,e', 'the setup: last month\'s meeting is sent and kept as sheet 1, with its five (' + m1.refs.join(',') + ')');

// ── 2. the ticks move on: two off, two on, ticked out of the ladder's order ──
const ticks = await page.evaluate(() => {
  ['a', 'e'].forEach(id => toggleRiskTop5(id));       // taken off
  ['j', 'g'].forEach(id => toggleRiskTop5(id));       // ticked, the lower one first
  return _top5Risks().map(x => x.id);
});
R.ok(ticks.join(',') === 'b,c,d,g,j', 'the Top 5 is now b, c, d, g, j, in the ladder\'s order (' + ticks.join(',') + ')');

// ── 3. the Top 5 action sheets: the Top 5 now first, the old sheet as a record ──
const ov = await page.evaluate(async () => {
  openActionSheets('top5'); await new Promise(x => setTimeout(x, 200));
  const body = document.querySelector('#asOv .slt-body'), now = document.querySelector('#asOv .as-now');
  const first = body && body.querySelector('section, .slt-sec, .as-sheet');
  const lis = now ? [...now.querySelectorAll('.as-now-l li')].map(li => li.textContent) : [];
  const recs = [...document.querySelectorAll('#asOv .as-rec')].map(x => x.textContent);
  const btn = now && [...now.querySelectorAll('button')].find(b => /Download the Top 5 now/.test(b.textContent));
  const ordered = _top5Risks().map(x => x.activity);
  return { has: !!now, first: first === now, lis, ordered, recs, btn: !!btn, oc: btn ? btn.getAttribute('onclick') : '',
    txt: now ? now.innerText : '', meet: !!(now && [...now.querySelectorAll('button')].find(b => /Open the Top 5 meeting/.test(b.textContent))) };
});
R.ok(ov.has && ov.first, 'the Top 5 action sheets open with The Top 5 now, above the sheets already made');
R.ok(ov.lis.length === 5 && ov.lis.every((t, i) => t.indexOf(ov.ordered[i]) >= 0), 'it lists the five ticked now, in the ladder\'s order (' + ov.lis.map(t => t.slice(0, 18)).join(' / ') + ')');
R.ok(!/Asbestos|Lone working/.test(ov.lis.join('|')), 'the two taken off are not on it');
R.ok(ov.btn && ov.oc === 't5NowPdf()' && ov.meet, 'with Download the Top 5 now and Open the Top 5 meeting');
R.ok(ov.recs.length === 1 && /Not the Top 5 now/.test(ov.recs[0]) && /the record of that meeting/.test(ov.recs[0]), 'last month\'s sheet says it is not the Top 5 now, but the record of its meeting');
R.ok(/in the past, so it prints as an earlier meeting/.test(ov.txt) === false && /Meeting date: today/.test(ov.txt), 'with no meeting date set yet, it says the PDF is dated today');

// ── 4. Download the Top 5 now: the PDF holds the five on the screen, and nothing is recorded ──
const dl = await page.evaluate(async () => {
  const before = JSON.stringify(_asList('top5')); __made.length = 0; __saved.length = 0;
  const btn = [...document.querySelectorAll('#asOv .as-now button')].find(b => /Download the Top 5 now/.test(b.textContent));
  btn.click(); await new Promise(x => setTimeout(x, 1500));
  const m = __made.slice(-1)[0];
  return { made: __made.length, saved: __saved.map(x => x.n), type: __saved[0] && __saved[0].b.type, refs: m ? __refs(m.s) : [], no: m && m.s.no,
    pages: m ? await __pages(m.bytes) : 0, same: JSON.stringify(_asList('top5')) === before, n: _asList('top5').length,
    toast: (document.querySelector('#toast') || {}).textContent || '' };
});
R.ok(dl.made === 1 && dl.saved.length === 1 && dl.type === 'application/pdf' && /top-5-action-sheet-2-/.test(dl.saved[0]), 'Download the Top 5 now saves one PDF, named as sheet 2 would be (' + dl.saved.join(',') + ')');
R.ok(dl.refs.join(',') === ticks.join(','), 'the PDF holds the five on the screen, in the same order (' + dl.refs.join(',') + ') - not last month\'s');
R.ok(dl.pages >= 1, 'a real PDF, set out as the Completed Actions report (' + dl.pages + ' pages)');
R.ok(dl.same && dl.n === 1, 'nothing is recorded: the sheets already made are as they were');

// ── 5. Open the Top 5 meeting: the same five ──
const mt = await page.evaluate(async () => {
  const btn = [...document.querySelectorAll('#asOv .as-now button')].find(b => /Open the Top 5 meeting/.test(b.textContent));
  btn.click(); await new Promise(x => setTimeout(x, 300));
  return { asOpen: !!(document.getElementById('asOv') && document.getElementById('asOv').style.display !== 'none' && document.body.contains(document.getElementById('asOv')) && document.getElementById('asOv').innerHTML.trim()),
    t5Open: !!document.getElementById('t5Ov'), refs: _t5W().items.map(it => { const x = _execRiskOf({ ref: it.ref }); return x ? x.id : '?'; }) };
});
R.ok(mt.t5Open, 'Open the Top 5 meeting opens the meeting page');
R.ok(mt.refs.join(',') === ticks.join(','), 'the meeting opens with the same five (' + mt.refs.join(',') + ')');

// ── 6. Send from the meeting: the record and its PDF are the ones downloaded ──
const sd = await page.evaluate(async () => {
  __made.length = 0; __saved.length = 0;
  await t5Send(); await new Promise(x => setTimeout(x, 300));
  const m = __made.slice(-1)[0], s = _asList('top5').slice(-1)[0];
  closeLiveTop5();
  return { n: _asList('top5').length, no: s.no, refs: __refs(s), pdfRefs: m ? __refs(m.s) : [], pages: m ? await __pages(m.bytes) : 0, saved: __saved.map(x => x.n) };
});
R.ok(sd.n === 2 && sd.no === 2, 'Send records the meeting as sheet 2');
R.ok(sd.refs.join(',') === dl.refs.join(',') && sd.pdfRefs.join(',') === dl.refs.join(','), 'the record and its PDF hold the five the download held (' + sd.refs.join(',') + ')');
R.ok(sd.pages === dl.pages && sd.saved.length === 1 && sd.saved[0] === dl.saved[0], 'the same pages and the same file name as the download (' + sd.pages + ' pages, ' + sd.saved[0] + ')');

// ── 7. the list again: sheet 2 is the Top 5 now, sheet 1 still the record of its meeting ──
const again = await page.evaluate(async () => {
  openActionSheets('top5'); await new Promise(x => setTimeout(x, 200));
  const cards = [...document.querySelectorAll('#asOv .slt-ih')].map(h => { const box = h.parentElement; return { no: (h.querySelector('.slt-n') || {}).textContent, rec: !!box.querySelector('.as-rec'), warn: !!box.querySelector('.as-ticks') }; });
  return { cards };
});
const c1 = again.cards.find(c => c.no === '1'), c2 = again.cards.find(c => c.no === '2');
R.ok(c2 && !c2.rec && !c2.warn, 'sheet 2, just sent, holds the Top 5 now: no note on it');
R.ok(c1 && c1.rec && !c1.warn, 'sheet 1 keeps its note, and never the draft\'s warning as well');

// ── 8. a meeting date left in the past: the box says so and puts it right ──
const pd = await page.evaluate(async () => {
  closeActionSheets();
  _t5W().meetingDate = '2026-01-15';
  openActionSheets('top5'); await new Promise(x => setTimeout(x, 200));
  const now = document.querySelector('#asOv .as-now'), txt = now.innerText;
  const fix = [...now.querySelectorAll('button')].find(b => /Set it to today/.test(b.textContent));
  if (fix) fix.click(); await new Promise(x => setTimeout(x, 200));
  const txt2 = document.querySelector('#asOv .as-now').innerText;
  return { txt, fix: !!fix, md: _t5W().meetingDate, today: _asToday(), txt2 };
});
R.ok(/15 Jan 2026/.test(pd.txt) && /in the past, so it prints as an earlier meeting/.test(pd.txt) && pd.fix, 'a meeting date in the past is shown, with Set it to today');
R.ok(pd.md === pd.today && !/in the past/.test(pd.txt2), 'Set it to today sets it, and the line says so');

// ── 9. read only: the Top 5 now shows and downloads, nothing to change ──
const ro = await page.evaluate(async () => {
  closeActionSheets(); _t5W().meetingDate = '2026-01-15';
  const keep = window._roLocked; window._roLocked = () => true; _t5RO = null;
  try {
    openActionSheets('top5'); await new Promise(x => setTimeout(x, 200));
    const now = document.querySelector('#asOv .as-now');
    const btns = now ? [...now.querySelectorAll('button')].map(b => b.textContent) : [];
    __made.length = 0; __saved.length = 0; const before = JSON.stringify(_asList('top5'));
    await t5NowPdf(); await new Promise(x => setTimeout(x, 300));
    const m = __made.slice(-1)[0];
    return { has: !!now, btns, saved: __saved.length, refs: m ? __refs(m.s) : [], same: JSON.stringify(_asList('top5')) === before };
  } finally { window._roLocked = keep; _t5RO = null; closeActionSheets(); }
});
R.ok(ro.has && ro.btns.some(t => /Download the Top 5 now/.test(t)) && !ro.btns.some(t => /Set it to today/.test(t)), 'read only: the Top 5 now shows with its download, and no Set it to today');
R.ok(ro.saved === 1 && ro.refs.join(',') === ticks.join(',') && ro.same, 'and its PDF is the five on the screen, with nothing recorded');

// ── 10. reload: the five, the sheets and the Top 5 now as they were ──
await page.evaluate(() => { _t5W().meetingDate = _asToday(); saveData(); });
await wait(page, 300);
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"', { timeout: 30000 });
await wait(page, 600);
await watch();
const rl = await page.evaluate(async () => {
  openActionSheets('top5'); await new Promise(x => setTimeout(x, 200));
  const lis = [...document.querySelectorAll('#asOv .as-now-l li')].map(li => li.textContent);
  const out = { ids: _top5Risks().map(x => x.id), n: _asList('top5').length, lis: lis.length, recs: document.querySelectorAll('#asOv .as-rec').length };
  closeActionSheets(); return out;
});
R.ok(rl.ids.join(',') === ticks.join(',') && rl.n === 2 && rl.lis === 5 && rl.recs === 1, 'after a reload: the same five, both sheets, the Top 5 now listed and sheet 1\'s note (' + JSON.stringify(rl) + ')');

// ── 11. nothing ticked: the box says so and offers no download ──
const none = await page.evaluate(async () => {
  _top5Risks().forEach(x => toggleRiskTop5(x.id));
  openActionSheets('top5'); await new Promise(x => setTimeout(x, 200));
  const now = document.querySelector('#asOv .as-now');
  const out = { txt: now ? now.innerText : '', dl: now ? !![...now.querySelectorAll('button')].find(b => /Download/.test(b.textContent)) : true };
  __saved.length = 0; await t5NowPdf(); out.saved = __saved.length;
  closeActionSheets(); return out;
});
R.ok(/Nothing on the Top 5 yet/.test(none.txt) && !none.dl && none.saved === 0, 'nothing ticked: Nothing on the Top 5 yet, and no PDF');

await R.done(browser, errors);
