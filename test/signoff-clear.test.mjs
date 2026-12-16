// ══════════════════════════════════════════════════════════════
//  Clearing finished sign-off links off the server (Simon, 16 December 2026:
//  "how do i clear the stuff from the server when im ready to"). The real
//  /api/signoff/clear handler is run against a real in-memory Postgres built
//  from db/schema.sql: only a link that is finished goes (confirmed, or run
//  out unconfirmed), only the tenant's own, and an open link stays whatever
//  the app sends. The database and the sign-in check are the only stand-ins.
//  Run: node --test test/signoff-clear.test.mjs
// ══════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const need = createRequire(import.meta.url);
const ROUTE = process.env.SIGNOFF_ROUTE || path.join(root, 'routes', 'signoff.js');
const src = fs.readFileSync(ROUTE, 'utf8');
const schema = fs.readFileSync(path.join(root, 'db', 'schema.sql'), 'utf8');

// a fresh database: two tenants, and one link of each kind
async function world() {
  const { newDb } = need('pg-mem');
  const db = newDb();
  db.public.none(`CREATE TABLE tenants (id TEXT PRIMARY KEY, name TEXT NOT NULL)`);
  db.public.none(schema.slice(schema.indexOf('CREATE TABLE IF NOT EXISTS signoff_invite')));
  db.public.none(`INSERT INTO tenants (id,name) VALUES ('t1','Example Garage Service'),('t2','Example Architects Ltd')`);
  const row = (id, t, signed, expires) => db.public.none(`INSERT INTO signoff_invite (id,tenant_id,token_hash,staff_id,policy_id,expires_at,signed_at)
    VALUES ('${id}','${t}','h_${id}','s_${id}','p1', now() + interval '${expires}', ${signed ? "now() - interval '1 day'" : 'NULL'})`);
  row('a', 't1', true, '30 days');      // confirmed
  row('b', 't1', false, '-1 days');     // ran out, never confirmed
  row('c', 't1', false, '30 days');     // still open
  row('d', 't2', true, '30 days');      // confirmed, another client's
  row('e', 't1', true, '-5 days');      // confirmed, and since run out
  const { Pool } = db.adapters.createPg();
  const pool = new Pool();
  // the route module, with the database and the sign-in check stood in and everything else real
  const mod = { exports: {} };
  const fakeRequire = m => m === '../db' ? { pool } : m === '../middleware/auth' ? { requireAuth: (q, s, n) => n() } : need(m);
  const log = console.log; console.log = () => {};
  try { new Function('require', 'module', 'exports', '__dirname', '__filename', src)(fakeRequire, mod, mod.exports, path.dirname(ROUTE), ROUTE); }
  finally { console.log = log; }
  const router = mod.exports.router || mod.exports;
  const layer = router.stack.find(l => l.route && l.route.path === '/clear' && l.route.methods.post);
  const handler = layer && layer.route.stack[layer.route.stack.length - 1].handle;
  const call = async (user, body, query) => {
    let code = 200, out = null;
    const res = { status(c) { code = c; return this; }, json(x) { out = x; return this; } };
    await handler({ user, body: body || {}, query: query || {} }, res);
    return { code, out };
  };
  const left = async () => (await pool.query(`SELECT id FROM signoff_invite ORDER BY id`)).rows.map(r => r.id).join(',');
  return { layer, handler, call, left, pool };
}

const consultant = { id: 'u1', role: 'consultant', name: 'AHS consultant' };

test('there is a POST /clear route, behind the sign-in check', async () => {
  const w = await world();
  assert.ok(w.layer && w.handler, 'the router has POST /clear');
  const names = w.layer.route.stack.map(s => s.name);
  assert.ok(w.layer.route.stack.length >= 3, 'sign-in check, body reader, then the handler: ' + names.join(','));
  assert.match(src, /router\.post\('\/clear', requireAuth,/, 'requireAuth guards it, as it guards /invite and /status');
});

test('only finished links go: confirmed, or run out unconfirmed - an open link stays whatever is sent', async () => {
  const w = await world();
  const r = await w.call(consultant, { ids: ['a', 'b', 'c', 'e'] }, { tenantId: 't1' });
  assert.equal(r.code, 200);
  assert.deepEqual(r.out.cleared.slice().sort(), ['a', 'b', 'e'], 'the confirmed, the run out and the confirmed-then-run-out go');
  assert.equal(r.out.kept, 1, 'and it says one was kept');
  assert.equal(await w.left(), 'c,d', 'the open link and the other client\'s link are still there');
});

test('a consultant clears only the client named; a client user only their own, whatever they send', async () => {
  const w = await world();
  const r1 = await w.call(consultant, { ids: ['d'] }, { tenantId: 't1' });
  assert.deepEqual(r1.out.cleared, [], 'another client\'s link is not touched while working on this one');
  const r2 = await w.call({ id: 'u9', role: 'client', tenantId: 't2' }, { ids: ['a', 'b', 'e'] }, { tenantId: 't1' });
  assert.deepEqual(r2.out.cleared, [], 'a client user sending another tenant\'s ids and tenantId clears nothing');
  const r3 = await w.call({ id: 'u9', role: 'client', tenantId: 't2' }, { ids: ['d'] });
  assert.deepEqual(r3.out.cleared, ['d'], 'their own finished link they can clear');
  assert.equal(await w.left(), 'a,b,c,e');
});

test('a request with nothing to act on is refused plainly, and changes nothing', async () => {
  const w = await world();
  assert.equal((await w.call(consultant, { ids: ['a'] }, {})).out.error, 'tenant_required', 'a consultant must name the client');
  assert.equal((await w.call(consultant, { ids: [] }, { tenantId: 't1' })).out.error, 'no_ids');
  assert.equal((await w.call(consultant, {}, { tenantId: 't1' })).out.error, 'no_ids', 'no list at all');
  assert.equal((await w.call(consultant, { ids: Array.from({ length: 2001 }, (_, i) => 'x' + i) }, { tenantId: 't1' })).out.error, 'too_many');
  assert.equal(await w.left(), 'a,b,c,d,e', 'nothing was removed');
});

test('the rule is in the DELETE itself, and the public pages still never delete', () => {
  const sql = (src.match(/const clearSql = n => `([\s\S]*?)`;/) || [])[1] || '';
  assert.match(sql, /DELETE FROM signoff_invite/);
  assert.match(sql, /tenant_id = \$1/, 'scoped to the tenant');
  assert.match(sql, /id IN \(\$\{Array\.from/, 'one placeholder an id - never an id written into the SQL');
  assert.match(sql, /\(signed_at IS NOT NULL OR expires_at < now\(\)\)/, 'finished only, decided by the database');
  assert.match(sql, /RETURNING id/, 'and it reports exactly what went');
  const publicPart = src.slice(src.indexOf("router.get('/view/:token'"));
  assert.doesNotMatch(publicPart, /DELETE/i, 'the pages an employee opens never delete');
  assert.ok(src.indexOf("router.post('/clear'") < src.indexOf("router.get('/view/:token'"), 'the clear route sits with the signed-in routes, before the public ones');
});
