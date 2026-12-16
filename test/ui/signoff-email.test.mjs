// ══════════════════════════════════════════════════════════════
//  Each employee's email address, on the sign-off register (Simon, 16
//  December 2026: "capture the employees email address so we have a unique
//  identifier and it becomes easier to send them the sign off links").
//  Followed in Simon's order: a list brought in from a spreadsheet, a second
//  list straight out of Outlook, an address typed on the card (a wrong one
//  and a taken one refused), the register exported and imported by address,
//  Issue with an Email button for each person and only their own link in it,
//  read only, a reload. Names are made up.
//  Run: npm run test:ui
// ══════════════════════════════════════════════════════════════
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Sign-off register - employee email addresses');
const { browser, page, errors } = await openApp();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pso-email-'));
const file = (name, text) => { const f = path.join(tmp, name); fs.writeFileSync(f, text); return f; };

await seed(page, { company: { legalName: 'Example Garage Service' },
  policySignoff: { policies: [
      { id: 'p1', title: 'Health and Safety Policy', type: 'Policy', version: '4', delivered: '2026-09-01', riskIds: [] },
      { id: 'p3', title: 'Slips, trips and falls on the level', type: 'Toolbox talk', delivered: '2026-09-20', riskIds: [] } ],
    staff: [], signed: {}, log: [], logMigrated: true } }, 'signoff');

const kit = () => page.evaluate(() => {
  Auth.isSignedIn = () => true; Auth.activeTenantId = () => 'et';
  Auth.saveToServer = async () => ({ updatedAt: new Date().toISOString() });   // the server says saved
  window.__n = 0; window.__mail = [];
  window._psoOpenMail = h => { window.__mail.push(h); };
  window._psoApi = async (p, body) => {
    if (/\/api\/signoff\/invite/.test(p)) return { ok: true, status: 200, data: { ok: true, expiresDays: 60,
      invites: body.items.map(it => ({ id: 'inv_' + (++window.__n), staffId: it.staffId, policyId: it.policyId, url: 'https://example.test/s/tok' + window.__n })) } };
    if (/\/api\/signoff\/status/.test(p)) return { ok: true, status: 200, data: { ok: true, invites: [] } };
    return { ok: false, status: 404, data: {} };
  };
  window.__files = [];
  if (!window.__urlKept) { window.__urlKept = URL.createObjectURL; URL.createObjectURL = b => { window.__lastBlob = b; return 'blob:caught'; }; URL.revokeObjectURL = () => {}; }
  if (!window.__clickKept) { window.__clickKept = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__files.push({ name: this.download, blob: window.__lastBlob }); return; } return window.__clickKept.call(this); }; }
  window.__toast = () => (document.querySelector('#toast') || {}).textContent || '';
  window.__btn = re => [...document.querySelectorAll('#signoffContainer button')].find(b => re.test(b.textContent));
  window.__who = () => _psoState().staff.map(s => s.name + '<' + (s.email || '') + '>' + (s.role ? '[' + s.role + ']' : '')).join(' | ');
});
await kit();
await page.evaluate(() => renderPolicySignoff()); await wait(page, 300);
const upload = async (sel, f) => { const h = await page.$(sel); await h.uploadFile(f); await wait(page, 500); };

// ── 1. first use: the Employees card offers a list, and nobody is on it ──
{
  const t = await page.evaluate(() => { const b = __btn(/From a list \(CSV\)/), inp = document.getElementById('psoStaffCsv');
    return { b: !!b, title: b ? b.title : '', inp: !!inp, acc: inp ? inp.accept : '', empty: /No employees added yet/.test(document.getElementById('signoffContainer').textContent) }; });
  R.ok(t.b && t.inp && /\.csv/.test(t.acc) && t.empty, 'first use: the Employees card has + From a list (CSV) beside + From training matrix, and nobody listed yet');
  R.ok(/Name, Role, Email/.test(t.title) && /nobody is removed/.test(t.title), 'its hover text says what the file needs and that nobody is removed');
}

// ── 2. a list from a spreadsheet: header row, a role with a comma, a wrong address, a line with no name ──
{
  await upload('#psoStaffCsv', file('staff.csv', '﻿"Name","Role","Email"\r\n"Mick Kane","Workshop Supervisor","mick.kane@example.test"\r\n'
    + '"Priya Nair","Fitter, MOT tester","Priya.Nair@Example.test"\r\n"Chloe Barrett","Office","chloe.barrett at example"\r\n,,"nobody@example.test"\r\n'));
  const t = await page.evaluate(() => ({ who: __who(), toast: __toast(), boxes: [...document.querySelectorAll('#signoffContainer input[placeholder="Email address"]')].map(x => x.value).join(',') }));
  R.ok(t.who === 'Mick Kane<mick.kane@example.test>[Workshop Supervisor] | Priya Nair<Priya.Nair@Example.test>[Fitter, MOT tester] | Chloe Barrett<>[Office]', 'three people added with their roles and addresses; the wrong address left off: ' + t.who);
  R.ok(/✓ 3 employees added · 1 address left out \(not an email address\) · 1 line with no name skipped/.test(t.toast), 'and the message says so: ' + t.toast);
  R.ok(t.boxes === 'mick.kane@example.test,Priya.Nair@Example.test,', 'each line on the card shows its address in the Email address box');
}

// ── 3. a second list straight out of Outlook: First name / Last name / E-mail Address ──
{
  await upload('#psoStaffCsv', file('outlook.csv', '"First Name","Last Name","E-mail Address","Job Title"\r\n"Michael","Kane","MICK.KANE@example.test","Supervisor"\r\n'
    + '"Chloe","Barrett","chloe.barrett@example.test","Office Manager"\r\n"Priya","Nair","priya.nair2@example.test",""\r\n"Tom","Ashworth","tom.ashworth@example.test","Apprentice"\r\n'));
  const t = await page.evaluate(() => ({ who: __who(), toast: __toast() }));
  R.ok(/Mick Kane<mick\.kane@example\.test>\[Workshop Supervisor\]/.test(t.who), 'Mick is found by his address (in capitals here) and nothing typed is changed - not his name, not his role');
  R.ok(/Chloe Barrett<chloe\.barrett@example\.test>\[Office\]/.test(t.who), 'Chloe, found by name with no address yet, has her address filled in and keeps her role');
  R.ok(/Priya Nair<Priya\.Nair@Example\.test>/.test(t.who) && !/priya\.nair2/.test(t.who), 'Priya, same name but another address already on her, is left alone');
  R.ok(/Tom Ashworth<tom\.ashworth@example\.test>\[Apprentice\]/.test(t.who) && t.who.split(' | ').length === 4, 'Tom is added - four on the register, nobody doubled');
  R.ok(/✓ 1 employee added, 1 filled in, 1 already listed · left alone \(same name, another address already on the register\): Priya Nair/.test(t.toast), 'the message: ' + t.toast);
  await upload('#psoStaffCsv', file('again.csv', 'Name,Email\r\nTom Ashworth,tom.ashworth@example.test\r\n'));
  R.ok(/^0 employees added, 1 already listed$/.test(await page.evaluate(() => __toast())), 'the same list twice adds nobody, and says so');
}

// ── 4. typing on the card: a wrong address and a taken one are refused; a good one is kept ──
{
  const t = await page.evaluate(async () => {
    const box = n => [...document.querySelectorAll('#signoffContainer input[placeholder="Email address"]')][n];
    const put = (n, v) => { const b = box(n); b.value = v; b.dispatchEvent(new Event('change', { bubbles: true })); return { val: b.value, toast: __toast() }; };
    const r = {};
    r.bad = put(2, 'tom at example'); r.badKept = _psoState().staff[2].email;
    r.taken = put(3, 'Mick.Kane@example.test'); r.takenKept = _psoState().staff[3].email;
    r.good = put(2, '  chloe.b@example.test '); r.goodKept = _psoState().staff[2].email;
    r.gone = put(3, ''); r.goneKept = 'email' in _psoState().staff[3];
    put(3, 'tom.ashworth@example.test');
    return r; });
  R.ok(/"tom at example" is not an email address - not saved/.test(t.bad.toast) && t.bad.val === 'chloe.barrett@example.test' && t.badKept === 'chloe.barrett@example.test', 'a wrong address is refused and the box goes back to the one saved');
  R.ok(/Mick\.Kane@example\.test is already on Mick Kane - each employee needs their own address/.test(t.taken.toast) && t.takenKept === 'tom.ashworth@example.test', 'an address already on someone else is refused, whatever its capitals: ' + t.taken.toast);
  R.ok(t.good.val === 'chloe.b@example.test' && t.goodKept === 'chloe.b@example.test', 'a good address is kept, trimmed');
  R.ok(t.gone.val === '' && t.goneKept === false, 'emptying the box takes the address off');
}

// ── 5. the register exported: an Email column after Role ──
{
  const t = await page.evaluate(async () => { __files.length = 0; exportSignoffRegister(); const f = __files[0]; return f ? await f.blob.text() : ''; });
  const lines = t.replace(/^﻿/, '').split('\r\n');
  R.ok(lines[0] === '"Employee","Role","Email","Health and Safety Policy","Slips, trips and falls on the level [Toolbox talk]"', 'the export header: Employee, Role, Email, then the items');
  R.ok(lines[1] === '"Mick Kane","Workshop Supervisor","mick.kane@example.test","",""', 'and each line carries the address: ' + lines[1]);
}

// ── 6. the register imported: found by address even when the name was changed; an older file still goes by name ──
{
  await page.evaluate(() => { _psoState().staff[0].name = 'Michael Kane'; renderPolicySignoff(); });
  await upload('#psoCsvInput', file('reg.csv', '﻿"Employee","Role","Email","Health and Safety Policy","Slips, trips and falls on the level [Toolbox talk]"\r\n'
    + '"Mick Kane","Workshop Supervisor","mick.kane@example.test","2026-10-01",""\r\n"Someone Else","","nobody@example.test","2026-10-02",""\r\n'));
  const t = await page.evaluate(() => { const p = _psoState(), id = n => p.staff.find(s => s.name === n).id;
    return { mick: p.signed[id('Michael Kane') + '|p1'] || '', toast: __toast(), n: p.staff.length }; });
  R.ok(t.mick === '2026-10-01', 'the row for "Mick Kane" lands on Michael Kane, found by his address');
  R.ok(/✓ Register imported - 1 signature set · 1 row skipped \(employee not listed\)/.test(t.toast) && t.n === 4, 'an address nobody has is skipped, as before, and nobody is added: ' + t.toast);
  await upload('#psoCsvInput', file('old.csv', '"Employee","Role","Health and Safety Policy","Slips, trips and falls on the level [Toolbox talk]"\r\n"Tom Ashworth","Apprentice","","2026-10-05"\r\n'));
  const t2 = await page.evaluate(() => { const p = _psoState(), id = p.staff.find(s => s.name === 'Tom Ashworth').id; return { tom: p.signed[id + '|p3'] || '', toast: __toast() }; });
  R.ok(t2.tom === '2026-10-05' && /1 signature set/.test(t2.toast), 'an export from before the Email column still imports by name');
}

// ── 7. Issue: the address on the list, then an Email button for each person with only their own link ──
{
  const t = await page.evaluate(async () => {
    openSignoffSend('p1'); await new Promise(r => setTimeout(r, 150)); const ov = document.getElementById('psoSendOv');
    const list = [...ov.querySelectorAll('.pso-pick')].map(l => l.textContent.replace(/\s+/g, ' ').trim());
    ov.querySelectorAll('input[data-staff]').forEach(x => { x.checked = true; });
    [...ov.querySelectorAll('button')].find(b => /Make the links/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 300));
    const rows = [...ov.querySelectorAll('.pso-link')].map(r => ({ txt: r.textContent.replace(/\s+/g, ' ').trim(), email: [...r.querySelectorAll('button')].find(b => /^Email$/.test(b.textContent)) || null, url: r.querySelector('input').value }));
    const pr = rows.find(r => /Priya/.test(r.txt)), mk = rows.find(r => /Michael/.test(r.txt));
    __mail.length = 0; mk.email.click(); const after = mk.email.textContent;
    return { list, rows: rows.map(r => r.txt + (r.email ? ' [Email]' : '')), mail: __mail[0] || '', after, others: rows.filter(r => r !== mk).map(r => r.url), mine: mk.url, priya: !!(pr && pr.email),
      note: (ov.querySelector('.pso-note') || {}).textContent || '', title: mk.email.title };
  });
  R.ok(t.list.some(x => /Michael Kane Workshop Supervisor mick\.kane@example\.test/.test(x)) && t.list.some(x => /Tom Ashworth Apprentice tom\.ashworth/.test(x)), 'the who-to-ask list shows each person\'s address beside their name');
  R.ok(t.rows.length === 4 && t.rows.filter(r => /\[Email\]$/.test(r)).length === 4, 'four links made, an Email button on each: ' + t.rows.join(' / '));
  const m = t.mail.match(/^mailto:([^?]*)\?subject=([^&]*)&body=(.*)$/) || [];
  R.ok(m[1] === 'mick.kane@example.test', 'Email opens a new message to that person: ' + (m[1] || t.mail.slice(0, 60)));
  R.ok(decodeURIComponent(m[2] || '') === 'Please confirm you have read Health and Safety Policy (version 4)', 'with the same subject as before');
  const body = decodeURIComponent(m[3] || '');
  R.ok(body.indexOf('Michael Kane: ' + t.mine) >= 0 && t.others.every(u => body.indexOf(u) < 0), 'and only their own link in it - nobody else\'s');
  R.ok(/Please read Health and Safety Policy \(version 4\) and confirm/.test(body) && /This is a record .+ keeps to show/.test(body), 'the message is the usual wording');
  R.ok(t.after === 'Opened ✓', 'the button then reads Opened ✓, so it is clear who has been sent theirs');
  R.ok(/Email opens a new message to that person in your own email, with only their link in it/.test(t.note), 'the note under the message says what Email does');
}

// ── 8. someone with no address: no Email button, a plain "no email" instead; Open in email still works ──
{
  const t = await page.evaluate(async () => {
    document.getElementById('psoSendOv').remove();
    delete _psoState().staff.find(s => s.name === 'Tom Ashworth').email;
    openSignoffSend('p3'); await new Promise(r => setTimeout(r, 150)); const ov = document.getElementById('psoSendOv');
    ov.querySelectorAll('input[data-staff]').forEach(x => { x.checked = /Tom|Priya/.test(x.closest('label').textContent); });
    [...ov.querySelectorAll('button')].find(b => /Make the links/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 300));
    const tom = [...ov.querySelectorAll('.pso-link')].find(r => /Tom/.test(r.textContent));
    __mail.length = 0; [...ov.querySelectorAll('button')].find(b => /Open in email/.test(b.textContent)).click();
    const r = { tomBtn: !![...tom.querySelectorAll('button')].find(b => /^Email$/.test(b.textContent)), tomNote: (tom.querySelector('small') || {}).textContent || '', all: __mail[0] || '' };
    ov.remove(); return r; });
  R.ok(!t.tomBtn && t.tomNote === 'no email', 'Tom, with no address, has "no email" where the button would be');
  R.ok(/^mailto:\?subject=Please%20confirm%20you%20have%20read%20Slips/.test(t.all), 'Open in email still opens the whole message with no address on it, as before');
}

// ── 9. read only: the boxes cannot be typed in and the list is not offered ──
{
  const t = await page.evaluate(() => { const keep = window._roLocked; window._roLocked = () => true; renderPolicySignoff();
    const boxes = [...document.querySelectorAll('#signoffContainer input[placeholder="Email address"]')];
    const r = { n: boxes.length, dis: boxes.every(b => b.disabled), list: !!__btn(/From a list/), before: _psoState().staff[0].email };
    const b = document.createElement('input'); b.value = 'x@example.test'; setSignoffStaffEmail(_psoState().staff[0].id, b); r.after = _psoState().staff[0].email;
    window._roLocked = keep; renderPolicySignoff(); return r; });
  R.ok(t.n === 4 && t.dis && !t.list, 'read only: four address boxes shown but locked, and no From a list');
  R.ok(t.after === t.before, 'and nothing can be changed through them');
}

// ── 10. reload: every address is still there ──
await page.evaluate(() => saveData()); await wait(page, 300);
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"', { timeout: 30000 });
await wait(page, 500); await kit();
{
  const t = await page.evaluate(async () => { switchTab('signoff'); renderPolicySignoff(); await new Promise(r => setTimeout(r, 300));
    return { who: __who(), boxes: [...document.querySelectorAll('#signoffContainer input[placeholder="Email address"]')].map(x => x.value).join(',') }; });
  R.ok(t.who === 'Michael Kane<mick.kane@example.test>[Workshop Supervisor] | Priya Nair<Priya.Nair@Example.test>[Fitter, MOT tester] | Chloe Barrett<chloe.b@example.test>[Office] | Tom Ashworth<>[Apprentice]', 'after a reload every address is kept: ' + t.who);
  R.ok(t.boxes === 'mick.kane@example.test,Priya.Nair@Example.test,chloe.b@example.test,', 'and shown in the boxes');
}

fs.rmSync(tmp, { recursive: true, force: true });
await R.done(browser, errors);
