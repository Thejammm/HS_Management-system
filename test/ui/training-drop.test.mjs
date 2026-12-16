// ══════════════════════════════════════════════════════════════
//  Training matrix: drop the spreadsheet on the card (Simon, 16 December
//  2026: "can you add a drag and drop facility so i can drop the file in").
//  A dropped file goes the same way as Upload spreadsheet - the same checks,
//  the same confirm, the same import. In the user's order: an empty matrix
//  with the drop box -> a file over the card lights it, text does not ->
//  drop the matrix -> it is exactly what Upload brings in -> drop an update
//  anywhere on the card, say no, then yes -> two files, a PDF and an old
//  .xls refused -> click the box -> a matrix that needs mapping -> reload ->
//  signed out -> read only.
//  The server code runs for real in Node behind a bridge for /api/training.
//  Run: node test/ui/training-drop.test.mjs
// ══════════════════════════════════════════════════════════════
import { createRequire } from 'node:module';
import { openApp, seed, wait, reporter } from './harness.mjs';
const require = createRequire(import.meta.url);
const ExcelJS = require('exceljs');
const { parse, layout, peek } = require('../../lib/training-xlsx.js');

const R = reporter('Training matrix - drop the spreadsheet on the card');
const { browser, page, errors } = await openApp({ width: 1366, height: 900 });
const dialogs = []; page.on('dialog', d => dialogs.push(d.type() + ':' + d.message()));      // the harness says yes; this only listens
const D = (y, m, d) => new Date(Date.UTC(y, m - 1, d));

// made-up matrices: one the automatic read finds, the same with one more person, and one under a title block
async function matrix(extra){
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Staff');
  ws.getRow(1).values = ['Last Name', 'First Name', 'Job', 'First Aid', 'Fire Marshal'];
  const rows = [['Morgan', 'Alex', 'Director', D(2027, 5, 1), D(2028, 1, 10)], ['Kerr', 'Sam', 'Fitter', D(2026, 2, 1), null], ['Bloggs', 'Jo', 'Fitter', null, D(2027, 9, 3)]].concat(extra ? [['Reed', 'Pat', 'Driver', D(2027, 3, 3), null]] : []);
  rows.forEach((r, i) => { const row = ws.getRow(2 + i); r.forEach((v, c) => { row.getCell(c + 1).value = v; }); row.getCell(4).numFmt = 'dd/mm/yyyy'; row.getCell(5).numFmt = 'dd/mm/yyyy'; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
async function titled(){
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Training Matrix');
  ws.getCell('B1').value = 'Testing Client Ltd - Training Matrix'; ws.getCell('B2').value = 'Updated monthly';
  ws.getRow(4).values = ['', 'Name', 'Role', 'First Aid'];
  [['1', 'Alex Morgan', 'Director', D(2027, 5, 1)], ['2', 'Sam Kerr', 'Fitter', D(2026, 2, 1)]].forEach((r, i) => { const row = ws.getRow(5 + i); r.forEach((v, c) => { row.getCell(c + 1).value = v; }); row.getCell(4).numFmt = 'dd/mm/yyyy'; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const file = (name, buf, type) => ({ name, b64: Buffer.from(buf).toString('base64'), type: type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
const V1 = file('Training Matrix.xlsx', await matrix(false)), V2 = file('Training Matrix (Dec).xlsx', await matrix(true)), TITLED = file('Matrix with title.xlsx', await titled());
const PDF = file('Training notes.pdf', Buffer.from('%PDF-1.4\n%made up\n'), 'application/pdf');
const OLD = file('Old matrix.xls', Buffer.concat([Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]), Buffer.alloc(504)]), 'application/vnd.ms-excel');

let stored = 0;
await page.exposeFunction('__trnApi', async (path, b64) => {
  const body = Buffer.from(b64 || '', 'base64'), u = new URL('http://x' + path), q = Object.fromEntries(u.searchParams);
  if (u.pathname === '/api/training/peek') return { status: 200, json: await peek(body) };
  if (u.pathname === '/api/training/parse') { const m = q.mapping ? JSON.parse(q.mapping) : null; const hr = parseInt(q.headerRow || '', 10) || 0;
    const model = await parse(body, Object.assign({}, hr ? { headerRow: hr } : {}, m ? { fixed: m.fixed || null, skip: m.skip || [], sheet: m.sheet, headRows: m.headRows, tabs: m.tabs } : {}));
    return model.people.length ? { status: 200, json: model } : { status: 422, json: { error: 'no_people_found' } }; }
  if (u.pathname === '/api/training/layout') { const hr2 = parseInt(q.headRows || '', 10);
    return { status: 200, json: await layout(body, { sheet: q.sheet || '', headerRow: parseInt(q.headerRow || '', 10) || 1, headRows: (hr2 === 1 || hr2 === 2) ? hr2 : undefined, fixed: q.fixed ? JSON.parse(q.fixed) : {} }) }; }
  if (u.pathname === '/api/training/store') { stored++; return { status: 200, json: { ok: true } }; }
  return { status: 404, json: { error: 'not_here' } };
});
const bridge = () => page.evaluate(() => {
  window._tOnline = () => true; Auth.activeTenantId = () => 'test-tenant';
  window._tApiRaw = async (path, body) => {
    let b64 = ''; if (body instanceof ArrayBuffer) { const u = new Uint8Array(body); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); b64 = btoa(s); }
    const r = await window.__trnApi(path, b64);
    return new Response(JSON.stringify(r.json), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  };
  window.__toasts = []; if (!window.__keepToast) window.__keepToast = showToast; window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return window.__keepToast(m, ...a); };
  renderMonitoring();
});
const toasts = () => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
// a real drag: enter, over, then drop, each with the files in its DataTransfer, on whatever the pointer is over
const drag = (sel, files, opts) => page.evaluate((sel, files, opts) => {
  const el = document.querySelector(sel); if (!el) return { none: true };
  const dt = new DataTransfer();
  if (opts && opts.text) dt.setData('text/plain', opts.text);
  (files || []).forEach(f => { const bin = atob(f.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); dt.items.add(new File([u], f.name, { type: f.type })); });
  const fire = (t, extra) => { const e = new DragEvent(t, Object.assign({ dataTransfer: dt, bubbles: true, cancelable: true }, extra || {})); el.dispatchEvent(e); return e; };
  const lit = () => { const c = document.getElementById('trnMatrixCard'); return !!(c && c.classList.contains('trn-drop-on')); };
  fire('dragenter'); const over = fire('dragover'); const out = { over: over.defaultPrevented, lit: lit() };
  if (opts && opts.leave) {
    const inner = document.querySelector('#trnMatrixCard .card-band');
    fire('dragleave', { relatedTarget: inner }); out.litInside = lit();
    fire('dragleave', { relatedTarget: document.body }); out.litOutside = lit();
    return out;
  }
  const d = fire('drop'); out.drop = d.defaultPrevented; out.litAfter = lit();
  return out;
}, sel, files, opts || null);
const people = () => page.evaluate(() => (S.trainingData.people || []).map(p => p.firstName + ' ' + p.lastName).join(', '));
const shape = () => page.evaluate(() => JSON.stringify((S.trainingData.people || []).map(p => [p.group, p.firstName, p.lastName, p.status, Object.keys(p.cells || {}).sort().map(k => k + '=' + JSON.stringify(p.cells[k]))]).concat([S.trainingData.filename])));

await seed(page, { company: { tradingName: 'Testing Client Ltd' } }, 'monitoring:training');
await bridge();

// ── 1. an empty matrix, signed in: the box says what to do ──
{
  const t = await page.evaluate(() => { const c = document.getElementById('trnMatrixCard'), b = c && c.querySelector('.trn-drop'); const cs = b ? getComputedStyle(b) : null;
    return { card: !!c, drop: c ? c.getAttribute('ondrop') : '', said: b ? b.innerText.replace(/\s+/g, ' ').trim() : '', square: cs ? cs.borderTopLeftRadius : '', dashed: cs ? cs.borderTopStyle : '' }; });
  R.ok(t.card && t.drop === 'trainingDropXlsx(event)', 'the whole Training matrix card takes a dropped file');
  R.ok(t.said === "Drop the client's training matrix here An Excel workbook (.xlsx), or click here to choose it.", 'the box says what to do: ' + t.said);
  R.ok(t.square === '0px' && t.dashed === 'dashed', 'square and flat, a dashed rule: ' + t.square + ' ' + t.dashed);
}
// ── 2. only a file lights the card ──
{
  const txt = await drag('#trnMatrixCard', [], { text: 'some words' });
  R.ok(!txt.over && !txt.lit, 'dragging words across the card is left alone: nothing lights, nothing is caught');
  const f = await drag('#trnMatrixCard .ck-pending', [V1], { leave: true });
  R.ok(f.over && f.lit, 'a file over any part of the card lights it');
  R.ok(f.litInside && !f.litOutside, 'moving within the card keeps it lit; leaving the card puts it out');
}
// ── 3. drop the matrix: the same confirm as Upload, then the import ──
{
  dialogs.length = 0; await toasts();
  const d = await drag('#trnMatrixCard .trn-drop', [V1]); await wait(page, 1200);
  const tt = await toasts();
  R.ok(d.drop && !d.litAfter, 'the drop is caught, so the browser does not open the file, and the card goes back to normal');
  R.ok(dialogs.length === 1 && dialogs[0].startsWith('confirm:Import "Training Matrix.xlsx"?') && /REPLACES the whole training matrix/.test(dialogs[0]) && /3 people in the sheet/.test(dialogs[0]), 'it asks first, in the Upload\'s own words: ' + (dialogs[0] || '').split('\n')[0]);
  R.ok(await people() === 'Alex Morgan, Sam Kerr, Jo Bloggs' && stored === 1, 'yes brings the three people in, and the file is kept for the export: ' + await people());
  R.ok(tt.includes('✓ Imported 3 people from Training Matrix.xlsx'), 'and says so: ' + tt.join(' | '));
}
const dropped = await shape();
// ── 4. exactly what Upload spreadsheet brings in ──
{
  await seed(page, { company: { tradingName: 'Testing Client Ltd' } }, 'monitoring:training'); await bridge();
  const tmp = require('node:path').join(require('node:os').tmpdir(), 'Training Matrix.xlsx'); require('node:fs').writeFileSync(tmp, Buffer.from(V1.b64, 'base64'));
  const [fc] = await Promise.all([page.waitForFileChooser({ timeout: 10000 }), page.evaluate(() => document.querySelector('#tab-monitoring button[onclick="trainingUploadXlsx()"]').click())]);
  await fc.accept([tmp]); await wait(page, 1200);
  R.ok(await shape() === dropped, 'the same file through Upload spreadsheet gives exactly the same matrix as the drop');
  try { require('node:fs').unlinkSync(tmp); } catch (e) {}
}
// ── 5. an update dropped anywhere on the card: no leaves it, yes replaces it ──
{
  const said = await page.evaluate(() => { const b = document.querySelector('#trnMatrixCard .trn-drop'); return b ? b.innerText.replace(/\s+/g, ' ').trim() : ''; });
  R.ok(said === 'Drop an updated training matrix here An Excel workbook (.xlsx). It replaces the whole matrix, and you are asked to confirm first. Or click here to choose it.', 'with a matrix in, the box says a drop replaces it, after a confirm: ' + said);
  const before = await shape();
  await page.evaluate(() => { window.__keepConfirm = window.confirm; window.confirm = m => { window.__asked = m; return false; }; });
  await drag('#trnMatrixCard table td', [V2]); await wait(page, 1200);
  const asked = await page.evaluate(() => { const a = window.__asked; window.confirm = window.__keepConfirm; return a || ''; });
  R.ok(/1 added, 0 removed/.test(asked) && await shape() === before, 'dropped on the table itself it still asks, says what would change (1 added, 0 removed), and No changes nothing');
  await toasts(); await drag('#trnMatrixCard table td', [V2]); await wait(page, 1200);
  R.ok(await people() === 'Alex Morgan, Sam Kerr, Jo Bloggs, Pat Reed' && (await toasts()).includes('✓ Imported 4 people from Training Matrix (Dec).xlsx'), 'Yes replaces it with the update: ' + await people());
}
// ── 6. what is refused, and nothing changes ──
{
  const before = await shape(); dialogs.length = 0; await toasts();
  await drag('#trnMatrixCard .trn-drop', [V1, V2]); await wait(page, 400);
  R.ok((await toasts()).includes('Drop one spreadsheet at a time.') && await shape() === before, 'two files at once: one at a time, please, and nothing changes');
  await drag('#trnMatrixCard .trn-drop', [PDF]); await wait(page, 400);
  R.ok((await toasts()).includes('"Training notes.pdf" is not an Excel workbook. Drop the client\'s training matrix (.xlsx).') && await shape() === before, 'a PDF is not a spreadsheet, and it says so');
  await drag('#trnMatrixCard .trn-drop', [OLD]); await wait(page, 600);
  R.ok(dialogs.some(x => x.startsWith('alert:') && /older Excel file \(\.xls\)/.test(x) && /Save As/.test(x)) && await shape() === before && !dialogs.some(x => x.startsWith('confirm:')), 'an old .xls gets the same Save As advice as Upload, and is not imported');
}
// ── 7. the box is also a button ──
{
  const [fc] = await Promise.all([page.waitForFileChooser({ timeout: 10000 }), page.click('#trnMatrixCard .trn-drop')]);
  R.ok(!!fc && !fc.isMultiple(), 'clicking the box opens the file chooser, one file');
  await fc.cancel();
}
// ── 8. a matrix the automatic read cannot find: the mapping screen, as with Upload ──
{
  await drag('#trnMatrixCard .trn-drop', [TITLED]); await wait(page, 1200);
  const t = await page.evaluate(() => { const o = document.getElementById('xlsxMapOv'); return o ? o.innerText.split('\n')[0] : ''; });
  R.ok(/step 1 of 2/.test(t), 'the table under a title block opens the mapping screen, as Upload does: ' + t);
  await page.evaluate(() => { const o = document.getElementById('xlsxMapOv'); const b = o && [...o.querySelectorAll('button')].find(x => /^(Cancel|Close|✕|×)$/.test(x.innerText.trim())); if (b) b.click(); else if (o) o.remove(); });
  R.ok(await people() === 'Alex Morgan, Sam Kerr, Jo Bloggs, Pat Reed', 'closing it leaves the matrix as it was');
}
// ── 9. reload: the dropped update is what was saved ──
{
  await page.evaluate(() => saveData());
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400);
  await page.evaluate(() => switchTab('monitoring', 'training')).catch(() => page.evaluate(() => switchTab('monitoring'))); await bridge();
  R.ok(await people() === 'Alex Morgan, Sam Kerr, Jo Bloggs, Pat Reed' && await page.evaluate(() => S.trainingData.filename) === 'Training Matrix (Dec).xlsx', 'after a reload the matrix is the dropped update');
}
// ── 10. signed out: no box, and a drop says to sign in ──
{
  const before = await shape(); dialogs.length = 0;
  await page.evaluate(() => { window._tOnline = () => false; renderMonitoring(); });
  const t = await page.evaluate(() => ({ box: !!document.querySelector('#trnMatrixCard .trn-drop'), up: (document.querySelector('#tab-monitoring button[onclick="trainingUploadXlsx()"]') || {}).disabled }));
  const d = await drag('#trnMatrixCard', [V1]); await wait(page, 400);
  R.ok(!t.box && t.up === true, 'signed out there is no drop box, as the Upload button is greyed');
  R.ok(d.drop && dialogs.some(x => x === 'alert:Sign in first - the spreadsheet round-trip runs on the server.') && await shape() === before, 'a file dropped anyway is caught and told to sign in first, and nothing changes');
  await page.evaluate(() => { window._tOnline = () => true; renderMonitoring(); });
}
// ── 11. read only: nothing to drop on ──
{
  const before = await shape();
  const t = await page.evaluate(() => { const keep = window._roLocked; window._roLocked = () => true; renderMonitoring(); const c = document.getElementById('trnMatrixCard');
    const o = { card: !!c, drop: c ? c.getAttribute('ondrop') : null, box: !!document.querySelector('#trnMatrixCard .trn-drop') }; window.__keepRo = keep; return o; });
  const d = await drag('#trnMatrixCard', [V2]); await wait(page, 600);
  await page.evaluate(() => { window._roLocked = window.__keepRo; renderMonitoring(); });
  R.ok(t.card && t.drop === null && !t.box, 'read only: the card is there with no drop box and takes no drop');
  R.ok(!d.over && !d.drop && await shape() === before, 'a file dragged over it is left to the browser, and the matrix is unchanged');
}

await R.done(browser, errors);
