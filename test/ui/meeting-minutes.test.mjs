// ══════════════════════════════════════════════════════════════
//  Meeting minutes under Notes and review (Simon, 16 December 2026: "add a
//  tab that contains a simple meeting minute template so i can just take
//  notes and then email a record out to people"). In the user's order:
//  Notes and review -> Meeting minutes -> New minutes -> type the meeting,
//  add the leadership team and a person by name, apologies, notes, actions
//  -> back to the list -> reload -> open -> Email the record (the PDF saved,
//  the email to everyone present) -> the PDF itself -> an empty one is not
//  kept -> delete to the bin and restore -> the backup carries it -> the
//  client's view never shows it -> read only -> first use with nobody known.
//  Like Triage, it is the consultant's: signed in as the consultant only.
//  Run: node test/ui/meeting-minutes.test.mjs
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Meeting minutes - take the notes, email the record');
const { browser, page, errors } = await openApp({ width: 1366, height: 900 });
const today = new Date().toISOString().slice(0, 10);
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const COMPANY = { tradingName: 'Testing Client Ltd',
  slt: [{ name: 'Jo Fine', role: 'Managing Director', email: 'jo@example.test' }, { name: 'Sam Line', role: 'Operations Director', email: 'sam@example.test' }],
  personnel: [{ name: 'Pat Reed', role: 'Site Supervisor', contact: 'pat@example.test' }] };
await seed(page, { company: COMPANY }, 'cockpit');
// signed out (the offline copy) it is not offered, as Triage is not
const signedOut = await page.evaluate(() => ({ min: _sjBtnShown('minutes'), tri: _sjBtnShown('triage') }));
const asConsultant = () => page.evaluate(() => { Auth.user = () => ({ id: 'c1', name: 'AHS consultant', role: 'consultant' }); applyViewMode(); });
await asConsultant();
await page.evaluate(() => { delete S.minutes;
  window.__saved = []; window.__links = []; window._sltSaveBlob = (blob, fname) => { window.__saved.push({ fname, blob }); }; window._sltOpenLink = href => { window.__links.push(href); };
  window.__toasts = []; if (!window.__keepToast) window.__keepToast = showToast; window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return window.__keepToast(m, ...a); }; });
const toasts = () => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const typeIn = async (sel, text) => { await page.click(sel); await page.keyboard.type(text); };
const rec = () => page.evaluate(() => JSON.parse(JSON.stringify((S.minutes || [])[0] || null)));

// ── 1. Notes and review lists it, and it opens from the menu ──
{
  R.ok(!signedOut.min && !signedOut.tri, 'signed out it is not offered, the same as Triage - the consultant\'s own tools');
  await page.click('#subjNav .sj-item[data-sj="notes"]'); await wait(page, 250);
  const tabs = await page.evaluate(() => [...document.querySelectorAll('#subjBar .sj-tabs button')].map(b => b.textContent.trim()));
  R.ok(tabs[0] === 'Triage' && tabs[1] === 'Meeting minutes', 'Notes and review has a Meeting minutes tab, next to Triage: ' + tabs.join(' | '));
  await page.evaluate(() => [...document.querySelectorAll('#subjBar .sj-tabs button')].find(b => b.textContent.trim() === 'Meeting minutes').click()); await wait(page, 250);
  const t = await page.evaluate(() => ({ on: document.getElementById('tab-minutes').classList.contains('active'), said: document.getElementById('minutesContainer').innerText, btn: !!document.querySelector('#minutesContainer button[onclick="mnNew()"]'), store: S.minutes === undefined }));
  R.ok(t.on && /No minutes yet\. Press New minutes to start\./.test(t.said) && t.btn, 'it opens on an empty list with a New minutes button');
  R.ok(t.store, 'opening it writes nothing to the client record');
}
// ── 2. New minutes, typed as the meeting goes ──
{
  await page.click('#minutesContainer button[onclick="mnNew()"]'); await wait(page, 250);
  const t = await page.evaluate(() => ({ date: document.getElementById('mn-date').value, focus: document.activeElement && document.activeElement.id, team: !!document.querySelector('#minutesContainer button[onclick^="mnAddTeam"]') }));
  R.ok(t.date === new Date().toISOString().slice(0, 10) && t.focus === 'mn-title', 'a new page is dated today, with the cursor in Meeting');
  await page.keyboard.type('Site health and safety meeting');
  await typeIn('#mn-time', '10:00'); await typeIn('#mn-where', 'Head office');
  await page.click('#minutesContainer button[onclick^="mnAddTeam"]'); await wait(page, 200);
  await page.click('#minutesContainer button[onclick^="mnAddPerson"]'); await wait(page, 200);
  const f = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('aria-label'));
  await page.keyboard.type('Pat Reed'); await page.keyboard.press('Tab'); await wait(page, 150);
  const p = await page.evaluate(() => [...document.querySelectorAll('#minutesContainer .mn-p')].map(r => [...r.querySelectorAll('input')].map(i => i.value).join('|')));
  R.ok(t.team && p.length === 3 && p[0] === 'Jo Fine|Managing Director|jo@example.test' && p[1] === 'Sam Line|Operations Director|sam@example.test', 'The leadership team puts both on the list, with roles and emails');
  R.ok(f === 'Name' && p[2] === 'Pat Reed|Site Supervisor|pat@example.test', 'a person added by name brings their role and email from Key personnel: ' + p[2]);
  await typeIn('#mn-apologies', 'Alex Morgan');
  await typeIn('#mn-notes', 'Reviewed the scaffold inspection. Agreed to book refresher training.');
  const focus = await page.evaluate(() => document.activeElement && document.activeElement.id);
  R.ok(focus === 'mn-notes', 'typing the notes keeps the cursor where it is - nothing redraws under it');
  await page.click('#minutesContainer button[onclick^="mnAddAct"]'); await wait(page, 200);
  await page.keyboard.type('Book the refresher training'); await page.keyboard.press('Tab'); await page.keyboard.type('Pat Reed');
  await page.evaluate(d => { const ins = document.querySelectorAll('#minutesContainer .mn-a')[0].querySelectorAll('input'); ins[2].value = d; ins[2].dispatchEvent(new Event('change')); }, day(30));
  await page.click('#minutesContainer button[onclick^="mnAddAct"]'); await wait(page, 200);
  await page.keyboard.type('Replace the first aid kit');
  await page.evaluate(d => { const n = document.getElementById('mn-next'); n.value = d; n.dispatchEvent(new Event('change')); }, day(28));
  const r = await rec();
  R.ok(!!r && r.title === 'Site health and safety meeting' && r.time === '10:00' && r.where === 'Head office' && r.apologies === 'Alex Morgan' && /refresher training/.test(r.notes) && r.next === day(28), 'every field is kept as typed');
  R.ok(r.actions.length === 2 && r.actions[0].what === 'Book the refresher training' && r.actions[0].who === 'Pat Reed' && r.actions[0].due === day(30) && r.actions[1].what === 'Replace the first aid kit' && !r.actions[1].who, 'two actions: one owned and dated, one not yet');
  const plan = await page.evaluate(() => ((S.actionPlan || []).length) + '|' + ((S.decisions || []).length));
  R.ok(plan === '0|0', 'nothing goes on the plan or the decisions: ' + plan);
}
// ── 3. back to the list, then a reload ──
{
  await page.click('#minutesContainer button[onclick="mnClose()"]'); await wait(page, 200);
  const row = await page.evaluate(() => [...document.querySelectorAll('#minutesContainer .mn-list tbody td')].map(td => td.innerText.trim()));
  R.ok(row[1].startsWith('Site health and safety meeting') && row[2] === 'Jo Fine, Sam Line, Pat Reed' && row[3] === 'Not yet', 'the list shows the meeting, who was there, and that it has not been emailed: ' + row.join(' / '));
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400);
  await asConsultant();
  await page.evaluate(() => { window.__saved = []; window.__links = []; window._sltSaveBlob = (blob, fname) => { window.__saved.push({ fname, blob }); }; window._sltOpenLink = href => { window.__links.push(href); };
    window.__toasts = []; window.__keepToast = showToast; window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return window.__keepToast(m, ...a); }; switchTab('minutes'); });
  await wait(page, 200);
  const r = await rec();
  R.ok(!!r && r.title === 'Site health and safety meeting' && r.present.length === 3 && r.actions.length === 2 && /refresher/.test(r.notes), 'after a reload the minutes are there as typed');
}
// ── 4. open and email the record ──
{
  await page.click('#minutesContainer .mn-list tr.mn-row'); await wait(page, 200);
  const line = await page.evaluate(() => document.getElementById('mnTo').textContent);
  R.ok(line === 'The email goes to: jo@example.test, sam@example.test, pat@example.test', 'the form says who the email goes to: ' + line);
  await toasts();
  await page.click('#minutesContainer button[onclick^="mnEmail"]'); await wait(page, 400);
  const t = await page.evaluate(() => ({ saved: window.__saved.map(s => s.fname), link: window.__links[0] || '', sent: (S.minutes[0] || {}).sentAt || '' }));
  const u = new URL(t.link.replace(/^mailto:/, 'mailto://x/')), to = decodeURIComponent(t.link.slice(7, t.link.indexOf('?'))).split(','), q = Object.fromEntries(new URLSearchParams(t.link.slice(t.link.indexOf('?') + 1)));
  const fname = 'minutes-site-health-and-safety-meeting-testing-client-ltd-' + today + '.pdf';
  R.ok(t.saved.length === 1 && t.saved[0] === fname, 'Email the record saves the minutes as ' + t.saved[0]);
  R.ok(to.join() === 'jo@example.test,sam@example.test,pat@example.test', 'and opens an email to everyone present: ' + to.join(', '));
  R.ok(/^Minutes - Site health and safety meeting - /.test(q.subject) && /^Dear all,\n\nPlease find attached the minutes of the meeting held on .+ \(Site health and safety meeting\)\./.test(q.body), 'a formal subject and opening: ' + q.subject);
  R.ok(/Actions agreed:\n1\. Book the refresher training - Pat Reed, by .+\n2\. Replace the first aid kit - owner to be named\n/.test(q.body) && /Please advise me of any corrections\.\n\nKind regards/.test(q.body), 'the actions are written in, a gap said plainly, and corrections invited');
  R.ok(!!t.sent && (await toasts()).some(x => x === '✓ Minutes saved - attach ' + fname + ' to the email'), 'it notes when it was emailed, and says to attach the saved file');
  await page.click('#minutesContainer button[onclick="mnClose()"]'); await wait(page, 200);
  const row = await page.evaluate(() => [...document.querySelectorAll('#minutesContainer .mn-list tbody td')].map(td => td.innerText.trim()));
  R.ok(row[3] !== 'Not yet' && row[3].length > 0, 'the list shows the day it was emailed: ' + row[3]);
}
// ── 5. the PDF: the record, in the house document kit, no red ──
{
  // what the page is built from, read through the house kit as the client notes suite does
  const t = await page.evaluate(() => {
    const mk = window._mkPdf, log = [], cols = [];
    window._mkPdf = function (title) { const K = mk.apply(null, arguments); log.push('title: ' + title);
      ['section', 'text', 'kv'].forEach(n => { const f = K[n]; K[n] = function (a, b, c) { log.push(n + ': ' + String(a) + (n === 'kv' ? (' = ' + String(b == null ? '' : b)) : ''));
        const o = n === 'text' ? c : (n === 'section' ? { color: b } : null); if (o && o.color) cols.push(o.color); return f.apply(this, arguments); }; });
      const tf = K.table; K.table = function (c, rows, o) { log.push('table: ' + c.map(x => x.header).join('|') + ' :: ' + rows.map(r => r.map(x => (x && x.text !== undefined) ? x.text : x).join('|')).join(' // '));
        rows.forEach(r => r.forEach(x => { if (x && x.color) cols.push(x.color); })); if (o && o.headFill) cols.push(o.headFill); return tf.apply(this, arguments); };
      return K; };
    let p; try { p = _mnPdf(S.minutes[0]); } finally { window._mkPdf = mk; }
    return { log, cols, size: p.blob.size, fname: p.fname };
  });
  const has = re => t.log.some(l => re.test(l));
  R.ok(t.size > 2000 && has(/^title: Meeting Minutes$/) && has(/^section: Site health and safety meeting$/) && has(/^kv: Where = Head office$/) && has(/^kv: Date = .+, 10:00$/), 'the PDF carries its title, the meeting, when and where');
  R.ok(has(/^kv: Present = Jo Fine \(Managing Director\), Sam Line \(Operations Director\), Pat Reed \(Site Supervisor\)$/) && has(/^kv: Apologies = Alex Morgan$/), 'who was present, with their roles, and the apologies');
  R.ok(has(/^section: Notes$/) && has(/^text: Reviewed the scaffold inspection/) && has(/^table: ACTION\|WHO\|BY WHEN :: Book the refresher training\|Pat Reed\|.+ \/\/ Replace the first aid kit\|not named\|no date$/) && has(/^kv: Next meeting = /), 'the notes, the actions table with any gap said plainly, and the next meeting');
  R.ok(!t.cols.some(c => Array.isArray(c) && c[0] > 150 && c[1] < 90 && c[2] < 90), 'nothing on it is drawn in red: ' + JSON.stringify(t.cols));
}
// ── 6. an empty page is not kept ──
{
  await page.click('#minutesContainer button[onclick="mnNew()"]'); await wait(page, 200);
  await page.click('#minutesContainer button[onclick="mnClose()"]'); await wait(page, 200);
  R.ok(await page.evaluate(() => S.minutes.length) === 1, 'New minutes closed with nothing written is not kept');
}
// ── 7. delete goes to the bin, and restores ──
{
  await page.click('#minutesContainer .mn-list tr.mn-row'); await wait(page, 200);
  await page.click('#minutesContainer button[onclick^="mnDelete"]'); await wait(page, 250);
  const t = await page.evaluate(() => ({ n: S.minutes.length, bin: (S.recycleBin || []).filter(e => e.kind === 'minutes').map(e => e.label), list: document.getElementById('minutesContainer').innerText }));
  R.ok(t.n === 0 && t.bin.length === 1 && /^Site health and safety meeting - /.test(t.bin[0]) && /No minutes yet/.test(t.list), 'Delete takes them off the list and into Restore and bin: ' + t.bin[0]);
  const back = await page.evaluate(() => { const e = S.recycleBin.find(x => x.kind === 'minutes'); restoreBinItem(e.id); switchTab('minutes'); return { n: S.minutes.length, title: (S.minutes[0] || {}).title, label: _binLabel(e) }; });
  R.ok(back.n === 1 && back.title === 'Site health and safety meeting' && back.label === 'Meeting minutes', 'restored from the bin, they are back as they were');
}
// ── 8. the backup carries them ──
R.ok(await page.evaluate(() => _IMPORT_KEYS.includes('minutes')), 'Backup (JSON) and its import carry the minutes with the rest of the client record');
R.ok(await page.evaluate(() => REPORT_DOCS.filter(r => r.title === 'Meeting Minutes').map(r => r.key).join()) === 'meetingMinutes', 'one Meeting Minutes entry in document control, shared with the leadership meeting minutes - never two rows of the same name');
// ── 9. the client's view never shows them ──
{
  const t = await page.evaluate(() => { setViewMode('management'); const o = { btn: _sjBtnShown('minutes'), subj: _sjSubjects().some(s => s.k === 'notes') }; setViewMode('consultant'); o.back = _sjBtnShown('minutes'); return o; });
  R.ok(!t.btn && !t.subj && t.back, 'in the client\'s view there is no Meeting minutes tab and no Notes and review; back as consultant it returns');
}
// ── 10. read only: read, download, nothing to change ──
{
  const t = await page.evaluate(() => { const keep = window._roLocked; window._roLocked = () => true; switchTab('minutes');
    const o = { add: !!document.querySelector('#minutesContainer button[onclick="mnNew()"]') };
    mnOpen(S.minutes[0].id);
    const c = document.getElementById('minutesContainer');
    o.inputs = [...c.querySelectorAll('input,textarea')].filter(i => i.type !== 'hidden').every(i => i.disabled);
    o.btns = [...c.querySelectorAll('.mn-foot button')].map(b => b.textContent.trim());
    o.adds = c.querySelectorAll('button[onclick^="mnAdd"],button[onclick^="mnDel"]').length;
    const before = JSON.stringify(S.minutes); mnSet(S.minutes[0].id, 'notes', 'changed'); o.same = JSON.stringify(S.minutes) === before;
    mnClose(); window._roLocked = keep; renderMinutes(); return o; });
  R.ok(!t.add && t.inputs && t.adds === 0, 'read only: no New minutes, every field locked, nothing to add or take off');
  R.ok(t.btns.join() === '⭳ Download the minutes' && t.same, 'only Download is offered, and nothing can be changed');
}
// ── 11. first use: nobody known, nobody to email ──
{
  await seed(page, { company: { tradingName: 'Testing Client Ltd', slt: [], personnel: [] } }, 'cockpit');
  await page.evaluate(() => { delete S.minutes; _mnOpen = ''; window.__links = []; switchTab('minutes'); });
  await page.click('#minutesContainer button[onclick="mnNew()"]'); await wait(page, 200);
  const t = await page.evaluate(() => ({ team: !!document.querySelector('#minutesContainer button[onclick^="mnAddTeam"]'), line: document.getElementById('mnTo').textContent }));
  R.ok(!t.team && t.line === 'Nobody present has an email address yet: add them above, or on the email itself.', 'with no leadership team there is no team button, and it says nobody has an email yet');
  await toasts();
  await page.click('#minutesContainer button[onclick^="mnEmail"]'); await wait(page, 200);
  R.ok((await toasts()).includes('Nothing written yet. Type the minutes first.') && !(await page.evaluate(() => window.__links.length)), 'Email with nothing written says so and opens nothing');
  await typeIn('#mn-notes', 'A short call.');
  await page.click('#minutesContainer button[onclick^="mnEmail"]'); await wait(page, 300);
  const link = await page.evaluate(() => window.__links[0] || '');
  R.ok(link.startsWith('mailto:?subject=Minutes%20-%20Meeting%20-%20') && (await toasts()).some(x => /Nobody present has an email address, so add them on the email\.$/.test(x)), 'with nobody to send to, the email opens blank for addresses, and it says so');
}

await R.done(browser, errors);
