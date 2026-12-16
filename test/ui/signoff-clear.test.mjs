// ══════════════════════════════════════════════════════════════
//  Clear from the server, on the sign-off register (Simon, 16 December 2026:
//  "how do i clear the stuff from the teh server when im ready to"). The
//  Links and replies backup downloads first; only finished links go - a reply
//  already on the register, or a link that ran out unconfirmed; an open link
//  and a reply not yet on the register stay; the register, its trail and the
//  records made from it are not touched. Followed in Simon's order: links
//  made, replies in, a cancel, the clear, a reply not yet brought in, the
//  server refusing, read only, a reload. The server is played by a stand-in
//  that keeps the real route's rule (test/signoff-clear.test.mjs runs the
//  real route against a real in-memory Postgres).
//  Run: npm run test:ui
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Sign-off register - Clear from the server');
const { browser, page, errors } = await openApp();
const dialogs = []; page.on('dialog', d => dialogs.push(d.message()));

await seed(page, { company: { legalName: 'Example Garage Service' },
  policySignoff: { policies: [
      { id: 'p1', title: 'Health and Safety Policy', type: 'Policy', version: '4', delivered: '2026-09-01', riskIds: [] },
      { id: 'p3', title: 'Slips, trips and falls on the level', type: 'Toolbox talk', delivered: '2026-09-20', riskIds: [], content: '1. Spot it, stop it, clean it.' } ],
    staff: [{ id: 's1', name: 'Mick Kane', role: 'Workshop Supervisor' }, { id: 's2', name: 'Priya Nair', role: 'Fitter' }, { id: 's3', name: 'Chloe Barrett', role: 'Office' }],
    signed: {}, log: [], logMigrated: true } }, 'signoff');

const kit = () => page.evaluate(() => {
  Auth.isSignedIn = () => true; Auth.activeTenantId = () => 'et';
  if (!window.__srv) window.__srv = { invites: [], down: false, clearFails: false, n: 0 };
  window.__events = [];
  window._psoApi = async (path, body) => {
    const S2 = window.__srv;
    if (S2.down) return { ok: false, status: 0, data: { error: 'network' } };
    if (/\/api\/signoff\/invite/.test(path)) {
      const out = body.items.map(it => { const id = 'inv_' + (++S2.n);
        S2.invites.push({ id, staff_id: it.staffId, staff_name: it.staffName, staff_role: it.staffRole, policy_id: it.policyId, policy_title: it.policyTitle, policy_version: it.policyVersion,
          policy_issued: it.policyIssued, policy_link: it.policyLink, declaration: it.declaration, created_at: new Date().toISOString(), created_by: 'AHS consultant',
          expires_at: new Date(Date.now() + 60 * 864e5).toISOString(), signed_at: null, signed_name: null });
        return { id, staffId: it.staffId, policyId: it.policyId, url: 'https://example.test/s/tok' + id }; });
      return { ok: true, status: 200, data: { ok: true, invites: out, expiresDays: 60 } };
    }
    if (/\/api\/signoff\/status/.test(path)) return { ok: true, status: 200, data: { ok: true, invites: JSON.parse(JSON.stringify(S2.invites)) } };
    if (/\/api\/signoff\/clear/.test(path)) {
      window.__events.push('clear');
      if (S2.clearFails) return { ok: false, status: 500, data: { error: 'server_error' } };
      const now = Date.now(), ids = new Set(body.ids || []);
      const gone = S2.invites.filter(x => ids.has(x.id) && (x.signed_at || new Date(x.expires_at).getTime() < now)).map(x => x.id);   // the route's rule
      S2.invites = S2.invites.filter(x => gone.indexOf(x.id) < 0);
      return { ok: true, status: 200, data: { ok: true, cleared: gone, kept: ids.size - gone.length } };
    }
    return { ok: false, status: 404, data: {} };
  };
  window.__files = [];
  if (!window.__urlKept) { window.__urlKept = URL.createObjectURL; URL.createObjectURL = b => { window.__lastBlob = b; return 'blob:caught'; }; URL.revokeObjectURL = () => {}; }
  if (!window.__clickKept) { window.__clickKept = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__events.push('file'); window.__files.push({ name: this.download, blob: window.__lastBlob }); return; } return window.__clickKept.call(this); }; }
  window.__pdfs = [];
  const P = window.jspdf.jsPDF.API; if (!window.__saveKept) { window.__saveKept = P.save; P.save = function (nm) { window.__pdfs.push({ name: nm, out: this.output() }); return this; }; }
  window.__toast = () => (document.querySelector('#toast') || {}).textContent || '';
  window.__btn = re => [...document.querySelectorAll('#signoffContainer button')].find(b => re.test(b.textContent));
  window.__left = () => window.__srv.invites.map(x => x.staff_name.split(' ')[0] + '/' + x.policy_id).sort().join(',');
});
await kit();
await page.evaluate(() => renderPolicySignoff()); await wait(page, 300);

// ── 1. the button sits after Links and replies, only when signed in, never read only ──
{
  const t = await page.evaluate(() => {
    const c = __btn(/Clear from the server/), l = __btn(/Links and replies/);
    const r = { here: !!c, after: !!(c && l && l.nextElementSibling === c), title: c ? c.title : '' };
    Auth.isSignedIn = () => false; renderPolicySignoff(); r.out = !!__btn(/Clear from the server/);
    Auth.isSignedIn = () => true; const keep = window._roLocked; window._roLocked = () => true; renderPolicySignoff(); r.ro = !!__btn(/Clear from the server/);
    window._roLocked = keep; renderPolicySignoff(); return r;
  });
  R.ok(t.here && t.after, 'Clear from the server sits on the records row, straight after Links and replies');
  R.ok(/backup downloads first/.test(t.title) && /open links are kept/.test(t.title), 'its hover text says the backup downloads first and open links are kept');
  R.ok(!t.out && !t.ro, 'it is not offered signed out, nor read only');
}

// ── 2. links made: the policy to all three, the talk to Mick; Mick confirms, Priya's runs out ──
{
  const t = await page.evaluate(async () => {
    const issue = async (pid, who) => { openSignoffSend(pid); await new Promise(r => setTimeout(r, 150)); const ov = document.getElementById('psoSendOv');
      ov.querySelectorAll('input[data-staff]').forEach(x => { x.checked = who.indexOf(x.getAttribute('data-staff')) >= 0; });
      [...ov.querySelectorAll('button')].find(b => /Make the links/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 300)); ov.remove(); };
    await issue('p1', ['s1', 's2', 's3']); await issue('p3', ['s1']);
    const inv = window.__srv.invites, by = (s, p) => inv.find(x => x.staff_id === s && x.policy_id === p);
    Object.assign(by('s1', 'p1'), { signed_at: new Date(Date.now() - 3600e3).toISOString(), signed_name: 'Michael Kane' });
    by('s2', 'p1').expires_at = new Date(Date.now() - 864e5).toISOString();
    await _psoPullSignoffs(false); await new Promise(r => setTimeout(r, 150));
    return { n: inv.length, mick: _psoState().signed['s1|p1'] || '', trail: _psoTrail().length };
  });
  R.ok(t.n === 4 && t.mick && t.trail === 1, 'the setup: four links, Mick\'s reply on the register (' + t.n + ' links, ' + t.trail + ' on the trail)');
}
const before = await page.evaluate(() => ({ trail: JSON.stringify(_psoTrail()), signed: JSON.stringify(_psoState().signed) }));

// ── 3. Cancel: nothing downloaded, nothing cleared ──
{
  const t = await page.evaluate(async () => { const keep = window.confirm; window.confirm = () => false; __events.length = 0; __files.length = 0;
    try { __btn(/Clear from the server/).click(); await new Promise(r => setTimeout(r, 500)); } finally { window.confirm = keep; }
    return { ev: __events.join(','), files: __files.length, left: __left() }; });
  R.ok(t.ev === '' && t.files === 0 && t.left === 'Chloe/p1,Mick/p1,Mick/p3,Priya/p1', 'Cancel: nothing downloaded and nothing cleared - all four links still on the server');
}

// ── 4. Clear: the backup first, then only the finished two go ──
{
  dialogs.length = 0;
  const t = await page.evaluate(async () => { __events.length = 0; __files.length = 0;
    __btn(/Clear from the server/).click(); await new Promise(r => setTimeout(r, 700));
    const f = __files[0]; return { ev: __events.join(','), name: f && f.name, text: f ? await f.blob.text() : '', left: __left(), toast: __toast() }; });
  const d = dialogs.join(' | ');
  R.ok(/Clear 2 finished links from the server\?/.test(d), 'it asks first: Clear 2 finished links from the server?');
  R.ok(/Removed: 1 confirmed and already on the register, 1 that ran out unconfirmed\./.test(d) && /Kept: 2 still open\./.test(d), 'and says what goes and what stays: ' + d.replace(/\s+/g, ' ').slice(40, 200));
  R.ok(/backup downloads first/.test(d) && /register, its trail and the PDFs are not changed/.test(d) && /cannot be put back on the server/.test(d), 'that the backup downloads first, the register is untouched, and it cannot be undone');
  R.ok(t.ev === 'file,clear', 'the backup is saved before anything is cleared (' + t.ev + ')');
  R.ok(/^signoff-links-and-replies-/.test(t.name || '') && (t.text.match(/\r\n"Health and Safety Policy"|\r\n"Slips, trips/g) || []).length === 4, 'the backup is the Links and replies file, with all four links in it');
  R.ok(t.left === 'Chloe/p1,Mick/p3', 'Mick\'s confirmed reply and Priya\'s run-out link are gone; the two open links stay (' + t.left + ')');
  R.ok(/✓ Cleared 2 finished links from the server, backup downloaded - kept 2 still open/.test(t.toast), 'the message: ' + t.toast);
  const after = await page.evaluate(() => ({ trail: JSON.stringify(_psoTrail()), signed: JSON.stringify(_psoState().signed) }));
  R.ok(after.trail === before.trail && after.signed === before.signed, 'the register\'s trail and ticks are exactly as they were');
  const pdf = await page.evaluate(() => { __pdfs.length = 0; downloadSignoffByEmployee(); const p = __pdfs[0];
    return p ? (p.out.match(/\((?:[^()\\]|\\.)*\) Tj/g) || []).map(x => x.slice(1, -4)).join(' ') : ''; });
  R.ok(/Signed \d+ \w+ \d{4} Acknowledged by link/.test(pdf), 'and the record by employee still shows Mick signed by link');
}

// ── 5. a reply on the server but not yet on the register is kept ──
{
  dialogs.length = 0;
  const t = await page.evaluate(async () => {
    const c = window.__srv.invites.find(x => x.staff_id === 's3'); Object.assign(c, { signed_at: new Date().toISOString(), signed_name: 'Chloe Barrett' });
    _psoPulling = true; __events.length = 0;                 // a check for replies already on its way, so this one is not in yet
    try { await clearSignoffServer(); } finally { _psoPulling = false; }
    return { ev: __events.join(','), left: __left(), toast: __toast() }; });
  R.ok(!dialogs.length && t.ev === '' && t.left === 'Chloe/p1,Mick/p3', 'nothing finished to clear: no question, no file, nothing removed');
  R.ok(/Nothing to clear - 1 still open, 1 confirmed but not on the register yet/.test(t.toast), 'and it says why: ' + t.toast);
}

// ── 6. once it is on the register, it can go ──
{
  dialogs.length = 0;
  const t = await page.evaluate(async () => { __events.length = 0; await clearSignoffServer(); await new Promise(r => setTimeout(r, 200));
    return { ev: __events.join(','), left: __left(), chloe: _psoState().signed['s3|p1'] || '', toast: __toast() }; });
  R.ok(t.chloe && /Removed: 1 confirmed and already on the register, 0 that ran out unconfirmed\./.test(dialogs.join(' ')), 'Clear brings Chloe\'s reply onto the register first, then offers it');
  R.ok(t.ev === 'file,clear' && t.left === 'Mick/p3' && /Cleared 1 finished link from the server/.test(t.toast), 'and clears it, the backup first (' + t.left + ')');
}

// ── 7. the server refuses the clear: nothing goes, and the backup is still there ──
{
  const t = await page.evaluate(async () => {
    window.__srv.invites.find(x => x.staff_id === 's1').expires_at = new Date(Date.now() - 864e5).toISOString();   // Mick's talk link runs out
    window.__srv.clearFails = true; __events.length = 0; __files.length = 0;
    try { await clearSignoffServer(); } finally { window.__srv.clearFails = false; }
    return { ev: __events.join(','), files: __files.length, left: __left(), toast: __toast() }; });
  R.ok(t.ev === 'file,clear' && t.files === 1 && t.left === 'Mick/p3', 'the server refusing: the backup was saved and nothing was removed');
  R.ok(/Could not clear - nothing was removed \(server_error\)\. The backup has downloaded\./.test(t.toast), 'and it says so: ' + t.toast);
}

// ── 8. out of reach, signed out, read only: nothing is cleared, and it says why ──
{
  const t = await page.evaluate(async () => {
    __events.length = 0; window.__srv.down = true; await clearSignoffServer(); const t1 = __toast(), e1 = __events.join(','); window.__srv.down = false;
    Auth.isSignedIn = () => false; await clearSignoffServer(); const t2 = __toast(), e2 = __events.join(','); Auth.isSignedIn = () => true;
    const keep = window._roLocked; window._roLocked = () => true; await clearSignoffServer(); const e3 = __events.join(','); window._roLocked = keep;
    return { t1, e1, t2, e2, e3, left: __left() }; });
  R.ok(t.e1 === '' && /Could not reach the server - nothing was cleared/.test(t.t1), 'the server out of reach: nothing done, and it says so');
  R.ok(t.e2 === '' && /Sign in first/.test(t.t2), 'signed out: it says to sign in first');
  R.ok(t.e3 === '' && t.left === 'Mick/p3', 'read only: nothing is done');
}

// ── 9. the last one, then nothing left ──
{
  dialogs.length = 0;
  const t = await page.evaluate(async () => { await clearSignoffServer(); const t1 = __toast(), left = __left();
    __events.length = 0; await clearSignoffServer(); return { t1, left, t2: __toast(), ev: __events.join(',') }; });
  R.ok(t.left === '' && /Cleared 1 finished link from the server, backup downloaded - kept 0 still open/.test(t.t1), 'Mick\'s run-out talk link goes: ' + t.t1);
  R.ok(t.ev === '' && /Nothing to clear - there are no links on the server/.test(t.t2), 'with the server empty it says there is nothing to clear');
}

// ── 10. reload: the register keeps every signature; the backup has nothing left to list ──
await page.evaluate(() => saveData()); await wait(page, 300);
const keepSrv = await page.evaluate(() => JSON.stringify(window.__srv));
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"', { timeout: 30000 });
await wait(page, 500);
await page.evaluate(s => { window.__srv = JSON.parse(s); }, keepSrv);
await kit();
{
  const t = await page.evaluate(async () => { switchTab('signoff'); renderPolicySignoff(); await new Promise(r => setTimeout(r, 300));
    const p = _psoState(); __files.length = 0; await downloadSignoffLinks();
    return { mick: p.signed['s1|p1'] || '', chloe: p.signed['s3|p1'] || '', trail: _psoTrail().length, files: __files.length, toast: __toast(), btn: !!__btn(/Clear from the server/) }; });
  R.ok(t.mick && t.chloe && t.trail === 2 && t.btn, 'after a reload Mick and Chloe are still signed, both trail entries kept, and Clear is still offered');
  R.ok(t.files === 0 && /No links made yet/.test(t.toast), 'and Links and replies finds nothing left on the server');
}

await R.done(browser, errors);
