// ══════════════════════════════════════════════════════════════
//  A note made from an action by mistake can be restored (Simon, 16 December
//  2026: "i have made a risk a note ... i cant seem to restore it back ... i
//  made a mistake and it needs to be put back"). In the user's order: an open
//  action on a risk, with an owner, a date, a status, a control and a history
//  -> Make this a note on the Top 5 page -> it sits in Triage's Risk notes ->
//  Restore the action there -> it is back on the plan exactly as it was, with
//  the restore on its trail -> off Triage and off the risk's notes -> reload.
//  Then from the risk card's notes box, a note written as a note (Make this an
//  action, as before), read only (no buttons), and the client's view (none).
//  Run: node test/ui/note-restore.test.mjs
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter } from './harness.mjs';

const R = reporter('Notes - a mistaken note restored as the action it was');
const { browser, page, errors } = await openApp({ width: 1366, height: 900 });
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
await seed(page, { company: { tradingName: 'Testing Client Ltd' }, riskProfile: [
  { id: 'r1', activity: 'Safeguarding on client premises', hazard: 'Safeguarding', likelihood: '4', severity: '4', targetLikelihood: '2', targetSeverity: '3',
    actions: [{ id: 'c1', desc: 'Records of past incidents reviewed before work starts', hideFromPlan: true, status: 'Not started' },
      { id: 'a1', desc: 'Obtain information on past incidents', owner: 'Jo Fine', due: day(12), status: 'In progress', priority: 'High', forCtl: 'c1',
      log: [{ type: 'raised', text: 'Raised at the review', by: 'AHS consultant', at: '2026-12-01T10:00:00Z' }, { type: 'comment', text: 'Asked the office manager', by: 'Jo Fine', at: '2026-12-08T10:00:00Z' }] },
      { id: 'a2', desc: 'Check the vetting records', owner: 'Sam Line', due: day(20), status: 'Not started', priority: 'High' }] }] }, 'cockpit');
await page.evaluate(() => { Auth.user = () => ({ id: 'c1', name: 'AHS consultant', role: 'consultant' }); applyViewMode();
  window.__toasts = []; window.__keepToast = showToast; window.showToast = (m, ...a) => { window.__toasts.push(String(m)); return window.__keepToast(m, ...a); }; });
const toasts = () => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const risk = () => page.evaluate(() => JSON.parse(JSON.stringify(S.riskProfile.find(r => r.id === 'r1'))));
const before = (await risk()).actions.find(a => a.id === 'a1');

// ── 1. the action made a note, as on the Top 5 page ──
{
  await page.evaluate(() => remFromAction('r1', 'a1')); await wait(page, 300);
  const r = await risk();
  R.ok(!r.actions.some(a => a.id === 'a1') && r.remNotes.length === 1 && r.remNotes[0].text === 'Obtain information on past incidents' && r.remNotes[0].fromAction, 'Make this a note takes it off the plan and keeps it as a note, with the action it was');
}
// ── 2. Triage's Risk notes: Restore the action ──
{
  await page.evaluate(() => { try { _riskCloseModal(); } catch (e) {} switchTab('triage'); }); await wait(page, 300);
  const t = await page.evaluate(() => { const box = document.getElementById('triageNotes'); const b = [...box.querySelectorAll('button')].find(x => /Restore the action/.test(x.textContent));
    return { has: /Obtain information on past incidents/.test(box.innerText), btn: !!b, tip: b ? b.title : '', heads: [...box.querySelectorAll('th')].length }; });
  R.ok(t.has && t.btn && /exactly as it was/.test(t.tip), 'Triage lists the note with a Restore the action button: ' + t.tip);
  await toasts();
  await page.evaluate(() => [...document.querySelectorAll('#triageNotes button')].find(x => /Restore the action/.test(x.textContent)).click()); await wait(page, 300);
  const r = await risk(), a = r.actions.find(x => x.id === 'a1') || {}, tt = await toasts();
  R.ok(!!a.id && a.desc === before.desc && a.owner === before.owner && a.due === before.due && a.status === 'In progress' && a.priority === 'High' && a.forCtl === 'c1', 'the action is back with its own id, words, owner, date, status, priority and control');
  R.ok(a.log.length === 3 && a.log[0].text === 'Raised at the review' && a.log[1].text === 'Asked the office manager' && /^Restored from a note/.test(a.log[2].text), 'its history is all there, with the restore added at the end');
  R.ok(!(r.remNotes || []).length && r.actions.length === 3 && (r.log || []).some(l => /^Note restored as the action it was: Obtain information/.test(l.text)), 'the note is gone, nothing is doubled, and the risk\'s own trail says what happened');
  R.ok(tt.includes('✓ Restored - the action is back on the plan as it was'), 'it says so: ' + tt.join(' | '));
  const tri = await page.evaluate(() => document.getElementById('triageNotes').innerText);
  R.ok(!/Obtain information on past incidents/.test(tri) && /No open notes on any risk/.test(tri), 'Triage no longer lists it');
  const plan = await page.evaluate(() => _execActions().some(x => x.desc === 'Obtain information on past incidents'));
  R.ok(plan, 'it is on the Action Plan again');
}
// ── 3. reload ──
{
  await page.evaluate(() => saveData()); await wait(page, 300);
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400);
  await page.evaluate(() => { Auth.user = () => ({ id: 'c1', name: 'AHS consultant', role: 'consultant' }); applyViewMode(); });
  const a = (await risk()).actions.find(x => x.id === 'a1') || {};
  R.ok(a.status === 'In progress' && a.due === before.due && a.log.length === 3, 'after a reload it is still back as it was');
}
// ── 4. its control gone in the meantime: it comes back on its own ──
{
  await page.evaluate(() => { remFromAction('r1', 'a1'); const r = S.riskProfile.find(x => x.id === 'r1'); r.actions = r.actions.filter(a => a.id !== 'c1'); });
  const nid = (await risk()).remNotes[0].id;
  await page.evaluate(n => remToAction('r1', n), nid); await wait(page, 200);
  const a = (await risk()).actions.find(x => x.id === 'a1') || {};
  R.ok(a.id === 'a1' && !a.forCtl && a.status === 'In progress', 'if its control has gone since, it is restored without it, everything else as it was');
}
// ── 5. the risk card's notes box: the same buttons ──
{
  await page.evaluate(() => { remFromAction('r1', 'a2'); const r = S.riskProfile.find(x => x.id === 'r1'); r.remNotes.push({ id: 'rn_plain', text: 'Ring the client about the visit', who: 'Jo Fine', createdAt: new Date().toISOString(), createdBy: 'AHS consultant', doneAt: '', fromAction: null }); });
  const t = await page.evaluate(() => { const h = _remBlockHTML(S.riskProfile.find(r => r.id === 'r1'), 'card'); const d = document.createElement('div'); d.innerHTML = h;
    return [...d.querySelectorAll('.rem-row')].map(x => x.querySelector('.rem-t div').textContent + ' -> ' + (x.querySelector('button') || {}).textContent); });
  R.ok(t.join(' | ') === 'Check the vetting records -> Restore the action | Ring the client about the visit -> Make this an action', 'on the risk card a note that was an action offers Restore the action; one written as a note, Make this an action: ' + t.join(' | '));
  await page.evaluate(() => remToAction('r1', 'rn_plain')); await wait(page, 200);
  const r = await risk(), made = r.actions.find(a => a.desc === 'Ring the client about the visit') || {};
  R.ok(made.status === 'Not started' && made.owner === 'Jo Fine' && !made.due && made.id !== 'rn_plain', 'a note written as a note still becomes a new open action, as before');
}
// ── 6. read only, and the client's view ──
{
  const t = await page.evaluate(() => { const keep = window._roLocked; window._roLocked = () => true; switchTab('triage');
    const o = { tri: document.querySelectorAll('#triageNotes button[onclick^="remToAction"]').length, card: (_remBlockHTML(S.riskProfile.find(r => r.id === 'r1'), 'card').match(/remToAction/g) || []).length };
    window._roLocked = keep; setViewMode('management'); o.client = _remBlockHTML(S.riskProfile.find(r => r.id === 'r1'), 'card'); setViewMode('consultant'); return o; });
  R.ok(t.tri === 0 && t.card === 0, 'read only: the notes show with no Restore or Make this an action');
  R.ok(t.client === '', 'the client\'s view shows no notes at all');
}

await R.done(browser, errors);
