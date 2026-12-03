// ══════════════════════════════════════════════════════════════
//  The subject menu and This month (Simon, 3 December 2026): eleven
//  subjects and the consultant's desk in place of the long list, the split
//  screens shown a part at a time, This month as the front page, and Backup
//  (JSON) kept in three places. Walked in the order the consultant works:
//  a first visit with nothing in it, the client's figures, an ask, something
//  found, a reload, the client's own view, the staff view, read-only, the
//  links from other screens, the backup, then every subject and tab; then
//  the risk card and the discovery questions with their sidebars, and the
//  YOU / CLIENT / STAFF switch (all three, 3 December 2026).
// ══════════════════════════════════════════════════════════════
import { openApp, seed, wait, reporter, RISKS } from './harness.mjs';

const R = reporter('Subject menu and This month');
const { browser, page, errors } = await openApp();
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const consultant = () => page.evaluate(() => { Auth.user = () => ({ id: 'c1', name: 'AHS consultant', role: 'consultant' }); setViewMode('consultant'); });
const where = () => page.evaluate(() => ({ panel: document.querySelector('.tab-panel.active').id.replace('tab-', ''), part: document.querySelector('.tab-panel.active').getAttribute('data-sjsub') || '',
  subject: (document.querySelector('#subjNav .sj-item.on') || { getAttribute: () => '' }).getAttribute('data-sj'), tab: ((document.querySelector('#subjBar .sj-tabs button.on') || {}).textContent || '') }));

// ── a first visit: nothing recorded, nothing claimed ──
await consultant();
await seed(page, { company: { tradingName: 'Testing Client Ltd' } }, 'month');
{
  const t = await page.evaluate(() => { const root = document.getElementById('monthRoot');
    return { on: document.body.classList.contains('subj-on'), subjects: [...document.querySelectorAll('#subjNav .sj-item')].map(b => b.getAttribute('data-sj')).join(),
      chips: [...root.querySelectorAll('.tm-ar .n i')].map(i => i.textContent).filter(Boolean), text: root.innerText, kpi: [...root.querySelectorAll('.tm-kpi .v')].map(v => v.textContent).join() }; });
  R.ok(t.on && t.subjects === 'month,asks,risks,legal,checks,incidents,people,docs,company,accred,reports,notes,settings', 'the consultant sees eleven subjects and the desk, in order: ' + t.subjects);
  R.ok(t.kpi === '0,0,0,0', 'an empty client: the four counts are nought (' + t.kpi + ')');
  R.ok(t.chips.every(c => c !== 'Clear' && c !== 'Outstanding'), 'a figure with nothing behind it gives no verdict, no "Clear" on an empty register (' + t.chips.join(', ') + ')');
  R.ok(/Nothing has been asked yet/.test(t.text) && /No risks on the profile yet/.test(t.text), 'parts 2 and 3 say plainly that nothing is there yet');
}

// ── the client's figures: read from the same place as the plan and the board ──
const risks = RISKS();
risks.forEach((r, i) => { r.actions = i < 2 ? [{ id: 'ra' + i, desc: ['Replace the frayed lead on the bench grinder', 'Book the LEV examination'][i], owner: 'Site manager', due: day(i ? 2 : -20), status: 'Not started' }] : []; });
await seed(page, { company: { tradingName: 'Testing Client Ltd' }, riskProfile: risks,
  actionPlan: [{ id: 'f1', desc: 'Put the extinguisher back on its bracket', owner: '', due: day(-5), status: 'Not started', source: 'Found at a visit' },
               { id: 'f2', desc: 'Sign the policy statement', owner: 'MD', due: day(-3), status: 'Complete', completedDate: day(0) }],
  incidents: [{ id: 'i1', date: day(0), type: 'Near miss', what: 'Pallet slipped', status: 'Open' }] }, 'month');
{
  const t = await page.evaluate(() => { const A = _execActions(), open = A.filter(a => a.status !== 'Complete' && a.status !== 'Accepted'), B = _boardModel();
    const root = document.getElementById('monthRoot'); const kv = [...root.querySelectorAll('.tm-kpi .v')].map(v => +v.textContent);
    const tile = l => { const a = [...root.querySelectorAll('.tm-ar')].find(x => x.querySelector('.n span').textContent === l); return a ? a.querySelector('.v').textContent.trim() : ''; };
    return { kv, open: open.length, over: open.filter(a => a.rag === 'red').length, notCtl: B.total - B.inplace, total: B.total, riskTile: tile('Risks not yet under control'), incTile: tile('Incidents this month'),
      banner: (root.querySelector('.tm-banner b') || {}).textContent || '' }; });
  R.ok(t.kv[0] === t.open && t.kv[1] === t.over && t.kv[1] === 2, 'With the client and Overdue are the plan\'s own counts (' + t.kv.slice(0, 2).join(', ') + ' = ' + t.open + ', ' + t.over + ')');
  R.ok(t.kv[2] === 1, 'Done this month counts what was closed this month (' + t.kv[2] + ')');
  R.ok(t.riskTile === t.notCtl + ' of ' + t.total, 'Risks not yet under control is the risk picture\'s own figure (' + t.riskTile + ')');
  R.ok(/^1/.test(t.incTile), 'Incidents this month reads the register (' + t.incTile + ')');
  R.ok(t.banner === '2 asks overdue', 'the line at the top says what is overdue: ' + t.banner);
}

// ── a figure opens what is behind it ──
await page.evaluate(() => { [...document.querySelectorAll('#monthRoot .tm-ar.go')][0].click(); }); await wait(page, 250);
{ const w = await where(); R.ok(w.panel === 'risk' && w.part === 'register' && w.subject === 'risks', 'clicking Risks not yet under control opens Risks, on the register (' + JSON.stringify(w) + ')'); }

// ── 3 · what to ask next: ask about a risk, add something found ──
await page.evaluate(() => sjOpen('month')); await wait(page, 200);
{
  const before = await page.evaluate(() => ({ cand: [...document.querySelectorAll('#monthRoot .tm-ask input')].map(i => i.id.replace('tmAsk_', '')), open: _execActions().filter(a => a.status !== 'Complete' && a.status !== 'Accepted').length }));
  const id = before.cand[0];
  await page.type('#tmAsk_' + id, 'Fit a self-closer to the store room door');
  await page.evaluate(i => { [...document.querySelectorAll('#monthRoot .tm-ask')].find(a => a.querySelector('#tmAsk_' + i)).querySelector('button').click(); }, id); await wait(page, 250);
  const t = await page.evaluate(i => { const r = S.riskProfile.find(x => x.id === i); const a = (r.actions || []).find(x => x.desc === 'Fit a self-closer to the store room door');
    return { saved: !!a, status: a && a.status, still: !!document.getElementById('tmAsk_' + i), kv0: +document.querySelector('#monthRoot .tm-kpi .v').textContent, listed: /Fit a self-closer/.test(document.getElementById('monthRoot').innerText) }; }, id);
  R.ok(t.saved && t.status === 'Not started', 'Ask puts an action on that risk, not started, as Add action does');
  R.ok(!t.still && t.listed && t.kv0 === before.open + 1, 'the risk leaves part 3, the ask shows in part 2, and With the client goes up by one (' + before.open + ' -> ' + t.kv0 + ')');
  await page.type('#tmFound', 'Clear the fire exit by the loading bay');
  await page.evaluate(() => [...document.querySelectorAll('#monthRoot .tm-pf button')].find(b => /Add to the plan/.test(b.textContent)).click()); await wait(page, 250);
  const f = await page.evaluate(() => { const a = (S.actionPlan || []).find(x => x.desc === 'Clear the fire exit by the loading bay'); return { a: a && { source: a.source, status: a.status, id: /^act_/.test(a.id) }, listed: /Clear the fire exit/.test(document.getElementById('monthRoot').innerText) }; });
  R.ok(f.a && f.a.source === 'Found at a visit' && f.a.status === 'Not started' && f.a.id && f.listed, 'Add to the plan makes a free action marked Found at a visit, as Raise action makes one, and lists it (' + JSON.stringify(f.a) + ')');
  await page.evaluate(() => sjOpen('asks', 0)); await wait(page, 250);
  const plan = await page.evaluate(() => document.getElementById('tab-execplan').innerText);
  R.ok(/Fit a self-closer/.test(plan) && /Clear the fire exit/.test(plan), 'both are on the client execution plan');
}

// ── a reload keeps it all, and opens on This month ──
await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction('typeof S === "object" && typeof switchTab === "function"'); await wait(page, 400);
await consultant(); await wait(page, 200);
{
  const t = await page.evaluate(() => ({ home: _homeTab(), text: (switchTab(_homeTab()), document.getElementById('monthRoot').innerText) }));
  const w = await where();
  R.ok(t.home === 'month' && w.panel === 'month' && w.subject === 'month', 'the home page is This month (' + JSON.stringify(w) + ')');
  R.ok(/Fit a self-closer/.test(t.text) && /Clear the fire exit/.test(t.text), 'after a reload both asks are still there');
}

// ── the client's own view ──
await page.evaluate(() => { setViewMode('management'); sjOpen('month'); }); await wait(page, 250);
{
  const t = await page.evaluate(() => { const root = document.getElementById('monthRoot');
    return { heads: [...root.querySelectorAll('.tm-ph b')].map(b => b.textContent), go: root.querySelectorAll('.tm-ar.go').length, inputs: root.querySelectorAll('input').length,
      line: document.querySelector('#subjBar .sj-desc').textContent, kpi: root.querySelector('.tm-kpi .l').textContent, desk: [...document.querySelectorAll('#subjNav .sj-item')].some(b => /notes|settings/.test(b.getAttribute('data-sj'))) }; });
  R.ok(t.heads.join('|') === '1 · Where you stand|2 · What we have asked you to do', 'the client sees parts 1 and 2 in their own words, and no part 3 (' + t.heads.join(' | ') + ')');
  R.ok(t.go === 0 && t.inputs === 0, 'the figures are not links and there is nothing to type into');
  R.ok(t.line === 'Where you stand and what we have asked you to do.' && /asked of you/i.test(t.kpi), 'the line under the title and the first count speak to the client');
  R.ok(!t.desk, 'the consultant\'s desk is not in the client\'s menu');
}

// ── the staff view keeps its own list ──
await page.evaluate(() => setViewMode('employee')); await wait(page, 250);
{
  const t = await page.evaluate(() => ({ on: document.body.classList.contains('subj-on'), sub: document.querySelectorAll('.tab-panel[data-sjsub]').length,
    tabs: [...document.querySelectorAll('.sidebar-nav .tab-btn[data-tab]')].filter(b => b.style.display !== 'none').map(b => b.getAttribute('data-tab')).sort().join() }));
  R.ok(!t.on && t.sub === 0 && t.tabs === 'cpd,documents,journey,links,reports,signoff,toolbox', 'the staff view has no subject menu and keeps its seven tabs, each screen whole (' + t.tabs + ')');
}

// ── read only: a dial-in to view gets the figures and nothing to change ──
await consultant(); await wait(page, 150);
{
  const t = await page.evaluate(() => { const was = [_consultantView, _consultantEdit]; _consultantView = { name: 'Testing Client Ltd' }; _consultantEdit = false; sjOpen('month');
    const out = { ro: _roLocked(), inputs: document.querySelectorAll('#monthRoot input').length, incident: [...document.querySelectorAll('#subjBar button')].some(b => /Record an incident/.test(b.textContent)), tiles: document.querySelectorAll('#monthRoot .tm-ar').length };
    _consultantView = was[0]; _consultantEdit = was[1]; sjOpen('month'); return out; });
  R.ok(t.ro && t.inputs === 0 && !t.incident && t.tiles === 8, 'read only: the eight figures show, with no ask, no add and no Record an incident');
}

// ── links from other screens open the part they are about ──
{
  const t = await page.evaluate(() => { const at = () => { const p = document.querySelector('.tab-panel.active'); return _sjCur.k + '/' + p.id.replace('tab-', '') + ':' + (p.getAttribute('data-sjsub') || ''); };
    const out = {};
    switchTab('monitoring:bs'); out.bs = at();
    switchTab('monitoring:training'); out.training = at();
    switchTab('documents:ra'); out.ra = at();
    sjOpen('month'); switchTab('monitoring'); out.plain = at();
    sjOpen('checks', 5); switchTab('monitoring'); out.stay = at();
    return out; });
  R.ok(t.bs === 'checks/monitoring:bs' && t.training === 'people/monitoring:training' && t.ra === 'docs/documents:ra', 'a link naming a part opens it in the subject that holds it (' + [t.bs, t.training, t.ra].join(', ') + ')');
  R.ok(t.plain === 'checks/monitoring:statutory' && t.stay === 'checks/monitoring:bs', 'a plain link opens the usual part, or stays on the part already open (' + t.plain + ', ' + t.stay + ')');
}

// ── Backup (JSON): on the header, on the risk profile, and in Restore and bin ──
{
  const t = await page.evaluate(async () => {
    sjOpen('settings', 4); const restore = (document.querySelector('#subjBar .sj-tabs button.on') || {}).textContent;
    const vis = e => !!e && e.getClientRects().length > 0;
    const btn = [...document.querySelectorAll('#tab-restore button')].find(b => /Backup \(JSON\)/.test(b.textContent));
    let blob = null, name = ''; const mk = URL.createObjectURL, ck = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = b => { blob = b; return mk.call(URL, b); }; HTMLAnchorElement.prototype.click = function () { name = this.download; };
    try { btn.click(); } finally { URL.createObjectURL = mk; HTMLAnchorElement.prototype.click = ck; }
    const body = blob ? JSON.parse(await blob.text()) : {};
    sjOpen('risks', 0);
    return { restore, has: !!btn, name, app: body.app, keys: Object.keys(body.keys || {}).length,
      header: vis(document.getElementById('backupBtn')), risk: vis(document.getElementById('riskBackupBtn')), bin: !!document.getElementById('restoreBin'), prev: /Restore a previous version/.test(document.getElementById('tab-restore').innerText), setupPrev: /Restore a previous version/.test(document.getElementById('tab-setup').textContent) };
  });
  R.ok(t.restore === 'Restore and bin' && t.has && t.bin && t.prev && !t.setupPrev, 'Settings and admin has Restore and bin: Backup (JSON), Restore a previous version (moved from Settings) and the bin');
  R.ok(/^ahs-hsms-backup-\d{4}-\d\d-\d\d\.json$/.test(t.name) && t.app === 'AHS HSMS backup' && t.keys > 0, 'Backup (JSON) downloads the whole backup file (' + t.name + ', ' + t.keys + ' keys)');
  R.ok(t.header && t.risk, 'the Backup button in the header and Backup data (JSON) on the risk register are both still there');
}

// ── every subject and tab opens, in the consultant's and the client's view ──
for (const mode of ['consultant', 'management']) {
  await page.evaluate(m => setViewMode(m), mode); await wait(page, 200);
  const bad = await page.evaluate(async () => { const out = []; const vis = e => !!e && e.getClientRects().length > 0;
    for (const k of [...document.querySelectorAll('#subjNav .sj-item')].map(b => b.getAttribute('data-sj'))) {
      document.querySelector('#subjNav .sj-item[data-sj="' + k + '"]').click(); await new Promise(r => setTimeout(r, 25));
      const n = Math.max(1, document.querySelectorAll('#subjBar .sj-tabs button').length);
      for (let i = 0; i < n; i++) {
        const b = document.querySelectorAll('#subjBar .sj-tabs button')[i]; if (b) { b.click(); await new Promise(r => setTimeout(r, 25)); }
        const p = document.querySelector('.tab-panel.active'); const txt = (p.innerText || '').trim();
        if ([...p.children].filter(vis).length === 0 || txt.length < 20) out.push(k + '/' + i + ' empty (' + p.id + ')');
        if ((document.querySelector('#subjNav .sj-item.on') || { getAttribute: () => '' }).getAttribute('data-sj') !== k) out.push(k + '/' + i + ' menu lost its place');
      }
    }
    return out; });
  R.ok(!bad.length, 'in the ' + (mode === 'management' ? 'client' : 'consultant') + '\'s view every subject and tab opens a screen with something on it' + (bad.length ? ': ' + bad.join(', ') : ''));
}

// ── the risk card: its sections down a sidebar, like the subject menu (Simon, 3 December 2026) ──
await consultant();
await seed(page, { company: { tradingName: 'Testing Client Ltd' }, riskProfile: RISKS() }, 'risk');
await page.setViewport({ width: 1366, height: 768 });
{
  const card = () => page.evaluate(() => { const o = document.getElementById('riskModalOverlay'); if (!o) return { open: false };
    const it = [...o.querySelectorAll('.rpm-side .rpm-item')];
    return { open: true, dialog: !!o.querySelector('.rpm[role="dialog"]'), tab: _riskSelTab, sel: _riskSel, ref: (o.querySelector('.rpm-ref') || {}).textContent || '',
      names: it.map(b => b.querySelector('.rpm-l').textContent.replace(/\s+(Plan|Do)$/, '')), nums: it.map(b => b.querySelector('.rpm-n').textContent),
      on: it.filter(b => b.classList.contains('on')).map(b => b.querySelector('.rpm-l').textContent.replace(/\s+(Plan|Do)$/, '')),
      ariaOn: it.filter(b => b.getAttribute('aria-selected') === 'true').length, dots: o.querySelectorAll('.rpm-side .rpm-dot').length,
      grp: (o.querySelector('.rpm-side .rpm-grp') || {}).textContent || '', oldStrip: !!o.querySelector('.rs-bar'), x: !!o.querySelector('.rpm-x') }; });
  await page.evaluate(() => _riskOpenModal('v1')); await wait(page, 250);
  let c = await card();
  R.ok(c.open && c.dialog && c.tab === 'loop' && c.on.join() === 'Overview' && c.ariaOn === 1 && !c.oldStrip, 'a risk opens as a card with its own sidebar, on the Overview, one section marked, the old Full detail bar gone');
  R.ok(c.names.join('|') === 'Overview|Summary|Identify|People & impact|Controls & rating|Action delegation & timescale' && c.nums.slice(2).join() === '1,2,3,4' && c.grp === 'The four steps',
    'the sidebar lists Overview and Summary, then the four steps numbered 1 to 4 under "The four steps": ' + c.names.join(' | '));
  R.ok(c.dots === 4, 'each of the four steps carries its status square (' + c.dots + ')');
  await page.evaluate(() => [...document.querySelectorAll('.rpm-side .rpm-item')].find(b => b.querySelector('.rpm-l').textContent === 'Identify').click()); await wait(page, 200);
  c = await card();
  R.ok(c.tab === 'identify' && c.on.join() === 'Identify' && c.ariaOn === 1, 'clicking Identify in the sidebar opens that section and moves the mark');
  const rows = await page.evaluate(() => _riskVisibleRows().map(r => r.id));
  const i = rows.indexOf('v1'), nxt = rows[Math.min(rows.length - 1, i + 1)];
  await page.evaluate(() => [...document.querySelectorAll('.rpm-side .rpm-mv')].find(b => /Next/.test(b.textContent)).click()); await wait(page, 250);
  c = await card();
  R.ok(c.open && c.sel === nxt && nxt !== 'v1', 'Next in the sidebar moves to the next risk in the list, the card still open (' + c.sel + ')');
  await page.evaluate(() => [...document.querySelectorAll('.rpm-side .rpm-mv')].find(b => /Previous/.test(b.textContent)).click()); await wait(page, 250);
  c = await card();
  R.ok(c.sel === 'v1', 'and Previous comes back to it');
  await page.setViewport({ width: 390, height: 844 }); await wait(page, 250);
  const ph = await page.evaluate(() => ({ dir: getComputedStyle(document.querySelector('.rpm-nav')).flexDirection, name: Math.round((document.querySelector('#riskModalOverlay .rp-name') || { getBoundingClientRect: () => ({ width: 0 }) }).getBoundingClientRect().width) }));
  R.ok(ph.dir === 'row' && ph.name > 150, 'on a phone the sections run across the top and the risk name keeps its width (' + ph.name + 'px)');
  await page.setViewport({ width: 1366, height: 768 }); await wait(page, 200);
  await page.evaluate(() => document.querySelector('#riskModalOverlay .rpm-x').click()); await wait(page, 250);
  R.ok(!(await card()).open, 'the cross closes the card, back to the list');
}

// ── the discovery questions: the same sidebar, every page with its answered count (Simon, 3 December 2026) ──
{
  await page.evaluate(() => openDiscoveryWizard()); await wait(page, 250);
  const d = () => page.evaluate(() => { const o = document.getElementById('discOverlay'); if (!o) return { open: false };
    const it = [...o.querySelectorAll('.rpm-side .rpm-item')];
    return { open: true, frame: !!o.querySelector('.rpm.dsc'), pages: _discPages().length, items: it.length, idx: _discIdx, on: it.findIndex(b => b.classList.contains('on')),
      side: (document.getElementById('discProgSide') || {}).textContent || '', count: (document.getElementById('discNavCount') || {}).textContent || '',
      head: ((o.querySelector('.rpm-main') || {}).innerText || '').split('\n')[0] }; });
  let t = await d();
  R.ok(t.open && t.frame && t.items === t.pages && t.items > 1 && t.on === 0, 'Discovery opens with a sidebar listing every page (' + t.items + '), the first marked');
  await page.evaluate(() => document.querySelectorAll('#discOverlay .rpm-side .rpm-item')[1].click()); await wait(page, 250);
  t = await d();
  const head2 = t.head;
  R.ok(t.idx === 1 && t.on === 1 && /^\d+\/\d+$/.test(t.count), 'clicking a page in the sidebar goes straight to it, with its count beside it (' + t.count + ')');
  const before = { side: t.side, count: t.count };
  const id = await page.evaluate(() => { const o = document.getElementById('discOverlay'); o._mark = 1; const ex = _profState().exposure;
    const q = _discPages()[_discIdx].items.find(x => ex[x.id] !== true && ex[x.id] !== false); _discSet(q.id, true); return q.id; });
  await wait(page, 150);
  t = await d();
  const n = s => s.split('/').map(Number);
  R.ok(n(t.count)[0] === n(before.count)[0] + 1 && parseInt(t.side, 10) === parseInt(before.side, 10) + 1 && t.head === head2,
    'an answer adds one to the page count and the total in the sidebar (' + before.count + ' -> ' + t.count + ', ' + before.side + ' -> ' + t.side + ')');
  R.ok(await page.evaluate(() => document.getElementById('discOverlay')._mark === 1), 'without redrawing the screen, so the list keeps its place');
  await page.evaluate(() => document.querySelector('#discOverlay .rpm-x').click()); await wait(page, 200);
  R.ok(!(await d()).open && await page.evaluate(q => _profState().exposure[q] === true, id), 'the cross closes it and the answer is kept');
}

// ── YOU / CLIENT / STAFF across the top of the sidebar (Simon, 3 December 2026, draft 4b) ──
{
  const v = () => page.evaluate(() => { const vt = document.getElementById('viewTabs'); const vis = e => !!e && e.getClientRects().length > 0;
    return { shown: vis(vt), btns: vt ? [...vt.querySelectorAll('button')].map(b => b.textContent).join() : '', on: vt ? [...vt.querySelectorAll('button.on')].map(b => b.textContent).join() : '',
      mode: _viewMode, inSide: !!(vt && vt.closest('#sidebar')), dropdown: !!document.getElementById('viewModeSelect') }; });
  await consultant(); await wait(page, 150);
  let t = await v();
  R.ok(t.shown && t.inSide && t.btns === 'You,Client,Staff' && t.on === 'You', 'the consultant has You, Client and Staff at the top of the sidebar, You marked');
  R.ok(!t.dropdown, 'one switch: the View dropdown in the header has gone');
  await page.click('#viewTabs button[data-v="management"]'); await wait(page, 250);
  t = await v(); const w = await where(); const subs = await page.evaluate(() => [...document.querySelectorAll('#subjNav .sj-item')].filter(b => b.getClientRects().length).map(b => b.getAttribute('data-sj')));
  R.ok(t.mode === 'management' && t.on === 'Client' && t.shown && w.subject === 'risks' && !subs.includes('notes') && !subs.includes('settings'), 'Client shows the same screen as the client sees it, without your desk (' + w.subject + '; ' + subs.join() + ')');
  await page.click('#viewTabs button[data-v="employee"]'); await wait(page, 250);
  t = await v();
  R.ok(t.mode === 'employee' && t.on === 'Staff' && t.shown, 'Staff shows what staff see, and the switch stays so you can come back');
  await page.click('#viewTabs button[data-v="consultant"]'); await wait(page, 250);
  t = await v();
  R.ok(t.mode === 'consultant' && t.on === 'You', 'You brings your own view back');
  await page.evaluate(() => { Auth.user = () => ({ id: 'm1', name: 'Client manager', role: 'management' }); applyViewMode(); }); await wait(page, 150);
  R.ok(!(await v()).shown, 'a client signed in never sees the switch');
  await consultant();
}

await R.done(browser, errors);
