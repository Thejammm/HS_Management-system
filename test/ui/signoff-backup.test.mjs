// ══════════════════════════════════════════════════════════════
//  The sign-off register's two new records (Simon, 16 December 2026):
//  "im scared the responses wont come back right is there a way to track
//  these on a excel ... so i always have a back up", and "the final
//  declaration report ... needs to be per employee so i know what and who
//  have signed off what".
//  - Links and replies (Excel): every link made, straight from the server's
//    own record, with whether each reply has reached the register.
//  - By employee (PDF): each employee, every item, signed or not, when, how.
//  Followed in Simon's order: issue, they confirm, one link runs out, he
//  ticks one in person, downloads the backup, a reply not yet brought in is
//  flagged, then the record by employee - withdrawn and expired included -
//  offline, read only, a reload and a first use with nothing on it.
//  The server is played by a stand-in for /api/signoff, as in the other
//  sign-off suites; the real route is unchanged.
//  Run: npm run test:ui
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Sign-off register - the Links and replies backup and the record by employee');
const { browser, page, errors } = await openApp();

const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
const STATE = { company: { legalName: 'Example Garage Service' },
  policySignoff: { policies: [
      { id: 'p1', title: 'Health and Safety Policy', type: 'Policy', version: '4', delivered: '2026-09-01', riskIds: [] },
      { id: 'p2', title: 'Workshop risk assessment', type: 'Risk assessment', version: '2', delivered: '2025-10-01', riskIds: [] },
      { id: 'p3', title: 'Slips, trips and falls on the level', type: 'Toolbox talk', delivered: '2026-09-20', riskIds: [], content: '1. Spot it, stop it, clean it.' } ],
    staff: [{ id: 's1', name: 'Mick Kane', role: 'Workshop Supervisor' }, { id: 's2', name: 'Priya Nair', role: 'Fitter' }, { id: 's3', name: 'Chloe Barrett', role: 'Office' }],
    signed: {}, log: [], logMigrated: true } };
await seed(page, STATE, 'signoff');

// the stand-in server, the file catcher and the PDF catcher (put back after a reload)
const kit = () => page.evaluate(() => {
  Auth.isSignedIn = () => true; Auth.activeTenantId = () => 'et';
  if (!window.__srv) window.__srv = { invites: [], down: false, n: 0 };
  window._psoApi = async (path, body) => {
    if (window.__srv.down) return { ok: false, status: 0, data: { error: 'network' } };
    if (/\/api\/signoff\/invite/.test(path)) {
      const out = body.items.map(it => { const id = 'inv_' + (++window.__srv.n);
        window.__srv.invites.push({ id, staff_id: it.staffId, staff_name: it.staffName, staff_role: it.staffRole, policy_id: it.policyId, policy_title: it.policyTitle,
          policy_version: it.policyVersion, policy_issued: it.policyIssued, policy_link: it.policyLink, declaration: it.declaration,
          created_at: new Date().toISOString(), created_by: 'AHS consultant', expires_at: new Date(Date.now() + 60 * 864e5).toISOString(), signed_at: null, signed_name: null });
        return { id, staffId: it.staffId, policyId: it.policyId, url: 'https://example.test/s/tok' + id }; });
      return { ok: true, status: 200, data: { ok: true, invites: out, expiresDays: 60 } };
    }
    if (/\/api\/signoff\/status/.test(path)) return { ok: true, status: 200, data: { ok: true, invites: JSON.parse(JSON.stringify(window.__srv.invites)) } };
    return { ok: false, status: 404, data: {} };
  };
  window.__files = [];
  if (!window.__urlKept) { window.__urlKept = URL.createObjectURL; URL.createObjectURL = b => { window.__lastBlob = b; return 'blob:caught'; }; URL.revokeObjectURL = () => {}; }
  if (!window.__clickKept) { window.__clickKept = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__files.push({ name: this.download, blob: window.__lastBlob }); return; } return window.__clickKept.call(this); }; }
  window.__pdfs = [];
  const P = window.jspdf.jsPDF.API; if (!window.__saveKept) { window.__saveKept = P.save; P.save = function (nm) { window.__pdfs.push({ name: nm, out: this.output() }); return this; }; }
  window.__toast = () => (document.querySelector('#toast') || {}).textContent || '';
  window.__btn = re => [...document.querySelectorAll('#signoffContainer button')].find(b => re.test(b.textContent));
});
await kit();
await page.evaluate(() => renderPolicySignoff()); await wait(page, 300);

// ── 1. the register shows the two new records beside Export ──
{
  const t = await page.evaluate(() => ({ by: !!__btn(/By employee \(PDF\)/), links: !!__btn(/Links and replies \(Excel\)/), exp: !!__btn(/Export \(Excel\/CSV\)/),
    row: (__btn(/By employee/) || {}).parentElement === (__btn(/Export \(Excel/) || {}).parentElement }));
  R.ok(t.by && t.links && t.exp && t.row, 'the records row has Export, By employee (PDF) and Links and replies (Excel), side by side');
}

// ── 2. Issue the policy to all three; Mick confirms on his phone, Priya's link runs out, Chloe has not opened hers ──
{
  const t = await page.evaluate(async () => {
    openSignoffSend('p1'); await new Promise(r => setTimeout(r, 150));
    const ov = document.getElementById('psoSendOv'); ov.querySelectorAll('input[data-staff]').forEach(x => { x.checked = true; });
    [...ov.querySelectorAll('button')].find(b => /Make the links/.test(b.textContent)).click();
    await new Promise(r => setTimeout(r, 300)); ov.remove();
    const inv = window.__srv.invites, by = id => inv.find(x => x.staff_id === id);
    Object.assign(by('s1'), { signed_at: new Date(Date.now() - 3600e3).toISOString(), signed_name: 'Michael Kane' });
    by('s2').expires_at = new Date(Date.now() - 864e5).toISOString();
    // Chloe has the toolbox talk read out at the morning briefing and Simon ticks her
    toggleSignoff('s3', 'p3', true);
    return { n: inv.length };
  });
  R.ok(t.n === 3, 'the setup: three links made for the policy, one each');
}

// ── 3. Links and replies: the reply is brought in first, then every link is in the file ──
const csvOf = async () => page.evaluate(async () => { const f = window.__files.slice(-1)[0]; if (!f) return null; const u = new Uint8Array(await f.blob.arrayBuffer());
  return { name: f.name, text: await f.blob.text(), type: f.blob.type, bom: u[0] === 0xEF && u[1] === 0xBB && u[2] === 0xBF, slug: (_cockpitClientName() || 'client').replace(/[^a-z0-9]+/gi, '-').toLowerCase() }; });
const rowsOf = text => text.replace(/^﻿/, '').split('\r\n').map(l => l.match(/("([^"]|"")*")/g) ? l.match(/"((?:[^"]|"")*)"/g).map(c => c.slice(1, -1).replace(/""/g, '"')) : []);
{
  await page.evaluate(async () => { window.__files.length = 0; __btn(/Links and replies/).click(); await new Promise(r => setTimeout(r, 600)); });
  const f = await csvOf(), toast = await page.evaluate(() => __toast()), decl = await page.evaluate(() => _psoDeclarationFor(_psoState().policies[0]).replace(/\r?\n/g, ' '));
  const reg = await page.evaluate(() => ({ mick: _psoState().signed['s1|p1'] || '', trail: _psoTrail().filter(e => e.inviteId).map(e => e.staffName + '|' + e.method) }));
  R.ok(f && f.name === 'signoff-links-and-replies-' + f.slug + '-' + new Date().toISOString().slice(0, 10) + '.csv' && /text\/csv/.test(f.type), 'Links and replies downloads one CSV, named for the client and the day, as the trail export is (' + (f && f.name) + ')');
  R.ok(f && f.bom, 'it starts with the mark that tells Excel it is UTF-8');
  const rows = rowsOf(f.text), head = rows[0], body = rows.slice(1).filter(r => r.length > 1);
  R.ok(head.join('|') === 'Document|Version|Issued|Link for|Role|Link made|Made by|Expires|Status|Confirmed|Name they typed|On the register|Document location|Declaration', 'the columns: ' + head.join(', '));
  const row = nm => body.find(r => r[3] === nm) || [];
  R.ok(body.length === 3 && body.every(r => r[0] === 'Health and Safety Policy' && r[1] === '4' && /1 Sept 2026/.test(r[2])), 'one line a link, each naming the document, its version and issue date');
  R.ok(row('Mick Kane')[8] === 'Confirmed' && row('Mick Kane')[10] === 'Michael Kane' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(row('Mick Kane')[9]) && row('Mick Kane')[11] === 'Yes',
    'Mick: confirmed, the name he typed, when, and On the register: Yes (' + row('Mick Kane').slice(8, 12).join(' | ') + ')');
  R.ok(reg.mick && reg.trail.join() === 'Michael Kane|link', 'his reply was brought onto the register before the file was made, so the two agree');
  R.ok(row('Priya Nair')[8] === 'Expired, not confirmed' && row('Priya Nair')[11] === '' && row('Chloe Barrett')[8] === 'Waiting', 'Priya: expired, not confirmed; Chloe: waiting');
  R.ok(row('Chloe Barrett')[6] === 'AHS consultant' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(row('Chloe Barrett')[5]) && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(row('Chloe Barrett')[7]), 'who made each link, when, and when it runs out');
  R.ok(row('Chloe Barrett')[13] === decl && decl.length > 20, 'the declaration they are asked to confirm is on each line, in the words on their link (line breaks as spaces, as in the trail export)');
  const foot = rows.filter(r => r.length === 1).map(r => r[0]).join(' ');
  R.ok(/from the record of sign-off links kept on the Compass server: 3 links, 1 confirmed, 1 waiting, 1 expired\./.test(foot), 'the last line says where it came from and the counts: ' + foot.slice(0, 140));
  R.ok(/3 links: 1 confirmed, 1 waiting, 1 expired - every reply is on the register/.test(toast), 'and the message says every reply is on the register: ' + toast);
}

// ── 4. a reply the register has not brought in yet is flagged, and lands with Check for replies ──
{
  const t = await page.evaluate(async () => {
    const c = window.__srv.invites.find(x => x.staff_id === 's3'); Object.assign(c, { signed_at: new Date().toISOString(), signed_name: 'Chloe Barrett' });
    _psoPulling = true;                                  // a check for replies already on its way
    window.__files.length = 0; await downloadSignoffLinks(); _psoPulling = false;
    const f = window.__files.slice(-1)[0], text = f ? await f.blob.text() : '';
    const toast = __toast();
    await _psoPullSignoffs(false); await new Promise(r => setTimeout(r, 200));
    return { text, toast, after: _psoState().signed['s3|p1'] || '' };
  });
  const chloe = rowsOf(t.text).find(r => r[3] === 'Chloe Barrett') || [];
  R.ok(chloe[8] === 'Confirmed' && chloe[11] === 'Not yet - open the sign-off register to bring it in', 'a reply on the server but not yet on the register says so on its line: ' + chloe[11]);
  R.ok(/1 confirmed but not on the register yet/.test(t.toast), 'and the message says how many: ' + t.toast);
  R.ok(!!t.after, 'Check for replies then brings it onto the register');
}

// ── 5. the server out of reach, or signed out: nothing is downloaded, and it says why ──
{
  const t = await page.evaluate(async () => {
    window.__files.length = 0; window.__srv.down = true; await downloadSignoffLinks(); const t1 = __toast(), f1 = window.__files.length; window.__srv.down = false;
    Auth.isSignedIn = () => false; renderPolicySignoff(); const shown = !!__btn(/Links and replies/), by = !!__btn(/By employee/);
    await downloadSignoffLinks(); const t2 = __toast(), f2 = window.__files.length;
    Auth.isSignedIn = () => true; renderPolicySignoff();
    return { t1, f1, t2, f2, shown, by };
  });
  R.ok(t.f1 === 0 && /Could not reach the server - nothing was downloaded/.test(t.t1), 'the server out of reach: nothing downloaded, and it says so');
  R.ok(!t.shown && t.by, 'signed out: no Links and replies button (the links live on the server); By employee still there');
  R.ok(t.f2 === 0 && /Sign in first/.test(t.t2), 'and asked for anyway, it says to sign in first');
}

// ── 6. the record by employee: withdrawn and expired as well ──
{
  await page.evaluate(() => {
    window.prompt = () => 'Ticked in error';
    toggleSignoff('s3', 'p3', false);                              // Chloe's talk withdrawn, with its reason
    _psoTrail().push({ id: 'old1', at: new Date(Date.now() - 400 * 864e5).toISOString(), kind: 'acknowledged', staffId: 's2', staffName: 'Priya Nair', staffRole: 'Fitter',
      policyId: 'p2', policyTitle: 'Workshop risk assessment', policyType: 'Risk assessment', policyVersion: '2', method: 'sheet', declaration: '' });   // signed on paper 400 days ago
    _psoRebuildSigned(); saveData(); renderPolicySignoff();
  });
  await wait(page, 200);
  await page.evaluate(async () => { window.__pdfs.length = 0; __btn(/By employee/).click(); await new Promise(r => setTimeout(r, 400)); });
  const t = await page.evaluate(() => { const p = window.__pdfs.slice(-1)[0]; if (!p) return null;
    const words = (p.out.match(/\((?:[^()\\]|\\.)*\) Tj/g) || []).map(x => x.slice(1, -4).replace(/\\([()\\])/g, '$1')).join(' ');
    return { name: p.name, out: words, toast: __toast(), slug: (_cockpitClientName() || 'client').replace(/[^a-z0-9]+/gi, '-').toLowerCase() }; });
  const has = s => t && t.out.indexOf(s) >= 0;
  R.ok(t && t.name === 'acknowledgement-record-by-employee-' + t.slug + '-' + new Date().toISOString().slice(0, 10) + '.pdf', 'By employee saves one PDF, named for the client and the day (' + (t && t.name) + ')');
  R.ok(has('Acknowledgement Record by Employee') || /Acknowledgement Record by Employee/.test(t.out), 'titled Acknowledgement Record by Employee');
  R.ok(has('EVERYONE AT A GLANCE') && has('Signed everything') && has('0 of 3'), 'it opens with everyone at a glance, and how many have signed everything (0 of 3)');
  R.ok(has('MICK KANE - WORKSHOP SUPERVISOR') && has('PRIYA NAIR - FITTER') && has('CHLOE BARRETT - OFFICE'), 'then each employee in turn, by name and role');
  // the rows of one person's table, in the order they were drawn
  const block = (nm, next) => { const a = t.out.indexOf(nm), b = next ? t.out.indexOf(next) : t.out.length; return t.out.slice(a, b); };
  const mick = block('MICK KANE', 'PRIYA NAIR'), priya = block('PRIYA NAIR', 'CHLOE BARRETT'), chloe = block('CHLOE BARRETT', 'Produced from');
  R.ok(/1 of 3 signed, 2 not signed/.test(mick) && / Signed \d+ \w+ \d{4} Acknowledged by link/.test(mick), 'Mick: 1 of 3, the policy signed and how - Acknowledged by link');
  R.ok(/Expired - to sign again \d+ \w+ \d{4} Signed delivery sheet/.test(priya) && /Not signed/.test(priya), 'Priya: the risk assessment signed on paper over 12 months ago shows Expired - to sign again');
  R.ok(/Not signed - Withdrawn \d+ \w+ \d{4} - Ticked in error/.test(chloe) && / Signed \d+ \w+ \d{4} Acknowledged by link/.test(chloe), 'Chloe: the withdrawn talk says when and why; the policy she confirmed by link, Signed');
  R.ok(/Workshop risk assessment \(Risk assessment\)/.test(t.out) && /Slips, trips and falls on the level \(Toolbox talk\)/.test(t.out), 'each item says what kind it is');
  R.ok(/Record by employee created - 3 employees, 0 with everything signed/.test(t.toast), 'and the message says so: ' + t.toast);
}

// ── 7. a talk once signed stays signed: it says so in the record ──
{
  const t = await page.evaluate(async () => { toggleSignoff('s1', 'p3', true); window.__pdfs.length = 0; downloadSignoffByEmployee(); const p = window.__pdfs.slice(-1)[0];
    return p ? (p.out.match(/\((?:[^()\\]|\\.)*\) Tj/g) || []).map(x => x.slice(1, -4)).join(' ') : ''; });
  R.ok(/Signed - does not expire/.test(t), 'a toolbox talk signed shows Signed - does not expire');
}

// ── 8. read only: the records row is not shown, as with Export ──
{
  const t = await page.evaluate(() => { const keep = window._roLocked; window._roLocked = () => true; renderPolicySignoff();
    const r = { by: !!__btn(/By employee/), links: !!__btn(/Links and replies/), exp: !!__btn(/Export \(Excel/) }; window._roLocked = keep; renderPolicySignoff(); return r; });
  R.ok(!t.by && !t.links && !t.exp, 'read only: no Export, no By employee, no Links and replies - the same as before');
}

// ── 9. reload: the replies stay on the register, and the records read the same ──
await page.evaluate(() => saveData()); await wait(page, 300);
const keepSrv = await page.evaluate(() => JSON.stringify(window.__srv));
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"', { timeout: 30000 });
await wait(page, 500);
await page.evaluate(s => { window.__srv = JSON.parse(s); }, keepSrv);
await kit();
{
  const t = await page.evaluate(async () => { switchTab('signoff'); renderPolicySignoff(); await new Promise(r => setTimeout(r, 300));
    const p = _psoState(); window.__files.length = 0; await downloadSignoffLinks(); const f = window.__files.slice(-1)[0];
    return { mick: p.signed['s1|p1'] || '', chloe: p.signed['s3|p1'] || '', btns: !!__btn(/By employee/) && !!__btn(/Links and replies/), text: f ? await f.blob.text() : '', toast: __toast() }; });
  R.ok(t.mick && t.chloe && t.btns, 'after a reload both replies are still on the register, and the two records are offered');
  R.ok(/every reply is on the register/.test(t.toast) && !/Not yet/.test(t.text), 'and the backup finds every reply on it: ' + t.toast);
}

// ── 10. first use: nothing on the register, no links made ──
await seed(page, { company: { legalName: 'Example Garage Service' } }, 'signoff');
await kit();
{
  const t = await page.evaluate(async () => { window.__srv.invites = []; renderPolicySignoff();
    window.__pdfs.length = 0; downloadSignoffByEmployee(); const t1 = __toast();
    window.__files.length = 0; await downloadSignoffLinks(); const t2 = __toast();
    return { t1, t2, pdfs: window.__pdfs.length, files: window.__files.length }; });
  R.ok(t.pdfs === 0 && /Add employees and items first/.test(t.t1), 'nothing on the register: By employee says to add employees and items first');
  R.ok(t.files === 0 && /No links made yet - press Issue on an item to make them/.test(t.t2), 'no links made: Links and replies says so, and downloads nothing');
}

await R.done(browser, errors);
