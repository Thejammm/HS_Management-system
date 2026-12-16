// ══════════════════════════════════════════════════════════════
//  The risk assessment register reads the assessments themselves (Simon, 16
//  December 2026: "look into why the tiles dont pull the ref, date or area in
//  from the actual assessments"), and its report is in the Completed actions
//  layout ("needs to be the same format as the new reports"). In the user's
//  order: Documents -> Risk assessment register -> the folder path -> drag the
//  folder in -> the tiles carry each document's own reference, date and area ->
//  a method statement takes its risk assessment's area -> Word files read too,
//  an old .doc and a damaged file listed by name and said so -> a hand edit
//  survives the next drag, a changed file is read again -> offline, then online
//  -> reload -> the report: counts, a bar per area, by reference, the key, no
//  red, nothing off the page -> an empty register's report.
//  Made-up files only. Run: node test/ui/ra-register-read.test.mjs
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Risk assessment register - read from the documents, reported in the new layout');
const { browser, page, errors } = await openApp({ width: 1366, height: 900 });
await seed(page, { company: { tradingName: 'Testing Client Ltd' }, raRegister: [], raFolder: { path: '', lastSync: '' } }, 'documents:ra');
await page.evaluate(() => { Auth.user = () => ({ id: 'c1', name: 'AHS consultant', role: 'consultant' }); applyViewMode(); switchTab('documents:ra');
  window.__toasts = []; window.__keepToast = showToast; window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return window.__keepToast(m, ...a); };
  // the files, made here: an OpRAMS-style risk assessment and method statement (letter-spaced labelled boxes on
  // page 1), the same as Word files, a Word file in another layout ("Ref: ..."), an old .doc and a damaged .docx
  const sp = s => s.split('').join(' ');
  window.__pdf = (rows) => { const d = new window.jspdf.jsPDF(); let y = 20; rows.forEach(r => { d.setFontSize(r[1] ? 7 : 11); d.text(r[0], 20, y); y += 8; }); return d.output('arraybuffer'); };
  window.__raPdf = (kind, ref, date, loc, task) => window.__pdf([['AHS Ltd'], ['Page'], ['1'], [sp('PRODUCED BY'), 1], ['AHS Ltd'], [kind === 'ms' ? 'Method Statement' : 'Risk Assessment'], [sp('DATE'), 1], [date]]
    .concat(kind === 'ms' ? [[sp('METHOD STATEMENT'), 1], [sp('TITLE'), 1], [task], [sp('RA REF &'), 1], [sp('GUIDANCE'), 1], [ref]]
      : [[sp('TASK / ACTIVITY'), 1], [task], [sp('LOCATION'), 1], [loc], [sp('PROJECT NAME'), 1], ['Site work'], [sp('RISK ASSESSMENT REFERENCE'), 1], [ref], ['Evaluation of risk']]));
  // a .docx: one word/document.xml in a zip, deflated by the browser
  window.__docx = async (paras) => {
    const xml = '<?xml version="1.0"?><w:document xmlns:w="w"><w:body>' + paras.map(p => '<w:p><w:r><w:t>' + p.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</w:t></w:r></w:p>').join('') + '</w:body></w:document>';
    const raw = new TextEncoder().encode(xml);
    const comp = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const name = new TextEncoder().encode('word/document.xml');
    const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(8, 8, true); lv.setUint32(18, comp.length, true); lv.setUint32(22, raw.length, true); lv.setUint16(26, name.length, true); lh.set(name, 30);
    const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(10, 8, true); cv.setUint32(20, comp.length, true); cv.setUint32(24, raw.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, 0, true); ch.set(name, 46);
    const eo = new Uint8Array(22), ev = new DataView(eo.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, 1, true); ev.setUint16(10, 1, true); ev.setUint32(12, ch.length, true); ev.setUint32(16, lh.length + comp.length, true);
    return new Blob([lh, comp, ch, eo]);
  };
  window.__at = s => Date.parse(s + 'T10:00:00Z');
  window.__files = async () => {
    const BS = String.fromCharCode(92), F = (bits, name, when) => new File([bits], name, { lastModified: window.__at(when) });
    const list = [
      F(window.__raPdf('ra', 'TC-01', '12 March 2026', 'Main workshop', 'Workshop: tyre changing'), 'TC-01 RA Tyre changing.pdf', '2026-12-01'),
      F(window.__raPdf('ms', 'TC-01', '14 March 2026', '', 'Tyre changing'), 'TC-01 MS Tyre changing.pdf', '2026-12-01'),
      F(window.__raPdf('ra', 'TC-02', '3 April 2026', 'Fuel island', 'Refuelling vehicles'), 'TC-02 RA Refuelling.pdf', '2026-12-02'),
      F(await window.__docx(['Produced by', 'AHS Ltd', 'Risk Assessment', 'Date', '9 May 2026', 'Task / activity', 'Office work', 'Location', 'Head office', 'Risk assessment reference', 'TC-03']), 'TC-03 RA Office work.docx', '2026-12-03'),
      F(await window.__docx(['Coil spring compressor - safe system of work', 'Ref: WS/07', 'Date of assessment: 21/06/2025', 'Area: Workshop bay 2', 'Hazards', 'Springs under load']), 'Coil spring compressor.docx', '2026-11-20'),
      F('an old Word 97 file', 'Old heater method.doc', '2024-09-19'),
      F('not a zip at all', 'Damaged file.docx', '2026-10-01'),
      F(window.__pdf([['A letter about something else']]), 'Letter.pdf', '2026-09-01') ];
    return list.map(f => ({ name: f.name, rel: (f.name.startsWith('TC') ? ('2026' + BS) : '') + f.name, mtime: f.lastModified, file: f }));
  };
});
const toasts = () => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const reg = () => page.evaluate(() => JSON.parse(JSON.stringify(S.raRegister || [])));
const byFile = (L, n) => L.find(e => String(e.location || '').endsWith(n)) || {};
const tile = (id) => page.evaluate(id => { const c = document.getElementById('rar-' + id); if (!c) return null;
  const ins = [...c.querySelectorAll('.rar-meta input')].map(i => i.value); return { ref: ins[0], area: ins[1], date: ins[2], pill: [...c.querySelectorAll('.rar-status')].slice(1).map(s => s.textContent.trim()).join(' | '), status: (c.querySelector('.rar-status') || {}).textContent }; }, id);

// ── 1. the register says what it does, under its title for both kinds of document ──
{
  const head = await page.evaluate(() => [document.querySelector('#raRegTools .card-band h3').innerText.replace(/^●\s*/, ''), (SUBJECTS.find(s => s.k === 'docs').tabs[1] || [])[0], REPORT_DOCS.find(r => r.key === 'raRegister').title]);
  R.ok(head.join(' | ') === 'Risk assessment and method statement register | Risk assessment and method statement register | Risk Assessment and Method Statement Register', 'the register, its tab and its document control all say risk assessments and method statements: ' + head.join(' | '));
  const t = await page.evaluate(() => ({ card: document.getElementById('raRegTools').innerText, empty: document.getElementById('raRegisterContainer').innerText }));
  R.ok(/each assessment is opened on this computer and its own reference, date and area are read from it/.test(t.card) && /PDF and Word files are read for their reference, date and area/.test(t.card), 'the register says it reads each assessment for its reference, date and area');
  R.ok(/No risk assessments recorded yet/.test(t.empty), 'and starts empty');
}
// ── 2. the folder dragged in: each document's own facts on its tile ──
{
  await page.evaluate(() => { const BS = String.fromCharCode(92); document.getElementById('raFolderPath').value = 'S:' + BS + 'H&S' + BS + 'Risk Assessments'; });
  await toasts();
  await page.evaluate(async () => { await _raSyncFiles(await window.__files(), true); });
  await wait(page, 200);
  const L = await reg(), tt = await toasts();
  const ra1 = byFile(L, 'TC-01 RA Tyre changing.pdf'), ms1 = byFile(L, 'TC-01 MS Tyre changing.pdf'), ra2 = byFile(L, 'TC-02 RA Refuelling.pdf'), dx = byFile(L, 'TC-03 RA Office work.docx'), other = byFile(L, 'Coil spring compressor.docx');
  R.ok(L.length === 8, 'every document in the folder is on the register: ' + L.length);
  R.ok(ra1.ref === 'TC-01' && ra1.date === '2026-03-12' && ra1.area === 'Main workshop' && ra1.read === 'ok', 'a risk assessment PDF gives its own reference, date and area, not the file name and the day it was saved: ' + [ra1.ref, ra1.date, ra1.area].join(' / '));
  R.ok(ms1.ref === 'TC-01' && ms1.date === '2026-03-14' && ms1.area === 'Main workshop' && ms1.doc.kind === 'ms', 'its method statement gives its reference and date, and takes the area of the risk assessment it names: ' + [ms1.ref, ms1.date, ms1.area].join(' / '));
  R.ok(ra2.ref === 'TC-02' && ra2.area === 'Fuel island' && ra2.date === '2026-04-03', 'a second assessment, its own facts: ' + [ra2.ref, ra2.date, ra2.area].join(' / '));
  R.ok(dx.ref === 'TC-03' && dx.date === '2026-05-09' && dx.area === 'Head office', 'a Word copy is read the same way: ' + [dx.ref, dx.date, dx.area].join(' / '));
  R.ok(other.ref === 'WS/07' && other.date === '2025-06-21' && other.area === 'Workshop bay 2', 'a Word file in another layout ("Ref: ...", "Date of assessment: dd/mm/yyyy", "Area: ...") is read too: ' + [other.ref, other.date, other.area].join(' / '));
  const old = byFile(L, 'Old heater method.doc'), bad = byFile(L, 'Damaged file.docx'), let_ = byFile(L, 'Letter.pdf');
  R.ok(old.read === 'listed' && old.date === '2024-09-19' && !old.area && bad.read === 'failed' && let_.read === 'other', 'an old .doc, a damaged file and a PDF with no labels keep the file name and saved date: ' + [old.read, bad.read, let_.read].join(', '));
  const t1 = await tile(ra1.id), t2 = await tile(old.id), t3 = await tile(bad.id), t4 = await tile(let_.id);
  R.ok(t1.ref === 'TC-01' && t1.area === 'Main workshop' && t1.date === '2026-03-12' && t1.pill === 'read from the file', 'the tile shows them, marked read from the file');
  R.ok(t2.pill === 'Listed by name: Excel and older Word (.doc) files are not read' && t3.pill === 'Not read: the file may be damaged or password protected' && t4.pill === 'Listed by name: no reference, date or location found in it', 'a file not read says why on its tile: ' + [t2.pill, t3.pill, t4.pill].join(' | '));
  R.ok(tt.some(x => /^✓ Folder indexed - 8 added, 0 refreshed, 5 read for their reference, date and area, 1 could not be read/.test(x)), 'the message counts what was read: ' + tt.join(' | '));
  R.ok(ra1.location === 'S:\\H&S\\Risk Assessments\\2026\\TC-01 RA Tyre changing.pdf', 'the location is the folder path and the file: ' + ra1.location);
}
// ── 3. a hand edit stays on the next drag; a changed file is read again ──
{
  const L0 = await reg(), ra1 = byFile(L0, 'TC-01 RA Tyre changing.pdf');
  await page.evaluate(id => { const c = document.getElementById('rar-' + id); const a = c.querySelectorAll('.rar-meta input')[1]; a.value = 'Tyre bay'; a.dispatchEvent(new Event('input')); }, ra1.id);
  await page.evaluate(async () => { await _raSyncFiles(await window.__files(), true); });
  await wait(page, 150);
  let L = await reg();
  R.ok(byFile(L, 'TC-01 RA Tyre changing.pdf').area === 'Tyre bay' && L.length === 8, 'dragging the same folder again keeps an area typed by hand (the file has not changed, so it is not read again)');
  await page.evaluate(async () => { const fs = await window.__files(); const f = fs.find(x => x.name === 'TC-01 RA Tyre changing.pdf');
    f.file = new File([window.__raPdf('ra', 'TC-01', '2 December 2026', 'Tyre bay and yard', 'Workshop: tyre changing')], f.name, { lastModified: window.__at('2026-12-10') }); f.mtime = f.file.lastModified;
    await _raSyncFiles([f], false); });
  L = await reg();
  const r = byFile(L, 'TC-01 RA Tyre changing.pdf');
  R.ok(r.date === '2026-12-02' && r.area === 'Tyre bay and yard', 'a reissued file is read again, and the document wins: ' + [r.date, r.area].join(' / '));
}
// ── 4. indexed before this change: read on the next drag ──
{
  await page.evaluate(() => { const e = S.raRegister.find(x => String(x.location).endsWith('TC-02 RA Refuelling.pdf')); delete e.read; delete e.doc; delete e.mtime; e.ref = ''; e.area = ''; e.date = '2026-12-02'; });
  await page.evaluate(async () => { const fs = await window.__files(); await _raSyncFiles(fs.filter(x => x.name === 'TC-02 RA Refuelling.pdf'), false); });
  const e = byFile(await reg(), 'TC-02 RA Refuelling.pdf');
  R.ok(e.ref === 'TC-02' && e.area === 'Fuel island' && e.date === '2026-04-03', 'a tile indexed from its file name before this change is filled in from the document on the next drag');
}
// ── 5. offline, then online ──
{
  await page.evaluate(async () => { const keep = window._loadPdfReader; window._loadPdfReader = () => Promise.reject(new Error('offline'));
    const fs = await window.__files(); const f = fs.find(x => x.name === 'TC-02 RA Refuelling.pdf'); f.name = f.file.name.replace('TC-02', 'TC-09'); f.rel = f.name;
    f.file = new File([window.__raPdf('ra', 'TC-09', '1 July 2026', 'Car park', 'Parking')], f.name, { lastModified: window.__at('2026-12-05') });
    window.__tc9 = f; await _raSyncFiles([f], false); window._loadPdfReader = keep; });
  let e = byFile(await reg(), 'TC-09 RA Refuelling.pdf'), t = await tile(e.id);
  R.ok(e.read === 'unread' && !e.area && t.pill === 'Not read: the PDF reader needs the internet. Drag the folder again when online', 'offline, a PDF is listed by name and says to drag it again online');
  await page.evaluate(async () => { await _raSyncFiles([window.__tc9], false); });
  e = byFile(await reg(), 'TC-09 RA Refuelling.pdf');
  R.ok(e.read === 'ok' && e.ref === 'TC-09' && e.area === 'Car park', 'online again, the same file is read');
}
// ── 6. a picked folder is read, as a dropped one ──
{
  const t = await page.evaluate(async () => { const keep = window._raSyncFiles; let got = null; window._raSyncFiles = (files) => { got = files; return Promise.resolve(); };
    const f = new File(['x'], 'Pick.pdf'); Object.defineProperty(f, 'webkitRelativePath', { value: 'RA/Pick.pdf' });
    raHandleFilePick({ files: [f], value: 'x' }); window._raSyncFiles = keep; return !!(got && got[0] && got[0].file === f); });
  R.ok(t, 'a folder chosen with Index a folder hands each file over to be read');
}
// ── 7. reload ──
{
  const before = JSON.stringify((await reg()).map(e => [e.ref, e.date, e.area, e.read]));
  await page.evaluate(() => saveData()); await wait(page, 300);
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400);
  const after = JSON.stringify((await reg()).map(e => [e.ref, e.date, e.area, e.read]));
  R.ok(before === after, 'after a reload the register reads back as it was read');
}
// ── 8. the report, in the Completed actions layout ──
const spyReport = () => page.evaluate(() => {
  const mk = window._mkPdf, out = { texts: [], fills: [], inks: [], pages: 1, saved: '', title: '' };
  window._mkPdf = function (title) { const K = mk.apply(null, arguments); out.title = title; const d = K.doc;
    const t = d.text; d.text = function (s, x, y) { out.texts.push({ s: Array.isArray(s) ? s.join(' ') : String(s), x, y, p: d.getCurrentPageInfo().pageNumber }); return t.apply(this, arguments); };
    const f = d.setFillColor; d.setFillColor = function (r, g, b) { out.fills.push([r, g, b]); return f.apply(this, arguments); };
    const c = d.setTextColor; d.setTextColor = function (r, g, b) { out.inks.push([r, g, b]); return c.apply(this, arguments); };
    d.save = function (n) { out.saved = n; out.pages = d.getNumberOfPages(); };
    return K; };
  out.expect = 'risk-assessment-register-' + ((_consultantView && _consultantView.name) || (S.branding && S.branding.name) || 'Client').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.pdf';
  try { buildRaRegisterReportPDF(); } finally { window._mkPdf = mk; }
  return out; });
{
  await page.evaluate(() => { const L = S.raRegister; const set = (n, rv) => { const e = L.find(x => String(x.location).endsWith(n)); e.reviewDate = rv; };
    const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    set('TC-01 RA Tyre changing.pdf', d(200)); set('TC-01 MS Tyre changing.pdf', d(10)); set('TC-02 RA Refuelling.pdf', d(-5)); set('TC-03 RA Office work.docx', d(90)); });
  const r = await spyReport(), all = r.texts.map(t => t.s), has = s => all.some(x => x === s), idx = s => all.indexOf(s);
  R.ok(r.title === 'Risk Assessment and Method Statement Register' && r.saved === r.expect, 'the report is titled for both kinds of document it holds (Simon, 16 Dec 2026), and keeps its file name: ' + r.saved);
  R.ok(all.some(x => /^The risk assessments and method statements held for this client/.test(x)) && has('ON THE REGISTER') && has('IN DATE') && has('DUE WITHIN 30 DAYS') && has('REVIEW OVERDUE') && has('NO REVIEW DATE'), 'it opens with what it is and a ruled counts strip, as the Completed actions report does');
  const n = s => { const i = idx(s); return i > 0 ? all[i - 1] : ''; };
  R.ok(n('ON THE REGISTER') === '9' && n('IN DATE') === '2' && n('DUE WITHIN 30 DAYS') === '1' && n('REVIEW OVERDUE') === '1' && n('NO REVIEW DATE') === '5', 'the counts are the register\'s: 9 on it, 2 in date, 1 due, 1 overdue, 5 with no date');
  // each row's second line names its kind, then its file: a risk assessment and its method statement share a ref and a title
  const fileLine = f => all.find(x => x.endsWith('File: 2026\\' + f)) || '';
  R.ok(has('FOLDER') && has('S:\\H&S\\Risk Assessments') && /^Risk assessment\s+\S\s+File: 2026\\TC-01 RA Tyre changing\.pdf$/.test(fileLine('TC-01 RA Tyre changing.pdf')) && /^Method statement\s+\S\s+File: 2026\\TC-01 MS Tyre changing\.pdf$/.test(fileLine('TC-01 MS Tyre changing.pdf')), 'the folder is printed once; each file by its name under it, with its kind before it: ' + fileLine('TC-01 MS Tyre changing.pdf'));
  const bars = ['Car park', 'Fuel island', 'Head office', 'Main workshop', 'Tyre bay and yard', 'Workshop bay 2', 'Area not recorded'];
  const at = bars.map(b => idx(b));
  R.ok(at.every((v, i) => v >= 0 && (!i || v > at[i - 1])), 'a dark bar for each area, in order, with the unknown area last: ' + at.join(','));
  const tyre = idx('Tyre bay and yard'), ms = all.indexOf('TC-01', tyre), ra = all.indexOf('TC-01', idx('Main workshop'));
  R.ok(ra > 0 && ms > tyre, 'each assessment sits under its own area (the method statement under Main workshop, the reissued assessment under its new area)');
  R.ok(has('OVERDUE') && has('DUE SOON') && has('IN DATE') && has('NO REVIEW DATE') && has('KEY') && /review date has\s*passed/.test(all.join(' ')), 'each row is marked In date, Due soon, Overdue or No review date, with a key');
  const red = c => c[0] >= 150 && c[1] <= 90 && c[2] <= 90;
  R.ok(!r.fills.some(red) && !r.inks.some(red), 'nothing on it is red');
  R.ok(!/Assurance records tab/.test(all.join(' ')), 'the old verdict box and its pointer to the Assurance records tab are gone');
}
// ── 9. a long register: every word inside the page ──
{
  await page.evaluate(() => { for (let i = 10; i < 70; i++) S.raRegister.push({ id: 'rar_x' + i, title: 'A long risk assessment title for a task done across several sites, number ' + i, ref: 'LX-' + i, area: i % 3 ? 'Depot ' + (i % 4) : '', date: '2026-01-' + String(1 + i % 27).padStart(2, '0'), reviewDate: i % 5 ? '2027-01-01' : '', location: 'S:\\H&S\\Risk Assessments\\Long folder name\\LX-' + i + ' RA a long file name for the register.pdf', notes: '' }); });
  const r = await spyReport();
  const off = r.texts.filter(t => t.y > 293 || t.y < 8 || t.x < 10 || t.x > 200);
  R.ok(r.pages >= 3 && !off.length, 'sixty more assessments run to ' + r.pages + ' pages with every word inside the page' + (off.length ? ': ' + JSON.stringify(off.slice(0, 3)) : ''));
  R.ok(r.texts.some(t => /\(CONTINUED\)$/.test(t.s)), 'an area carried over a page says it is continued');
}
// ── 10. an empty register ──
{
  await page.evaluate(() => { S.raRegister = []; });
  const r = await spyReport();
  R.ok(r.texts.some(t => t.s === 'No risk assessments or method statements are on the register yet.') && r.saved, 'an empty register prints a plain line saying so');
}

await R.done(browser, errors);
