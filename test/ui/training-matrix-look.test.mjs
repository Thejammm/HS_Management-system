// ══════════════════════════════════════════════════════════════
//  The training matrix, slim (Simon, 16 December 2026: "the rows are
//  regularised no in bubbles and look slim with a 10 row limit please this
//  needs to be seen but it is not the star of the page"). In the user's order:
//  People and training -> Training matrix -> 26 people with long
//  qualifications and experience -> flat ruled rows, every row one height, no
//  bubbles, each entry on one line with all of it on hover -> the first 10
//  then Show all 26 -> an edit keeps it open -> Show the first 10 -> a tab of
//  dates: expired, within 60 days, in date, as the sign-off register marks
//  them, no red -> read only -> print shows every row -> reload -> no data.
//  Made-up people only. Run: node test/ui/training-matrix-look.test.mjs
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Training matrix - slim ruled rows, the first 10 then Show all');
const { browser, page, errors } = await openApp({ width: 1366, height: 768 });
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const LONG = 'BA (Hons) Architecture, Bachelor of Architecture, Post Graduate Diploma in Architectural Practice, Post Graduate Diploma in Management, Level 3 Award in Introduction to Domestic Retrofit, Registered with the Architects Registration Board';
const FIRST = ['Amy', 'Ben', 'Cara', 'Dan', 'Eve', 'Finn', 'Gail', 'Hugh', 'Isla', 'Jack', 'Kim', 'Liam', 'Mia', 'Ned', 'Olga', 'Pete', 'Quin', 'Rosa', 'Sam', 'Tara', 'Umar', 'Vera', 'Will', 'Xena', 'Yusuf', 'Zoe'];
const people = FIRST.map((f, i) => ({ id: 'q' + i, sheet: 'Qualifications Experience', row: i + 2, group: 'staff', status: 'active', lastName: 'Tester' + String.fromCharCode(65 + i), firstName: f, badge: '', job: '',
  cells: i === 2 ? {} : { Qualifications: { type: 'text', v: i === 7 ? LONG : 'GCSEs, Level 3 Certificate in Domestic Energy Assessment' }, Experience: { type: 'text', v: i === 7 ? ('A chartered architect with over 30 years of experience. ' + LONG) : 'Over 10 years in the building industry.' } } }));
const dates = [
  { id: 'd1', lastName: 'Datesley', firstName: 'Ann', cells: { 'Fire Warden': { type: 'date', v: day(-20) }, 'First Aid at Work': { type: 'date', v: day(30) }, 'Asbestos Awareness Training (annual refresher)': { type: 'date', v: day(300) } } },
  { id: 'd2', lastName: 'Datesley', firstName: 'Bob', cells: { 'Fire Warden': { type: 'text', v: 'Not done' }, 'First Aid at Work': { type: 'text', v: 'N/A' }, 'Asbestos Awareness Training (annual refresher)': { type: 'text', v: 'Trainer' } } },
  { id: 'd3', lastName: 'Datesley', firstName: 'Cat', cells: { 'Fire Warden': { type: 'text', v: 'No end date' } } }].map((p, i) => Object.assign({ sheet: 'Courses', row: i + 2, group: 'staff', status: 'active', badge: '', job: '' }, p));
const TRAINING = () => ({ filename: 'matrix.xlsx', sheets: [
  { name: 'Qualifications Experience', group: 'staff', status: 'active', courses: [{ name: 'Qualifications', col: 3 }, { name: 'Experience', col: 4 }] },
  { name: 'Courses', group: 'staff', status: 'active', courses: [{ name: 'Fire Warden', col: 3 }, { name: 'First Aid at Work', col: 4 }, { name: 'Asbestos Awareness Training (annual refresher)', col: 5 }] }],
  people: people.concat(dates) });
await seed(page, { company: { tradingName: 'Testing Client Ltd' }, trainingData: TRAINING() }, 'monitoring:training');
const open = async () => { await page.evaluate(() => { Auth.user = () => ({ id: 'c1', name: 'AHS consultant', role: 'consultant' }); applyViewMode(); switchTab('monitoring:training'); renderMonitoring(); }); await wait(page, 300); };
await open();
const sec = (n) => page.evaluate((n) => { const s = [...document.querySelectorAll('#trnMatrixCard .trn-sec')][n]; if (!s) return null;
  const rows = [...s.querySelectorAll('tbody tr')], vis = rows.filter(r => r.offsetParent !== null);
  return { head: s.querySelector('.trn-sech').innerText, rows: rows.length, shown: vis.length, heights: [...new Set(vis.map(r => Math.round(r.getBoundingClientRect().height)))], more: (s.querySelector('.trn-more') || {}).innerText || '' }; }, n);

// ── 1. flat ruled rows of one height, no bubbles ──
{
  const s = await sec(0);
  R.ok(/^QUALIFICATIONS EXPERIENCE \(26\)$/i.test(s.head.trim()), 'the tab heads its table: ' + s.head);
  R.ok(s.heights.length === 1 && s.heights[0] >= 28 && s.heights[0] <= 32, 'every row is the same slim height, long entries and empty ones alike: ' + s.heights.join(','));
  const b = await page.evaluate(() => { const els = [...document.querySelectorAll('#trnMatrixCard .trn-mx tbody *')];
    return { round: els.filter(e => parseFloat(getComputedStyle(e).borderRadius) > 0 && !e.matches('button, button *')).length,
      painted: [...document.querySelectorAll('#trnMatrixCard .trn-mx tbody span')].filter(e => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').length }; });
  R.ok(b.round === 0 && b.painted === 0, 'no bubbles: nothing rounded, no entry painted on a coloured pill (' + b.round + ' rounded, ' + b.painted + ' painted)');
  const t = await page.evaluate((LONG) => { const td = [...document.querySelectorAll('#trnMatrixCard td')].find(x => x.title.indexOf(LONG) >= 0); const sp = td && td.querySelector('.trn-cv');
    return td ? { title: td.title, cut: sp.scrollWidth > sp.clientWidth, ell: getComputedStyle(sp).textOverflow, w: Math.round(td.getBoundingClientRect().width) } : null; }, LONG);
  R.ok(t && t.cut && t.ell === 'ellipsis' && t.w <= 330 && /^Qualifications - BA \(Hons\)/.test(t.title), 'a long entry sits on one line, cut short with "…", the whole of it on hover (' + (t && t.w) + 'px wide)');
  const nm = await page.evaluate(() => getComputedStyle(document.querySelector('#trnMatrixCard td.trn-nm')).position);
  R.ok(nm === 'sticky', 'the name stays in view when the table scrolls sideways');
}
// ── 2. the first 10, then Show all ──
{
  let s = await sec(0);
  R.ok(s.rows === 26 && s.shown === 10 && /^The first 10 of 26 shown · Show all 26$/.test(s.more.trim()), '26 people: the first 10 show, then "' + s.more.trim() + '"');
  const names = await page.evaluate(() => [...document.querySelectorAll('#trnMatrixCard .trn-sec')][0].querySelectorAll('tbody tr')[0].innerText.split('\t')[0].trim());
  R.ok(names === 'TesterA, Amy', 'in name order, as before: ' + names);
  await page.evaluate(() => [...document.querySelectorAll('#trnMatrixCard .trn-morebtn')][0].click()); await wait(page, 300);
  s = await sec(0);
  R.ok(s.shown === 26 && /^All 26 shown · Show the first 10$/.test(s.more.trim()), 'Show all shows all 26: "' + s.more.trim() + '"');
  await page.evaluate(() => { const p = _trainingData().people.find(x => x.firstName === 'Dan'); p.cells.Experience = { type: 'text', v: 'Edited in the app' }; saveData(); renderMonitoring(); }); await wait(page, 300);
  s = await sec(0);
  R.ok(s.shown === 26 && (await page.evaluate(() => /Edited in the app/.test(document.getElementById('trnMatrixCard').innerText))), 'an edit redraws the matrix and it stays open at all 26');
  await page.evaluate(() => [...document.querySelectorAll('#trnMatrixCard .trn-morebtn')][0].click()); await wait(page, 300);
  s = await sec(0);
  R.ok(s.shown === 10 && /Show all 26/.test(s.more), 'Show the first 10 folds it back');
  const s2 = await sec(1);
  R.ok(s2.rows === 3 && s2.shown === 3 && s2.more === '', 'a tab of 10 or fewer shows them all, with no Show all line');
}
// ── 3. dates, as the sign-off register marks them, no red ──
{
  const c = await page.evaluate(() => { const s = [...document.querySelectorAll('#trnMatrixCard .trn-sec')][1];
    const cell = (who, k) => { const tr = [...s.querySelectorAll('tbody tr')].find(r => r.innerText.indexOf(who) === 0); const td = tr.querySelectorAll('td')[k + 1]; const cs = getComputedStyle(td);
      return { cls: td.className.replace(/\s*trn-ed/, ''), txt: td.innerText.trim(), fg: cs.color, bg: cs.backgroundColor, fw: cs.fontWeight }; };
    return { exp: cell('Datesley, Ann', 0), soon: cell('Datesley, Ann', 1), ok: cell('Datesley, Ann', 2), nd: cell('Datesley, Bob', 0), na: cell('Datesley, Bob', 1), tr: cell('Datesley, Bob', 2), ne: cell('Datesley, Cat', 0), none: cell('Datesley, Cat', 1),
      heads: [...s.querySelectorAll('thead th')].map(h => h.title || h.innerText) }; });
  R.ok(c.exp.cls === 'trn-v-exp' && c.exp.fg === 'rgb(180, 83, 9)' && c.exp.fw === '700' && /245, 158, 11/.test(c.exp.bg), 'expired: bold amber on an amber shade, as the sign-off register marks it');
  R.ok(c.soon.cls === 'trn-v-amb' && c.soon.fg === 'rgb(180, 83, 9)' && /245, 158, 11/.test(c.soon.bg), 'within 60 days: amber on a lighter shade');
  R.ok(c.ok.cls === 'trn-v-grn' && c.ok.fg === 'rgb(21, 128, 61)' && c.ne.cls === 'trn-v-grn', 'in date and "No end date": green words');
  R.ok(c.nd.cls === 'trn-v-exp' && c.nd.txt === 'Not done' && c.na.cls === 'trn-v-na' && c.tr.cls === 'trn-v-blu' && c.none.cls === 'trn-v-none' && c.none.txt === '-', 'Not done reads as outstanding, N/A muted, Trainer blue, nothing recorded a dash');
  R.ok(c.heads.indexOf('Asbestos Awareness Training (annual refresher)') >= 0, 'a long course heading is kept whole on hover');
  const red = await page.evaluate(() => { // red by hue: within 15 degrees of pure red and well saturated (the sign-off register's amber, #B45309, sits at 26 degrees)
    const isRed = s => { const m = String(s).match(/\d+(\.\d+)?/g); if (!m) return false; const [r, g, b] = m.map(Number), a = m.length > 3 ? Number(m[3]) : 1; if (!a) return false;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 60 || mx !== r) return false; const h = g >= b ? 60 * (g - b) / (mx - mn) : 360 - 60 * (b - g) / (mx - mn); return h < 15 || h > 345; };
    return [...document.querySelectorAll('#trnMatrixCard .trn-mx *, #trnMatrixCard .card-body > div:first-child *')].filter(e => { const cs = getComputedStyle(e); return isRed(cs.color) || isRed(cs.backgroundColor); }).map(e => e.tagName + ':' + e.innerText.slice(0, 20)); });
  R.ok(red.length === 0, 'no red in the matrix or its key' + (red.length ? (': ' + red.join(', ')) : ''));
  const key = await page.evaluate(() => document.querySelector('#trnMatrixCard .card-body > div').innerText);
  R.ok(/^Dates by expiry \(expired · within 60 days · in date\); other entries show as written - hover over one to read all of it\. Click any cell to update it\./.test(key), 'the key matches the cells: ' + key.slice(0, 120));
  const clk = await page.evaluate(() => { const td = document.querySelector('#trnMatrixCard td.trn-ed'); return td ? td.getAttribute('onclick') : ''; });
  R.ok(clk === 'trainingEditCellEl(this)', 'clicking a cell still opens it to update');
}
// ── 4. read only: no editing, but Show all still works ──
{
  const t = await page.evaluate(() => { window.__ro = window._roLocked; window._roLocked = () => true; renderMonitoring();
    const c = document.getElementById('trnMatrixCard'); return { ed: c.querySelectorAll('td.trn-ed, td[onclick]').length, act: c.querySelectorAll('.trn-act').length, more: c.querySelectorAll('.trn-morebtn').length }; });
  R.ok(t.ed === 0 && t.act === 0 && t.more === 1, 'read only: no cell opens and no Left or delete, but Show all is still offered');
  await page.evaluate(() => { window._roLocked = window.__ro; renderMonitoring(); }); await wait(page, 200);
}
// ── 5. printed, every row shows ──
{
  await page.emulateMediaType('print'); await wait(page, 200);
  const s = await sec(0), more = await page.evaluate(() => getComputedStyle(document.querySelector('#trnMatrixCard .trn-more')).display);
  R.ok(s.shown === 26 && more === 'none', 'printed, all 26 rows show and the Show all line does not');
  await page.emulateMediaType('screen'); await wait(page, 200);
}
// ── 6. reload: back to the first 10 ──
{
  await page.evaluate(() => [...document.querySelectorAll('#trnMatrixCard .trn-morebtn')][0].click()); await wait(page, 200);
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400);
  await open();
  const s = await sec(0);
  R.ok(s && s.rows === 26 && s.shown === 10, 'after a reload' + JSON.stringify(s) + ' the matrix opens at the first 10 again, all 26 still there');
}
// ── 7. no data yet: the start card, unchanged ──
{
  await page.evaluate(() => { S.trainingData = { people: [], sheets: [], filename: '' }; renderMonitoring(); }); await wait(page, 200);
  const t = await page.evaluate(() => ({ txt: document.getElementById('trnMatrixCard').innerText, tables: document.querySelectorAll('#trnMatrixCard table').length }));
  R.ok(/No training data yet/.test(t.txt) && t.tables === 0, 'with no people it still says how to start');
}

await R.done(browser, errors);
