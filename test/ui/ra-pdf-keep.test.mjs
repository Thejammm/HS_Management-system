// ══════════════════════════════════════════════════════════════
//  The register keeps the PDF and skips its Word copy (Simon, 16 December
//  2026: "yes keep the pdf and skip the word copy"). A client folder holds a
//  Word file and a PDF of each document; dragging it in listed both. In the
//  user's order: drag the folder in -> one tile per document, the PDF -> a
//  Word file with no PDF beside it is still listed, and so is a Word copy in
//  another folder -> a register made before the rule (both tiles, the Word
//  one with a review date and a note typed on it) -> drag the folder again ->
//  the Word tile folds into the PDF's, what was typed on it kept, the Word
//  tile in Restore and bin, nothing flagged "no longer seen" -> restore it ->
//  a real drop on the drop box -> a Word file dropped alone when its PDF is
//  already on the register -> reload.
//  Made-up files only. Run: node test/ui/ra-pdf-keep.test.mjs
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Risk assessment register - the PDF kept, its Word copy skipped');
const { browser, page, errors } = await openApp({ width: 1366, height: 900 });
const BS = '\\', BASE = 'S:' + BS + 'H&S' + BS + 'Risk Assessments';
await seed(page, { company: { tradingName: 'Testing Client Ltd' }, raRegister: [], raFolder: { path: BASE, lastSync: '' } }, 'documents:ra');
await page.evaluate(() => { Auth.user = () => ({ id: 'c1', name: 'AHS consultant', role: 'consultant' }); applyViewMode(); switchTab('documents:ra');
  window.__toasts = []; window.__keepToast = showToast; window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return window.__keepToast(m, ...a); };
  window.__pdf = (lines) => { const d = new window.jspdf.jsPDF(); let y = 20; lines.forEach(t => { d.text(t, 20, y); y += 8; }); return d.output('arraybuffer'); };
  window.__ra = (ref, date, loc) => window.__pdf(['Risk Assessment', 'Date', date, 'Location', loc, 'Risk assessment reference', ref]);
  window.__F = (bits, name) => new File([bits], name, { lastModified: Date.parse('2026-12-01T10:00:00Z') });
  // the client's folder: each document as a PDF and as Word, side by side, as a real one is kept
  window.__folder = () => { const BS = String.fromCharCode(92), F = window.__F, at = (dir, f) => ({ name: f.name, rel: dir + BS + f.name, mtime: f.lastModified, file: f });
    return [
      at('2026', F(window.__ra('AB-01', '16 December 2026', 'Head office'), 'AB-01 RA Office work.pdf')),
      at('2026', F('a Word copy', 'AB-01 RA Office work.docx')),
      at('2026', F(window.__ra('AB-02', '16 December 2026', 'Site A'), 'AB-02 RA Site surveys.pdf')),
      at('2026', F('a Word copy', 'AB-02 RA Site surveys.docx')),
      at('2026', F(window.__pdf(['A heater manual']), 'Heater manual.pdf')),
      at('2026', F('an old Word copy', 'Heater manual.doc')),
      at('2026', F('a Word file with no PDF', '00 Register of documents.docx')),
      at('Drafts', F('a Word draft, no PDF in its folder', 'AB-01 RA Office work.docx')) ]; };
});
const toasts = () => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const reg = () => page.evaluate(() => JSON.parse(JSON.stringify(S.raRegister || [])));
const locs = L => L.map(e => String(e.location || '').replace(/^.*Risk Assessments\\/, '')).sort();

// ── 1. the folder dragged in: the PDF of each document, not its Word copy ──
{
  await toasts();
  await page.evaluate(async () => { await _raSyncFiles(window.__folder(), true); }); await wait(page, 200);
  const L = await reg(), tt = await toasts();
  R.ok(locs(L).join(' | ') === '2026\\00 Register of documents.docx | 2026\\AB-01 RA Office work.pdf | 2026\\AB-02 RA Site surveys.pdf | 2026\\Heater manual.pdf | Drafts\\AB-01 RA Office work.docx',
    'one tile per document, the PDF; a Word file with no PDF beside it is still listed: ' + locs(L).join(' | '));
  R.ok(!L.some(e => /2026\\AB-0[12] RA .*\.docx$|Heater manual\.doc$/.test(e.location)), 'no Word copy of a PDF in the same folder is listed, .docx or older .doc');
  R.ok(tt.some(t => /3 Word copies skipped - the PDF of the same name is kept/.test(t)) && !tt.some(t => /no longer seen/.test(t)), 'the message says so: ' + tt.join(' | '));
  const tiles = await page.evaluate(() => document.querySelectorAll('#raRegisterContainer [id^="rar-"]').length);
  R.ok(tiles === 5, 'five tiles show (' + tiles + ')');
  const hint = await page.evaluate(() => document.getElementById('raDropZone').innerText);
  R.ok(/a Word copy of a PDF in the same folder is skipped, the PDF kept/.test(hint), 'the drop box says what happens to a Word copy');
}
// ── 2. a register made before the rule: both tiles, the Word one typed on ──
{
  await page.evaluate(() => { const BS = String.fromCharCode(92), base = 'S:' + BS + 'H&S' + BS + 'Risk Assessments' + BS + '2026' + BS;
    S.raRegister = [
      { id: 'rar_pdf1', title: 'Office work', ref: 'AB-01', area: '', date: '2026-12-16', reviewDate: '', location: base + 'AB-01 RA Office work.pdf', notes: '', indexed: true },
      { id: 'rar_doc1', title: 'Office work', ref: 'AB-01', area: 'Head office', date: '2026-12-16', reviewDate: '2027-12-16', location: base + 'AB-01 RA Office work.docx', notes: 'Reviewed with the office manager', indexed: true },
      { id: 'rar_pdf2', title: 'Site surveys', ref: 'AB-02', area: 'Site A', date: '2026-12-16', reviewDate: '2027-06-01', location: base + 'AB-02 RA Site surveys.pdf', notes: 'Kept on the PDF', indexed: true },
      { id: 'rar_doc2', title: 'Site surveys', ref: 'AB-02', area: 'Somewhere else', date: '2026-12-16', reviewDate: '2027-01-01', location: base + 'AB-02 RA Site surveys.docx', notes: 'Typed on the Word copy', indexed: true }];
    S.recycleBin = []; saveData(); _keepScroll(renderRaRegister); });
  await toasts();
  await page.evaluate(async () => { await _raSyncFiles(window.__folder(), true); }); await wait(page, 200);
  const L = await reg(), tt = await toasts(), p1 = L.find(e => e.id === 'rar_pdf1') || {}, p2 = L.find(e => e.id === 'rar_pdf2') || {};
  R.ok(!L.some(e => e.id === 'rar_doc1' || e.id === 'rar_doc2') && L.length === 5, 'dragging the folder again folds each Word tile into its PDF\'s: ' + locs(L).join(' | '));
  R.ok(p1.reviewDate === '2027-12-16' && p1.notes === 'Reviewed with the office manager' && p1.area === 'Head office', 'what was typed on the Word tile and missing on the PDF\'s goes across: review date, note, area');
  R.ok(p2.reviewDate === '2027-06-01' && p2.notes === 'Kept on the PDF' && p2.area === 'Site A', 'and never over what the PDF\'s tile already says');
  const bin = await page.evaluate(() => (S.recycleBin || []).map(b => b.kind + ' / ' + b.label + ' / ' + b.note));
  R.ok(bin.length === 2 && bin.every(b => /^raentry \/ (Office work|Site surveys) \/ Word copy of AB-0[12] RA .*\.pdf - the PDF is kept$/.test(b)), 'each Word tile is in Restore and bin, saying why: ' + bin.join(' | '));
  R.ok(tt.some(t => /2 Word tiles listed before folded into their PDFs \(in Restore and bin\)/.test(t)) && !L.some(e => e.missing), 'the message says so, and nothing is flagged no longer seen: ' + tt.join(' | '));
}
// ── 3. restored from the bin, it comes back ──
{
  await page.evaluate(() => restoreBinItem(S.recycleBin.find(b => b.payload.id === 'rar_doc1').id)); await wait(page, 300);
  const L = await reg();
  R.ok(L.some(e => e.id === 'rar_doc1' && /Office work\.docx$/.test(e.location)), 'Restore puts the Word tile back if wanted');
  await page.evaluate(() => { S.raRegister = S.raRegister.filter(e => e.id !== 'rar_doc1'); saveData(); _keepScroll(renderRaRegister); });
}
// ── 4. a real drop on the drop box: a PDF and its Word copy ──
{
  await toasts();
  await page.evaluate(() => { const dt = new DataTransfer(); dt.items.add(window.__F(window.__ra('AB-09', '1 December 2026', 'Site B'), 'AB-09 RA Site B.pdf')); dt.items.add(window.__F('a Word copy', 'AB-09 RA Site B.docx'));
    document.getElementById('raDropZone').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); });
  await page.waitForFunction(() => window.__toasts.some(t => /Files added|Folder indexed/.test(t)), { timeout: 15000 });
  const L = await reg(), tt = await toasts();
  R.ok(L.filter(e => /AB-09/.test(e.location)).map(e => e.location.split(String.fromCharCode(92)).pop()).join() === 'AB-09 RA Site B.pdf', 'dropped on the box, only the PDF is listed');
  R.ok(tt.some(t => /1 Word copy skipped - the PDF of the same name is kept/.test(t)), 'and the message says one Word copy was skipped: ' + tt.join(' | '));
}
// ── 5. a Word copy dropped alone, its PDF already on the register ──
{
  const n = (await reg()).length;
  await page.evaluate(async () => { await _raSyncFiles([{ name: 'AB-09 RA Site B.docx', rel: 'AB-09 RA Site B.docx', mtime: Date.now(), file: window.__F('a Word copy', 'AB-09 RA Site B.docx') }], false); }); await wait(page, 200);
  const L = await reg(), tt = await toasts();
  R.ok(L.length === n && !L.some(e => /AB-09 RA Site B\.docx$/.test(e.location)) && tt.some(t => /0 added.*1 Word copy skipped/.test(t)), 'a Word copy dropped on its own is skipped when its PDF is already on the register: ' + tt.join(' | '));
}
// ── 6. reload ──
{
  await page.evaluate(() => saveData()); await wait(page, 300);
  const before = locs(await reg()).join(' | ');
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400);
  const after = locs(await reg()).join(' | ');
  R.ok(after === before && !/\.docx$/.test(after.split(' | ').filter(x => /^2026\\FL/.test(x)).join()), 'after a reload the register is the same, with no Word copy of a PDF: ' + after);
}

await R.done(browser, errors);
