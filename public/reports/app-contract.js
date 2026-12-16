// ══════════════════════════════════════════════════════════════
// APP CONTRACT - the definitions the app itself uses, mirrored for the
// report layer so a report can never count differently from a screen.
// GENERATED from the app's own PROF_LIBRARY
// (scripts/check-app-report-consistency.mjs asserts they still match the
// live app on every run - edit the app, run the check, regenerate here).
// ══════════════════════════════════════════════════════════════

// The six HSG65 areas the consultant judges in words (Weak / Adequate /
// Strong, stored in state.profiler.judgement). Item detail retained to match
// the app's PROF_LIBRARY verbatim.
export const MATURITY_DOMAINS = [
  {
    "id": "leadership",
    "name": "Leadership & Governance",
    "items": [
      {
        "id": "l_policy",
        "crit": false
      },
      {
        "id": "l_accountability",
        "crit": true
      },
      {
        "id": "l_competence",
        "crit": false
      },
      {
        "id": "l_consultation",
        "crit": false
      },
      {
        "id": "l_stopwork",
        "crit": false
      }
    ]
  },
  {
    "id": "contractor",
    "name": "Contractor & Supply Chain",
    "items": [
      {
        "id": "ct_selection",
        "crit": true
      },
      {
        "id": "ct_control",
        "crit": false
      },
      {
        "id": "ct_info",
        "crit": false
      }
    ]
  },
  {
    "id": "ohealth",
    "name": "Occupational Health",
    "items": [
      {
        "id": "oh_surveillance",
        "crit": true
      },
      {
        "id": "oh_strategy",
        "crit": false
      },
      {
        "id": "oh_wellbeing",
        "crit": false
      }
    ]
  },
  {
    "id": "opcontrol",
    "name": "Operational Control",
    "items": [
      {
        "id": "op_ras",
        "crit": true
      },
      {
        "id": "op_sso",
        "crit": false
      },
      {
        "id": "op_training",
        "crit": false
      },
      {
        "id": "op_equip",
        "crit": false
      },
      {
        "id": "op_ppe",
        "crit": false
      }
    ]
  },
  {
    "id": "assurance",
    "name": "Assurance & Monitoring",
    "items": [
      {
        "id": "as_inspection",
        "crit": true
      },
      {
        "id": "as_audit",
        "crit": false
      },
      {
        "id": "as_indicators",
        "crit": false
      },
      {
        "id": "as_investigation",
        "crit": false
      }
    ]
  },
  {
    "id": "resilience",
    "name": "Business Resilience",
    "items": [
      {
        "id": "r_bcp",
        "crit": false
      },
      {
        "id": "r_data",
        "crit": false
      },
      {
        "id": "r_insurance",
        "crit": false
      }
    ]
  }
];

// ── Fatal potential (SIF) - verbatim port of the app's _riskSif ──
// Explicit boolean override wins; otherwise the CURRENT severity is 5 -
// fatal with today's controls (Simon, 2026-10-26; until then it was the
// worst credible severity of 4-5, which he kept having to untick).
// Verbatim port of the app's _worstSeverity (still used for the worst case): the risk's own severity, its
// projection, and - for records created before the "inherent" box was retired
// - the severity stored then. New risks never write that field.
export function worstSeverityOf(r) {
  return Math.max(parseInt(r && r.severity, 10) || 0, parseInt(r && r.targetS, 10) || 0, parseInt(r && r.inherentS, 10) || 0);
}
export function sifOf(r) {
  if (r && (r.sif === true || r.sif === false)) return r.sif;
  if (modeOf(r) === 'ops') return worstSeverityOf(r) >= 4;   // business-critical: the app's _riskCritical, unchanged
  return (parseInt(r && r.severity, 10) || 0) >= 5;
}

// ── Control status - verbatim port of the app's _riskControlStatus ──
// Score vs target IS the controls truth (Simon's model, 2026-09-07):
//   'In place' = at or beyond the residual target
//                (controlled as reasonably practicable)
//   'Partial'  = scored, but no residual target set yet
//   'None'     = above the target, or not yet scored - uncontrolled
export function controlStatusOf(r) {
  // rating maths matches the app's _scorePair exactly: parseInt, no clamp
  const p = (l, s) => { l = parseInt(l, 10) || 0; s = parseInt(s, 10) || 0; return (!l || !s) ? 0 : l * s; };
  const now = p(r && r.likelihood, r && r.severity);
  if (!now) return 'None';
  const tgt = p(r && r.targetL, r && r.targetS);
  if (!tgt) return 'Partial';
  return now <= tgt ? 'In place' : 'None';
}

// ── Controls text - verbatim port of the app's _riskControlsText: the control
//    table rows (hideFromPlan, the risk-assessment-level controls) first, the
//    reality box as the fallback. ──
export function controlsTextOf(r) {
  const rows = (r && Array.isArray(r.actions) ? r.actions : []).filter(a => a && !a.deleted && a.hideFromPlan && String(a.desc || '').trim()).map(a => String(a.desc).trim());
  const box = String((r && r.controls) || '').trim();
  return rows.length ? rows.join('; ') : box;
}

// The same controls, unjoined - so a report can give each one its own line
// instead of a semicolon-separated paragraph (Simon, 2026-09-28: "start new
// lines for new risks and controls"). A control table row is already one
// control; free text is split where the consultant put the breaks.
export function controlsListOf(r) {
  const rows = (r && Array.isArray(r.actions) ? r.actions : [])
    .filter(a => a && !a.deleted && a.hideFromPlan && String(a.desc || '').trim())
    .map(a => String(a.desc).trim());
  if (rows.length) return rows;
  const box = String((r && r.controls) || '').trim();
  if (!box) return [];
  return box.split(/[;\n\r]+|\u2022/).map(t => t.trim().replace(/[.;,]+$/, '')).filter(Boolean);
}

// ── Macro category - mirror of the app's HAZARD_LIBRARY macroKey / macro
//    labels (a test diffs the two). A library risk takes its theme's
//    category; r.macroKey places any risk directly; state.macroNames carries
//    the tenant's own names. ──
export const MACRO_LABELS = {
  fire: 'Fire & explosion', height: 'Work at height', transport: 'Transport & driving',
  plant: 'Plant, equipment & electricity', health: 'Hazardous substances & health',
  construction: 'Construction & confined spaces', ergonomics: 'Manual handling & ergonomics',
  people: 'People & wellbeing', premises: 'Premises & environment',
  management: 'Legal duties & governance', business: 'Business continuity',
  training: 'Training & competence',        // the training matrix's own section
  statutory: 'Statutory examinations',      // and the statutory register's
  hsg65: 'Consultant judgement (HSG65)',   // no library theme behind these two - the app's _MACRO_EXTRA:
  legal: 'Legal duties'                    // one risk per judged HSG65 area / per Legal duties section
};
export const MACRO_OF_THEME = {
  fire: 'fire', workatheight: 'height', transport: 'transport', roadrisk: 'transport',
  workequip: 'plant', lifting: 'plant', electrical: 'plant',
  ohexposure: 'health', asbestos: 'health', biological: 'health', legionella: 'health',
  hrconstruction: 'construction', confined: 'construction',
  manualhandling: 'ergonomics', dseoffice: 'ergonomics', peoplecare: 'ergonomics',
  ohwellbeing: 'people', violence: 'people', loneworking: 'people', vulnerable: 'people', safeguarding: 'people', publicsafety: 'people',
  premises: 'premises', environment: 'premises', outdoor: 'premises', weather: 'premises',
  competence: 'training', statutory: 'statutory',   // each register's risk has its own section
  contractor: 'management', compliance: 'management', dutyholder: 'management', designrisk: 'management', licence: 'management',
  financial: 'business', continuity: 'business', keypeople: 'business', contractloss: 'business', information: 'business'
};
// ── Review due - verbatim port of the app's _riskReviewDue: the risk's own
//    review date (set once it is controlled) has passed. The app compares
//    against the end of that day; here the ISO date against today. ──
export function reviewDueOf(r, opts = {}) {
  const today = opts.today || new Date().toISOString().slice(0, 10);
  return !!(r && r.reviewDue && String(r.reviewDue) < today);
}
// The macro KEY behind a risk (the label is macroOf) - verbatim port of the
// app's _riskMacroOf, so the report can look a theme up in the tenant's own
// letter store rather than making a letter up from a sort order.
export function macroKeyOf(r) {
  if (!r) return '';
  const mk = String(r.macroKey || '');
  if (mk && (mk.indexOf('legal:') === 0 || MACRO_LABELS[mk])) return mk;
  return MACRO_OF_THEME[r.libKey] || '';
}
// The letter that theme carries on this client. Allocated once by the app when
// the theme first appeared and then frozen, so it is not a position and does
// not shuffle. X means a risk with no category yet.
export function macroLetterOf(state, key) {
  if (!key) return 'X';
  const store = (state && state.macroLetters && typeof state.macroLetters === 'object') ? state.macroLetters : {};
  return store[key] ? String(store[key]) : 'X';
}

export function macroOf(r, state) {
  if (!r) return '';
  // a legal-duties risk groups under its duty area: 'legal:<sectionId>', named
  // from the Legal duties section heading as it stands (mirror of the app's
  // _macroExtraName); a tenant rename of that key still wins
  const mk = String(r.macroKey || '');
  if (mk.indexOf('legal:') === 0) {
    const o = state && state.macroNames && state.macroNames[mk];
    if (o) return o;
    const s = ((state && state.requirements) || []).find(x => x && String(x.id) === mk.slice(6));
    return s ? (String(s.heading || '').replace(/\s*-\s*what you must have in place\s*$/i, '').trim() || 'Legal duties') : 'Legal duties';
  }
  const k = (r.macroKey && MACRO_LABELS[r.macroKey]) ? r.macroKey : (MACRO_OF_THEME[r.libKey] || '');
  if (!k) return '';
  const o = state && state.macroNames && state.macroNames[k];
  return o || MACRO_LABELS[k];
}

// ── Category normalisation - verbatim port of the app's _hazardType (applied
//    by the app's migrateLoadedState; the report normalises the same way so a
//    legacy/imported category can never split the counts) ──
export const HAZARD_TYPES = ['Physical','Chemical','Biological','Electrical','Ergonomic','Psychosocial','Fire','Environmental','Legal / Regulatory','Business continuity'];
export function hazardTypeOf(category, hazardText) {
  const t = ((hazardText || '') + ' ' + (category || '')).toLowerCase();
  if (/manual handling|musculoskeletal|display screen|\bdse\b|moving or handling people|patient-handling|posture|repetitive/.test(t)) return 'Ergonomic';
  if (HAZARD_TYPES.includes(category)) return category;
  const m = { 'Work at height': 'Physical', 'Work equipment': 'Physical', 'Driving for work': 'Physical', 'Chemical / Hazardous substances': 'Chemical', 'Contractor / Supply chain': 'Legal / Regulatory' };
  if (m[category]) return m[category];
  if (category === 'Health (occupational)') {
    if (/dust|fume|substance|extraction|medicine|cytotoxic|vapour|respiratory|asthma|copd|silica/.test(t)) return 'Chemical';
    if (/noise|vibration|radiation|hearing/.test(t)) return 'Physical';
    if (/cold|thermal|heat/.test(t)) return 'Environmental';
    return 'Ergonomic';
  }
  return 'Physical';
}

// ══════════════════════════════════════════════════════════════
// H&S CONTROL MATURITY - verbatim port of the app's model. Grades each risk
// by recorded facts onto the 4 to 1 scale (Assured, Managed, Vulnerable,
// Uncontrolled); the company measure is a count and HSG65 proportionality is
// a rule. Must stay identical to the app's _riskHold/_holdBreach/
// _holdSummary - the consistency check diffs them.
// ══════════════════════════════════════════════════════════════
export const HOLD_STATES = {
  held:     { k: 'held',     level: 4, label: 'Assured',      sub: 'Established & effective',      colour: '#16A34A', desc: 'Established and effective: controls recorded, and the plan delivered and signed off - or the risk formally accepted.' },
  working:  { k: 'working',  level: 3, label: 'Managed',      sub: 'Established with gaps',        colour: '#F59E0B', desc: 'Established with gaps: controls recorded and every gap has an owned, dated action - all on time.' },
  slipping: { k: 'slipping', level: 2, label: 'Vulnerable',   sub: 'Deteriorating / at risk',      colour: '#EA580C', desc: 'Deteriorating: the plan is overdue, or actions are missing an owner or a date.' },
  notheld:  { k: 'notheld',  level: 1, label: 'Uncontrolled', sub: 'Not established / ineffective', colour: '#DC2626', desc: 'Not established: above its residual target or not yet scored, with no plan and no formal acceptance.' },
};
// "4 · Assured" - the level and the word together, for compact labels.
export function hsLevel(k){ const st = HOLD_STATES[k]; return st ? (st.level + ' · ' + st.label) : ''; }
export const HOLD_ORDER = ['held', 'working', 'slipping', 'notheld'];

function actionStatusOf(a) {
  if (!a) return 'Not started';
  if (a.status === 'Complete') return 'Complete';
  if (a.status === 'Accepted') return 'Accepted';
  return a.status || 'Not started';
}
// Port of the app's _riskPlanState (kind only - the copy lives in the app).
export function planStateOf(r) {
  const acts = ((r && r.actions) || []).filter(a => a && !a.deleted && (a.desc || a.owner || a.due));
  if (!acts.length) return 'none';
  const open = acts.filter(a => { const st = actionStatusOf(a); return st !== 'Complete' && st !== 'Accepted'; });
  if (open.length) return 'open';
  if (acts.every(a => actionStatusOf(a) === 'Accepted')) return 'accepted';
  return 'managed';
}
// Port of the app's _riskClientAccepted: nothing on the risk is open and the
// client has recorded at least one acceptance (Simon, 3 December 2026). It reads
// Assured whatever its score against the target, and the acceptance prints with
// the risk wherever it is shown.
export function clientAcceptedOf(r, plan) {
  plan = plan || planStateOf(r);
  if (plan === 'accepted') return true;
  return plan === 'managed' && ((r && r.actions) || []).some(a => a && !a.deleted && !a.hideFromPlan && actionStatusOf(a) === 'Accepted');
}
const intScore = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 1 && n <= 5 ? n : null; };
export function holdOf(r, opts = {}) {
  const today = opts.today || new Date().toISOString().slice(0, 10);
  const l = intScore(r && r.likelihood), sv = intScore(r && r.severity);
  const rated = !!(l && sv);
  const plan = planStateOf(r);
  const controls = controlStatusOf(r) !== 'None';
  if (rated && clientAcceptedOf(r, plan)) return Object.assign({}, HOLD_STATES.held, { reasons: ['accepted by the client with the current controls'], accepted: true });
  const reasons = [];
  if (!rated) reasons.push('not yet scored');
  if (!controls && rated) reasons.push('above its residual target');
  if (plan === 'none' && rated && controls) reasons.push('no plan and not accepted');
  if (!rated || !controls || plan === 'none')
    return Object.assign({}, HOLD_STATES.notheld, { reasons: reasons.length ? reasons : ['no plan and not accepted'] });
  if (plan === 'managed' && r.reviewed) return Object.assign({}, HOLD_STATES.held, { reasons: ['plan delivered and signed off'] });
  const acts = ((r.actions) || []).filter(a => a && !a.deleted && (a.desc || a.owner || a.due));
  const open = acts.filter(a => { const st = actionStatusOf(a); return st !== 'Complete' && st !== 'Accepted'; });
  const overdue = open.filter(a => a.due && a.due < today).length;
  const unowned = open.filter(a => !(a.owner && String(a.owner).trim())).length;
  const undated = open.filter(a => !a.due).length;
  if (overdue || unowned || undated) {
    if (overdue) reasons.push(overdue + ' action' + (overdue !== 1 ? 's' : '') + ' overdue');
    if (unowned) reasons.push(unowned + ' action' + (unowned !== 1 ? 's' : '') + ' without an owner');
    if (undated) reasons.push(undated + ' action' + (undated !== 1 ? 's' : '') + ' without a date');
    return Object.assign({}, HOLD_STATES.slipping, { reasons });
  }
  if (plan === 'managed' && !r.reviewed) return Object.assign({}, HOLD_STATES.working, { reasons: ['delivered - awaiting sign-off'] });
  return Object.assign({}, HOLD_STATES.working, { reasons: [open.length + ' action' + (open.length !== 1 ? 's' : '') + ' on time'] });
}
export function holdBreachOf(band, hold) {
  // An unrated risk has no band, so nothing here used to match it: 1
  // Uncontrolled on screen, yet never needing attention first.
  if (!band) return hold.k === 'notheld' ? 'not yet scored, so the response cannot be judged' : null;
  if (band === 'Critical' || band === 'High') {
    if (hold.k === 'slipping' || hold.k === 'notheld') return band + ' risk is ' + hold.label.toLowerCase();
  } else if (band === 'Medium') {
    if (hold.k === 'notheld') return 'Medium risk is ' + hold.label.toLowerCase();
  }
  return null;
}
// Worst first, by a rule that can be said out loud: the most serious band,
// then the weakest control, then the higher score. Name breaks any tie so
// the order never wobbles between renders. (Verbatim port of the app's
// _holdWorstFirst - the cockpit's top-five list and the report's attention
// pages must name the risks in the same order.)
export const HOLD_BANDRANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };
export function holdWorstFirst(a, b) {
  return (HOLD_BANDRANK[b.band] || 0) - (HOLD_BANDRANK[a.band] || 0)
      || a.hold.level - b.hold.level
      || (b.rating || 0) - (a.rating || 0)
      || String(a.name).localeCompare(String(b.name));
}
// bandOfRisk needs the tier function; the caller passes it in to avoid a
// circular import (derive.js owns tierFor/bands). opts.ratingOf supplies the
// residual score used only as a tie-break in the ordering.
export function holdSummaryOf(state, tierOfRisk, opts = {}) {
  const risks = (state && Array.isArray(state.riskProfile)) ? state.riskProfile : [];
  const ratingOf = opts.ratingOf || (() => 0);
  const rows = risks.map(r => {
    const band = tierOfRisk(r);
    const hold = holdOf(r, Object.assign({}, opts, { band }));
    return { id: r.id, name: String(r.activity || r.hazard || 'Unnamed risk'), band, rating: ratingOf(r) || null, hold, breach: holdBreachOf(band, hold) };
  });
  const count = k => rows.filter(x => x.hold.k === k).length;
  const held = count('held'), working = count('working'), slipping = count('slipping'), notheld = count('notheld');
  const breaches = rows.filter(x => x.breach).sort(holdWorstFirst);
  // Not a breach, but not assured either - used to top the top-five list up.
  const nextWorst = rows.filter(x => !x.breach && x.hold.k !== 'held').sort(holdWorstFirst);
  const total = rows.length;
  let pillT, pillC, verdict;
  if (!total) { pillT = 'no risks recorded'; pillC = '#8b949a'; verdict = 'Add the risks to the profile to see the position.'; }
  else if (breaches.length) {
    pillT = breaches.length + ' need' + (breaches.length !== 1 ? '' : 's') + ' attention first'; pillC = '#DC2626';
    const names = breaches.slice(0, 2).map(b => b.name + ' (' + (b.hold.reasons[0] || b.breach) + ')');
    verdict = held + ' of ' + total + ' risk' + (total !== 1 ? 's' : '') + ' identified. ' + breaches.length + ' need' + (breaches.length !== 1 ? '' : 's') + ' attention first: ' + names.join('; ') + (breaches.length > 2 ? ('; and ' + (breaches.length - 2) + ' more.') : '.');
  }
  else if (held === total) { pillT = 'all risks identified'; pillC = '#0f6f5c'; verdict = 'All ' + total + ' risk' + (total !== 1 ? 's are' : ' is') + ' identified - controls recorded, plans delivered and signed off, or formally accepted.'; }
  else {
    pillT = 'working to plan'; pillC = '#c2740a';
    verdict = held + ' of ' + total + ' risk' + (total !== 1 ? 's' : '') + ' identified; ' + working + ' managed' + (slipping ? ('; ' + slipping + ' vulnerable') : '') + (notheld ? ('; ' + notheld + ' uncontrolled') : '') + '. Nothing needs attention first - every Critical and High risk is assured or managed on time.';
  }
  return { rows, total, held, working, slipping, notheld, breaches, nextWorst, pillT, pillC, verdict };
}

// ══════════════════════════════════════════════════════════════
// DOCUMENT CONTROL - verbatim port of the app's _docFor / _autoDocRef /
// _docClientCode. Every generated report is a controlled document: its own
// register row (state.docControl.docs[key]) falling back to the org
// defaults, with auto reference, issue date and next review when blank.
// The app's version prefers the client display name for the reference code;
// the server passes it via opts.clientName (the tenant name).
// ══════════════════════════════════════════════════════════════
// ── What keeps a completed action in place - verbatim port of the app's
//    _embedLines. Four homes, each already owning the record: a document
//    (Documents), a routine (Assurance records), a briefing (Sign-off
//    register), a named person (Company personnel). "Nothing recurring" is
//    a recorded answer, not a blank. ──
export const EMBED_HOMES = { doc: 'Documents', routine: 'Assurance records', brief: 'Sign-off register', owner: 'Company personnel' };
const embedDate = (s) => {
  if (!s) return '-';
  try { return new Date(s + (String(s).length === 10 ? 'T12:00:00' : '')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch (e) { return String(s); }
};
// ── Which kind of risk this is, and therefore what the fatal-potential flag
//    MEANS - verbatim port of the app's _riskMode / RISK_TEXT flagChipTitle.
//    A business-continuity risk scored on impact is not a risk that can kill
//    anyone, and a report that says it can is not one a client will trust. ──
// The risk's own reference - R-001, assigned by the app when the risk was
// created and never changed. The report only ever reads it.
export function riskRefOf(r) { return (r && r.ref) ? String(r.ref) : ''; }

export function modeOf(r) { return (r && r.mode === 'ops') ? 'ops' : 'hs'; }
export function sifWordOf(r) { return modeOf(r) === 'ops' ? 'business-critical' : 'could kill'; }

export function embedOf(o) { return (o && o.embed && typeof o.embed === 'object') ? o.embed : null; }
export function embedIsSet(o) { const e = embedOf(o); return !!(e && (e.none || e.doc || e.routine || e.brief || e.owner)); }
export function embedLinesOf(o) {
  const e = embedOf(o); if (!e) return [];
  if (e.none) return [{ label: 'One-off', text: 'Nothing recurring - the action stands on its own.' }];
  const out = [];
  if (e.doc) out.push({ label: 'Document', text: e.doc.name + (e.doc.path ? (' - ' + e.doc.path) : ''), home: EMBED_HOMES.doc });
  if (e.routine) out.push({ label: 'Routine', text: e.routine.item + (e.routine.frequency ? (' - ' + e.routine.frequency.toLowerCase()) : '') + (e.routine.owner ? (', ' + e.routine.owner) : '') + (e.routine.due ? (', next due ' + embedDate(e.routine.due)) : ''), home: EMBED_HOMES.routine });
  if (e.brief) out.push({ label: 'Briefed', text: e.brief.title + (e.brief.type ? (' (' + e.brief.type.toLowerCase() + ')') : '') + (e.brief.date ? (' - ' + embedDate(e.brief.date)) : ''), home: EMBED_HOMES.brief });
  if (e.owner) out.push({ label: 'Owned by', text: e.owner.name + (e.owner.role ? (' - ' + e.owner.role) : ''), home: EMBED_HOMES.owner });
  return out;
}

// ── The client's recorded acceptances on one risk - verbatim port of the
//    app's _riskAcceptances / _riskAccLine. Printed with the risk wherever it
//    is shown, never as a banner (Simon, 3 December 2026). A whole-risk
//    acceptance keeps its reason in the description and closes the other
//    rows with no reason: those fold into the one line with the reason. ──
export const RISK_ACC_HEADING = 'Risk accepted by the client';
const RISK_ACC_PREFIX = 'Risk accepted with current controls: ';
export function riskAcceptancesOf(r, state) {
  if (!r) return [];
  const src = [];
  (r.actions || []).forEach(a => { if (a && !a.deleted && !a.hideFromPlan && a.status === 'Accepted') src.push(a); });
  ((state && Array.isArray(state.actionPlan)) ? state.actionPlan : []).forEach(a => { if (a && !a.deleted && a.riskId && a.riskId === r.id && a.status === 'Accepted') src.push(a); });
  const rows = src.map(a => {
    const desc = String(a.desc || '').trim();
    let why = String(a.acceptReason || '').trim();
    if (!why && desc.indexOf(RISK_ACC_PREFIX) === 0) why = desc.slice(RISK_ACC_PREFIX.length).trim();
    return { who: String(a.acceptedBy || '').trim(), date: String(a.acceptDate || '').slice(0, 10), why, desc };
  });
  const out = [], seen = new Set();
  rows.forEach(x => {
    if (!x.why && rows.some(y => y !== x && y.why && y.who === x.who && y.date === x.date)) return;
    const k = x.who + '|' + x.date + '|' + (x.why || x.desc); if (seen.has(k)) return; seen.add(k);
    out.push(x);
  });
  return out.sort((p, q) => p.date.localeCompare(q.date));
}
export function acceptanceLineOf(x) {
  return 'Accepted' + (x.who ? (' by ' + x.who) : '') + (x.date ? (' on ' + embedDate(x.date)) : '') + ': ' + (x.why || ((x.desc || 'this action') + ' (no reason recorded)'));
}
export function acceptanceLinesOf(r, state) { return riskAcceptancesOf(r, state).map(acceptanceLineOf); }

export const REPORT_DOC_CODES = {
  companyProfile: 'CP', policySignoff: 'PSO', boardReport: 'BR', riskProfile: 'RP',
  actionPlan: 'AP', executionPlan: 'EP', completedActions: 'CA', actionArchive: 'AA',
  managementSystem: 'MS', raRegister: 'RAR', riskAcceptance: 'RAC', audit: 'AUD',
  managementPlan: 'MP', riskPathway: 'RPW', keptInPlace: 'KIP',
  siteInspections: 'SIT', feedback: 'CR', cas: 'CAS', acp: 'ACP', policy: 'POL',
  incidents: 'INC', consultation: 'CCR', trainingMatrix: 'TCR', assuranceMonthly: 'MAR',
};
export function docFor(state, key, opts = {}) {
  const s = state || {};
  const dcAll = (s.docControl && typeof s.docControl === 'object') ? s.docControl : {};
  const def = dcAll.defaults || {};
  const d = (dcAll.docs && dcAll.docs[key]) || {};
  const code = REPORT_DOC_CODES[key] || 'DOC';
  const version = (d.version && String(d.version).trim()) || '1.0';
  const author = (d.author || def.author || '').trim();
  const approverName = (d.approverName || def.approverName || '').trim();
  const approverRole = (d.approverRole || def.approverRole || '').trim();
  const today = opts.today || new Date().toISOString().slice(0, 10);
  const issued = (d.issued && String(d.issued).trim()) || today;
  let nextReview = (d.nextReview && String(d.nextReview).trim()) || '';
  if (!nextReview) {
    const m = parseInt(def.reviewMonths, 10) || 12;
    const nx = new Date(issued + 'T12:00:00');
    if (!isNaN(nx)) { nx.setMonth(nx.getMonth() + m); nextReview = nx.toISOString().slice(0, 10); }
  }
  // Same precedence as the app's _cockpitClientName: the client/tenant name
  // (the server passes it), then the branding name, then the placeholder.
  const clientName = opts.clientName || (s.branding && s.branding.name) || 'Your organisation';
  const clientCode = (String(clientName).replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase()) || 'AHS';
  const pfx = (def.refPrefix && String(def.refPrefix).trim()) ? String(def.refPrefix).trim() : ('AHS-' + clientCode);
  // Mirrors _autoDocRef: the version is printed as its own field, so the
  // reference itself does not carry it (a ref that moves every revision is
  // not a reference).
  const ref = (d.ref && String(d.ref).trim()) || (pfx + '-' + code);
  return { ref, version, author, approverName, approverRole, issued, nextReview, omit: !!d.omit };
}

// ── Training rows - verbatim port of the app's _trainingRows over the v2
//    people store (S.trainingData), with the same in-memory migration of the
//    legacy flat S.training list the app performs (_trainingData). Pure:
//    never writes the state. Active people only; only date cells carry an
//    expiry. Rows: { employee, course, completed, expiry }. ──
export function trainingRowsOf(state) {
  const s = state || {};
  let people;
  if (s.trainingData && typeof s.trainingData === 'object' && Array.isArray(s.trainingData.people)) {
    people = s.trainingData.people;
  } else {
    people = []; const seen = {};
    (Array.isArray(s.training) ? s.training : []).forEach(r => {
      const key = (r.employee || '').toLowerCase(); if (!key) return;
      let p = seen[key]; if (!p) { p = { group: 'staff', status: 'active', lastName: '', firstName: r.employee || '', cells: {} }; seen[key] = p; people.push(p); }
      if (r.course) p.cells[r.course] = { type: r.expiry ? 'date' : 'empty', v: r.expiry || '' };
    });
  }
  const out = [];
  people.forEach(p => {
    if (!p || p.status === 'left') return;
    const nm = (((p.firstName || '') + ' ' + (p.lastName || '')).replace(/\s+/g, ' ').trim()) || String(p.lastName || '');
    Object.keys(p.cells || {}).forEach(course => {
      const c = p.cells[course]; if (!c || c.type === 'empty' || c.v === '' || c.v == null) return;
      out.push({ employee: nm, course, completed: '', expiry: (c.type === 'date' ? (c.v || '') : '') });
    });
  });
  return out;
}

// ── Top 5 for the month - verbatim port of the app's _top5List over the
//    same three action sources the execution plan aggregates (risk actions,
//    management-system item actions, the free plan), with the same
//    exclusions (deleted, hideFromPlan, blank stubs). The value stored on an
//    action is the MONTH it was picked for, so history reads itself. ──
export function top5MonthOf(today) {
  return String(today || new Date().toISOString().slice(0, 10)).slice(0, 7);
}
export function top5PrevMonthOf(month) {
  const d = new Date((month || top5MonthOf()) + '-01T12:00:00');
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 10).slice(0, 7);
}
export function top5Of(state, month) {
  const s = state || {};
  const out = [];
  const take = (a, source, sourceLabel) => {
    if (!a || a.deleted || a.hideFromPlan) return;
    if (!(a.desc || a.owner || a.due)) return;
    if ((a.top5 || '') !== month) return;
    out.push({
      desc: String(a.desc || '(no description)'),
      owner: String(a.owner || ''),
      due: String(a.due || ''),
      status: actionStatusOf(a),
      resolvedDate: String(a.completedDate || a.acceptDate || ''),
      source, sourceLabel: String(sourceLabel || ''),
    });
  };
  (Array.isArray(s.riskProfile) ? s.riskProfile : []).forEach(r =>
    ((r.actions) || []).forEach(a => take(a, 'Risk profile', r.activity || r.hazard || 'Risk')));
  (Array.isArray(s.requirements) ? s.requirements : []).forEach(sec =>
    (Array.isArray(sec.items) ? sec.items : []).forEach(it => {
      const acts = Array.isArray(it.actions) ? it.actions
        : ((it.action && String(it.action).trim()) ? [{ desc: String(it.action).trim(), owner: it.actionOwner || '', due: it.dueDate || '', status: it.actionStatus || 'Not started', top5: it.top5 || '' }] : []);
      acts.forEach(a => take(a, 'Legal duties', sec.heading || ''));
    }));
  (Array.isArray(s.actionPlan) ? s.actionPlan : []).forEach(a =>
    take(a, String(a.source || 'Added directly'), a.sourceLabel || ''));
  return out;
}
// ── The Top 5 as one list of risks (Simon, 16 December 2026). The app stores the risk ids in
//    actionSheets.top5Risks, in the ladder's order as at its last save; each risk brings its most
//    pressing open action (a port of the app's _riskTop5Action: overdue first, then the nearest date,
//    which by date alone is the same order). A risk with every action done has nothing to list here. ──
export function top5ListOf(state) {
  const s = state || {};
  const ids = (s.actionSheets && Array.isArray(s.actionSheets.top5Risks)) ? s.actionSheets.top5Risks : [];
  const by = {};
  (Array.isArray(s.riskProfile) ? s.riskProfile : []).forEach(r => { if (r && r.id && !r.deleted) by[r.id] = r; });
  const out = [], seen = new Set();
  ids.forEach(id => {
    const r = by[id]; if (!r || seen.has(id)) return; seen.add(id);
    const open = (r.actions || []).filter(a => a && !a.deleted && !a.hideFromPlan && String(a.desc || '').trim()
      && actionStatusOf(a) !== 'Complete' && actionStatusOf(a) !== 'Accepted');
    const a = open.slice().sort((x, y) => String(x.due || '9999').localeCompare(String(y.due || '9999')))[0];
    if (!a) return;
    out.push({ desc: String(a.desc || '(no description)'), owner: String(a.owner || ''), due: String(a.due || ''),
      status: actionStatusOf(a), resolvedDate: '', source: 'Risk profile', sourceLabel: String(r.activity || r.hazard || 'Risk'), riskId: r.id });
  });
  return out;
}
