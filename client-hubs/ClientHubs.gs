/* City Wide client hubs, one module for many clients. Build 2026-12-30.
   Lives in the CW Boxabl Hub Backend project so it can use the Jotform key, the team passcode and the approved scopes
   that are already there. Every kind starts with ch_ and doPost sends those here before anything else runs.
   Each client has its OWN Google Sheet, its OWN Drive folder, its OWN two passcodes and its OWN Config tab.
   Client side forms start with c_, vendor side forms start with v_, City Wide notes start with w_.
   Visibility: each side sees what it sent. It sees the other side's entries only after City Wide shares them,
   except the forms listed as auto. Keys listed in priv never leave City Wide and the side that typed them.
   Passcodes are made by the script, kept in script properties, and shown only to a signed in City Wide user.
   Emails: this module never sends anything by itself (TJ, 12/30/2026). There is no morning email and no alert on a new
   entry. An email goes out only when a signed in City Wide person fills in Send an update and taps Send. Each one is
   written to the Sent tab of that client's Sheet. */
var CH_TZ = 'America/Los_Angeles';
var CH_ROOT = 'https://citywidelv.github.io/';
var CH_HUBS = {
  infinity: { board: ['v_night'], rows: ['Inpatient Unit', 'Administration Office'], quiet: true, name: 'Infinity Hospice Care', book: 'CW Infinity Hospice Hub', path: 'infinity-hub/', auto: ['c_ready'],
    schedule: '', since: '',
    jf: [{ id: '250616285458160', form: 'v_night', site: 'Inpatient Unit' }, { id: '250567363904057', form: 'v_night', site: 'Administration Office' }] },
  stile: { board: ['v_night'], rows: ['Clinic'], quiet: true, name: 'Stile Aesthetics', book: 'CW Stile Aesthetics Hub', path: 'stile-hub/', auto: ['c_ready'], schedule: '', since: '',
    jf: [{ id: '260467241313046', form: 'c_request', site: '' }] },
  cancer: { name: 'Comprehensive Cancer Centers', book: 'CW Cancer Centers Hub', path: 'cancer-centers-hub/', auto: [], schedule: '', since: '',
    jf: [{ id: '252935932465163', form: 'c_request', site: '?' }] },
  fox5: { board: ['v_shift'], ends: { Day: 12, Overnight: 29, Evening: 24 }, name: 'KVVU Fox 5', book: 'CW Fox 5 Hub', path: 'fox5-hub/', auto: ['c_expect', 'c_orders', 'v_incident'],
    schedule: 'Day: Mon Tue Wed Thu Fri; Overnight: Sun Mon Tue Wed Thu; Evening: Fri Sat', since: '',
    jf: [{ id: '240787291567065', form: 'v_shift', site: '?' }] },
  amplus: { board: ['v_night', 'v_doors'], quiet: true, name: 'Amplus Academy', book: 'CW Amplus Academy Hub', path: 'amplus-hub/', auto: ['c_schedule'],
    schedule: 'Durango: Mon Tue Wed Thu Fri; Rainbow: Mon Tue Wed Thu Fri', since: '2026-10-02',
    jf: [{ id: '262735922298165', form: 'v_doors', site: '?' }] }
};
var CH_HEADERS = ['id', 'created_at', 'form', 'title', 'side', 'by', 'site', 'day', 'line', 'flag', 'status', 'shared', 'reply', 'cw_note', 'answers', 'photos', 'updated_at', 'source'];
/* Problem and supply reports are written to City Wide, so they always wait for City Wide to share them. */
var CH_HOLD = ['v_problem', 'v_supplies', 'v_walk'];
var CH_PRIV = { client: ['by', 'reach', 'parts', 'internal'], vendor: ['by', 'reach', 'invoice', 'internal'] };
var CH_CFG = [
  ['client_to', '', 'Customer emails, filled in for you when you send an update. Commas between emails.'],
  ['vendor_to', '', 'The vendor owner, filled in for you when you send an update.'],
  ['share_reports', 'review', 'How vendor reports reach the customer.'],
  ['schedule', '', 'Expected reports, such as Durango: Mon Tue Wed Thu Fri; Rainbow: Mon Wed Fri. Blank turns off missing report checks.'],
  ['vendor_since', '', 'YYYY-MM-DD the current vendor started. The vendor never sees anything dated before it.'],
  ['reply_to', 'lvservicecall@gocitywide.com', 'Where replies to an update go.']
];
var CH_KEYS = CH_CFG.map(function (r) { return r[0]; });

function chDispatch(d) {
  var k = String(d.kind || ''), id = String(d.hub || ''), h = CH_HUBS.hasOwnProperty(id) ? CH_HUBS[id] : null;
  if (!h) return { ok: false, error: 'Unknown hub.' };
  var role = chRole_(d, id);
  if (role === 'wait') return { ok: false, error: 'Too many tries. Wait ten minutes, then try again.' };
  if (k === 'ch_auth') return role ? { ok: true, role: role } : { ok: false, error: 'locked' };
  if (!role) return { ok: false, error: 'locked' };
  if (k === 'ch_home') return chHome_(id, role);
  if (k === 'ch_get') return chGet_(id, role, String(d.id || ''));
  if (k === 'ch_save') return chSave_(id, role, d);
  if (k === 'ch_photo_put') return chPhotoPut_(id, role, d);
  if (k === 'ch_photo') return chPhotoGet_(id, role, d);
  if (k === 'ch_board') return chBoard_(id, role, String(d.week || ''));
  if (role !== 'team') return { ok: false, error: 'City Wide only.' };
  if (k === 'ch_update') return chUpdate_(id, d);
  if (k === 'ch_share_clean') return chShareClean_(id, String(d.from || ''), String(d.to || ''));
  if (k === 'ch_config') return { ok: true, rows: chCfgRows_(id).filter(function (r) { return CH_KEYS.indexOf(r.key) >= 0; }).map(function (r) { r.help = CH_CFG[CH_KEYS.indexOf(r.key)][2]; return r; }), access: chAccess_(id), sheet: chSS_(id).getUrl() };
  if (k === 'ch_config_set') return chCfgSet_(id, String(d.key || ''), String(d.value === undefined ? '' : d.value));
  if (k === 'ch_new_code') { chNewCode_(id, d.side === 'vendor' ? 'VENDOR' : 'CLIENT'); return { ok: true, access: chAccess_(id) }; }
  if (k === 'ch_mail') return chMail_(id, d);
  if (k === 'ch_sync') return { ok: true, added: chSync_(id) };
  return { ok: false, error: 'unknown kind' };
}

/* ---------- passcodes ---------- */
function chP_(k, v) { var p = PropertiesService.getScriptProperties(); if (v !== undefined) { p.setProperty(k, v); return v; } return String(p.getProperty(k) || ''); }
function chNorm_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function chNewCode_(id, side) {
  var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', hex = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''), out = '';
  for (var i = 0; i < 8; i++) out += abc.charAt(parseInt(hex.substr(i * 4, 4), 16) % abc.length);
  return chP_('CH_' + id.toUpperCase() + '_' + side, out);
}
function chCode_(id, side) { return chP_('CH_' + id.toUpperCase() + '_' + side) || chNewCode_(id, side); }
function chAccess_(id) { var f = function (c) { return c.slice(0, 4) + '-' + c.slice(4); }; return { client: f(chCode_(id, 'CLIENT')), vendor: f(chCode_(id, 'VENDOR')) }; }
function chRole_(d, id) {
  var raw = String(d.passcode || ''); if (!raw) return '';
  var team = chP_('BX_TEAM_PASSCODE');
  if (team && raw === team) return 'team';
  var c = CacheService.getScriptCache(), ck = 'ch_bad_' + id, bad = +(c.get(ck) || 0), n = chNorm_(raw);
  if (n && n === chCode_(id, 'CLIENT')) return 'client';
  if (n && n === chCode_(id, 'VENDOR')) return 'vendor';
  if (bad >= 40) return 'wait';
  c.put(ck, String(bad + 1), 600);
  return '';
}

/* ---------- storage: one Sheet and one folder per client ---------- */
var CH_SS_ = {};
function chSS_(id) {
  if (CH_SS_[id]) return CH_SS_[id];
  var h = CH_HUBS[id], K = 'CH_' + id.toUpperCase(), sid = chP_(K + '_SHEET_ID'), ss = null;
  if (!sid) {
    var lock = LockService.getScriptLock(); lock.waitLock(25000);
    try {
      sid = chP_(K + '_SHEET_ID');
      if (!sid) {
        ss = SpreadsheetApp.create(h.book);
        var f = DriveApp.createFolder(h.book);
        try { ss.addEditor(BX_EDITOR); f.addEditor(BX_EDITOR); } catch (e) {}
        try { DriveApp.getFileById(ss.getId()).moveTo(f); } catch (e) {}
        var e1 = ss.getSheets()[0]; e1.setName('Entries');
        e1.getRange(1, 1, e1.getMaxRows(), CH_HEADERS.length).setNumberFormat('@');
        e1.getRange(1, 1, 1, CH_HEADERS.length).setValues([CH_HEADERS]).setFontWeight('bold'); e1.setFrozenRows(1);
        var cf = ss.insertSheet('Config'); cf.getRange('A:C').setNumberFormat('@');
        var seed = CH_CFG.map(function (r) { return [r[0], r[0] === 'schedule' ? h.schedule : r[0] === 'vendor_since' ? h.since : r[1], r[2]]; });
        cf.getRange(1, 1, 1, 3).setValues([['key', 'value', 'what it does']]).setFontWeight('bold'); cf.getRange(2, 1, seed.length, 3).setValues(seed);
        SpreadsheetApp.flush();
        chP_(K + '_FOLDER_ID', f.getId()); chP_(K + '_LIVE_AT', new Date().toISOString()); chP_(K + '_SHEET_ID', ss.getId());
      }
    } finally { lock.releaseLock(); }
  }
  return (CH_SS_[id] = ss || SpreadsheetApp.openById(sid));
}
function chTab_(id) { return chSS_(id).getSheetByName('Entries'); }
function chRowObj_(r, n) {
  var o = { _row: n };
  CH_HEADERS.forEach(function (h, i) { o[h] = r[i] instanceof Date ? r[i].toISOString() : String(r[i] === null || r[i] === undefined ? '' : r[i]).trim(); });
  o.flag = o.flag === 'yes'; o.shared = o.shared === 'yes';
  return o;
}
function chAll_(id) { var v = chTab_(id).getDataRange().getValues(); v.shift(); return v.map(function (r, i) { return chRowObj_(r, i + 2); }).filter(function (o) { return o.id; }); }
function chFind_(id, eid) { if (!eid) return null; var a = chAll_(id); for (var i = a.length - 1; i >= 0; i--) if (a[i].id === eid) return a[i]; return null; }
function chCell_(v, n) { var s = String(v === undefined || v === null ? '' : v).slice(0, n || 500); return /^[=+\-@']/.test(s) ? ' ' + s : s; }
function chAppend_(id, rows) {
  if (!rows.length) return;
  var sh = chTab_(id), at = sh.getLastRow() + 1, need = at + rows.length - 1 - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need);
  sh.getRange(at, 1, rows.length, CH_HEADERS.length).setNumberFormat('@').setValues(rows.map(function (o) {
    return CH_HEADERS.map(function (h) { var v = o[h]; if (h === 'flag' || h === 'shared') v = v ? 'yes' : ''; return chCell_(v, h === 'answers' ? 48000 : h === 'photos' ? 20000 : 2000); });
  }));
}
function chSet_(id, row, o) { var sh = chTab_(id); for (var k in o) { var c = CH_HEADERS.indexOf(k); if (c < 0) continue; var v = o[k]; if (k === 'flag' || k === 'shared') v = v ? 'yes' : ''; sh.getRange(row, c + 1).setValue(chCell_(v, k === 'photos' ? 20000 : k === 'answers' ? 48000 : 2000)); } }

function chCfgRows_(id) { var v = chSS_(id).getSheetByName('Config').getDataRange().getValues(); v.shift(); return v.filter(function (r) { return r[0]; }).map(function (r) { return { key: String(r[0]), value: String(r[1]).trim(), help: String(r[2]) }; }); }
function chCfg_(id) { var o = {}; chCfgRows_(id).forEach(function (r) { o[r.key] = r.value; }); return o; }
function chCfgSet_(id, key, value) {
  var rows = chCfgRows_(id), at = -1; rows.forEach(function (r, i) { if (r.key === key) at = i; });
  if (at < 0 || CH_KEYS.indexOf(key) < 0) return { ok: false, error: 'No setting called ' + key + '.' };
  value = value.trim();
  if (/_to$/.test(key) && value) { var bad = value.split(/[,;\s]+/).filter(function (x) { return x && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); }); if (bad.length) return { ok: false, error: bad[0] + ' is not a full email address.' }; }
  if (key === 'share_reports') value = /^(auto|all)$/i.test(value) ? value.toLowerCase() : 'review';
  if (key === 'vendor_since' && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { ok: false, error: 'Use a date like 2026-10-02.' };
  chSS_(id).getSheetByName('Config').getRange(at + 2, 2).setNumberFormat('@').setValue(chCell_(value, 1000));
  return { ok: true, rows: chCfgRows_(id) };
}

/* ---------- who sees what ---------- */
function chOpen_(o, cfg) { return o.side === 'vendor' && cfg.share_reports === 'all' && CH_HOLD.indexOf(o.form) < 0; }
function chSees_(o, role, cfg) {
  if (role === 'team') return true;
  if (o.side === 'cw') return o.form === 'w_' + role;
  if (role === 'vendor' && cfg.vendor_since && (o.day || o.created_at.slice(0, 10)) < cfg.vendor_since) return false;
  return o.side === role || o.shared || (role === 'client' && chOpen_(o, cfg));
}
function chShort_(o, role, cfg) {
  var own = o.side === role || role === 'team', x = { id: o.id, at: o.created_at, form: o.form, title: o.title, side: o.side, by: own || o.side === 'cw' ? o.by : '', site: o.site, day: o.day, line: o.line, flag: o.flag, status: o.status, shared: o.shared || !own, reply: own ? o.reply : '', photos: chPh_(o).length, source: o.source };
  if (role === 'team') { x.cw_note = o.cw_note; if (cfg && chOpen_(o, cfg)) x.shared = x.open = true; }
  return x;
}
function chPh_(o) { try { return JSON.parse(o.photos || '[]'); } catch (e) { return []; } }
function chHome_(id, role) {
  var cfg = chCfg_(id), all = chAll_(id).filter(function (o) { return chSees_(o, role, cfg); });
  all.sort(function (a, b) { return a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0; });
  var out = { ok: true, role: role, total: all.length, entries: all.slice(0, role === 'team' ? 250 : 120).map(function (o) { return chShort_(o, role, cfg); }) };
  if (role === 'team') { out.missing = chMissing_(id, cfg, all); out.to = { client: cfg.client_to || '', vendor: cfg.vendor_to || '' }; }
  return out;
}
function chGet_(id, role, eid) {
  var cfg = chCfg_(id), o = chFind_(id, eid); if (!o || !chSees_(o, role, cfg)) return { ok: false, error: 'That entry is not here. It may not be shared yet.' };
  var x = chShort_(o, role, cfg), ans = []; try { ans = JSON.parse(o.answers || '[]'); } catch (e) {}
  var hide = role === 'team' || o.side === role || o.side === 'cw' ? [] : (CH_PRIV[role] || []);
  x.answers = ans.map(function (s) { return { s: s.s, i: (s.i || []).filter(function (q) { return hide.indexOf(q.k) < 0; }) }; }).filter(function (s) { return s.i.length; });
  x.pics = chPh_(o).filter(function (p) { return hide.indexOf(p.f) < 0; }).map(function (p) { return { p: p.p, f: p.f, t: p.t || '' }; });
  x.photos = x.pics.length;
  return { ok: true, entry: x };
}
function chPlan_(cfg) { return String(cfg.schedule || '').split(';').map(function (p) { var m = p.split(':'); return { site: (m[0] || '').trim(), days: (m[1] || '').match(/Sun|Mon|Tue|Wed|Thu|Fri|Sat/g) || [] }; }).filter(function (p) { return p.site && p.days.length; }); }
/* One week of reports, Sunday to Saturday, one row per shift or building. The first form in board is the one that is due, the
   others show beside it. The customer sees shared reports only and is never told a report is missing or being held, unless
   Sharing reports is set to all. On a quiet hub (cleaning checklists) the customer is never told, whatever the setting. */
function chBoard_(id, role, week) {
  var h = CH_HUBS[id], keys = h.board, key = keys && keys[0], isKey = function (o) { return keys.indexOf(o.form) >= 0; }, nm = function (o) { return o.site || (h.rows && h.rows.length === 1 ? h.rows[0] : h.quiet ? 'Building not given' : 'Shift not given'); }; if (!key) return { ok: false, error: 'This hub has no report board.' };
  var cfg = chCfg_(id), all = chAll_(id), names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], now = new Date(), today = bxYmd_(now), hour = +Utilities.formatDate(now, CH_TZ, 'H');
  var open = role !== 'client' || (cfg.share_reports === 'all' && !h.quiet), sun = function (y) { return bxAddDays_(y, -bxDow_(y)); }, gap = function (a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); };
  var seen = all.filter(function (o) { return chSees_(o, role, cfg); }), first = '', start = '';
  all.forEach(function (o) { if (o.form === key && o.day && (!start || o.day < start)) start = o.day; });
  seen.forEach(function (o) { if (isKey(o) && o.day && (!first || o.day < first)) first = o.day; });
  if (role === 'vendor' && start && cfg.vendor_since > start) start = cfg.vendor_since;
  var cur = sun(today); week = /^\d{4}-\d{2}-\d{2}$/.test(week) ? sun(week) : cur; if (week > cur) week = cur;
  var days = [], plan = chPlan_(cfg), rows = (h.rows || []).slice(), inWeek = function (o) { return o.day >= days[0] && o.day <= days[6]; };
  plan.forEach(function (p) { if (rows.indexOf(p.site) < 0) rows.push(p.site); });
  for (var i = 0; i < 7; i++) days.push(bxAddDays_(week, i));
  var reps = seen.filter(function (o) { return isKey(o) && inWeek(o); });
  reps.forEach(function (o) { var s = nm(o); if (rows.indexOf(s) < 0) rows.push(s); });
  var fig = { due: 0, got: 0, missed: 0, flagged: reps.filter(function (o) { return o.flag; }).length, reports: reps.length };
  var grid = rows.map(function (site) {
    var p = plan.filter(function (x) { return x.site === site; })[0], end = (h.ends && h.ends[site]) || 32;
    return { site: site, cells: days.map(function (y, n) {
      var mine = reps.filter(function (o) { return o.day === y && nm(o) === site; }).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
      var due = !!p && p.days.indexOf(names[n]) >= 0, over = gap(y, today) * 24 + hour > end, st = mine.length ? 'in' : !due || !start || y < start ? 'none' : !over ? 'wait' : open ? 'miss' : h.quiet ? 'none' : 'held';
      if (due && over && start && y >= start) { fig.due++; if (mine.length) fig.got++; else fig.missed++; }
      return { day: y, st: st, reps: mine.map(function (o) { var x = { id: o.id, at: o.created_at, flag: o.flag, form: o.form }; if (role !== 'client') { x.by = o.by; x.shared = o.shared || chOpen_(o, cfg); } return x; }) };
    }) };
  });
  if (!open) { delete fig.due; delete fig.got; delete fig.missed; }
  var notes = seen.filter(function (o) { return inWeek(o) && (h.quiet ? (isKey(o) && o.flag) || /^v_(problem|supplies|detail)$/.test(o.form) : isKey(o) || o.form === 'v_incident'); }).sort(function (a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : a.created_at < b.created_at ? 1 : -1; });
  fig.incidents = notes.filter(function (o) { return o.form === (h.quiet ? 'v_problem' : 'v_incident'); }).length;
  var out = { ok: true, week: week, current: cur, first: first ? sun(first) : cur, latest: seen.reduce(function (m, o) { return isKey(o) && o.day > m && o.day <= today ? o.day : m; }, ''), days: days, today: today, rows: grid, fig: fig, open: open, notes: notes.map(function (o) { return chShort_(o, role, cfg); }) };
  if (role === 'team') out.clean = cfg.share_reports === 'all' ? 0 : reps.filter(function (o) { return !o.flag && !o.shared; }).length;
  return out;
}
/* Dates in the last two weeks with a scheduled report and nothing on file. Counting starts at the first report. */
function chMissing_(id, cfg, all) {
  var plan = chPlan_(cfg);
  if (!plan.length) return [];
  var key = id === 'fox5' ? 'v_shift' : 'v_night', got = {}, first = '';
  all.forEach(function (o) { if (o.form !== key) return; got[o.site + '|' + o.day] = 1; if (o.day && (!first || o.day < first)) first = o.day; });
  if (!first) return [];
  var out = [], names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], today = bxYmd_(new Date());
  for (var i = 1; i <= 14; i++) { var y = bxAddDays_(today, -i); if (y < first) break; var dn = names[bxDow_(y)]; plan.forEach(function (p) { if (p.days.indexOf(dn) >= 0 && !got[p.site + '|' + y]) out.push({ site: p.site, day: y }); }); }
  return out;
}

/* ---------- saving ---------- */
function chSave_(id, role, d) {
  var form = String(d.form || ''), eid = String(d.id || ''), pre = form.slice(0, 2), h = CH_HUBS[id];
  if (!/^[cvw]_[a-z]{2,20}$/.test(form) || !/^e[a-z0-9]{12,30}$/.test(eid)) return { ok: false, error: 'This form did not load right. Refresh the page and try again.' };
  var side = { c_: 'client', v_: 'vendor', w_: 'cw' }[pre];
  if (role !== 'team' && side !== role) return { ok: false, error: 'This form belongs to the other side of the hub.' };
  if (!Array.isArray(d.answers)) return { ok: false, error: 'Nothing was filled in.' };
  var ans = d.answers.slice(0, 40).map(function (s) { return { s: String(s && s.s || '').slice(0, 120), i: (Array.isArray(s && s.i) ? s.i : []).slice(0, 80).map(function (q) { var o = { k: String(q.k || '').slice(0, 30), q: String(q.q || '').slice(0, 240), a: String(q.a || '').slice(0, 4000) }; if (q.n) o.n = String(q.n).slice(0, 600); if (q.b) o.b = 1; return o; }) }; });
  var js = JSON.stringify(ans); if (js.length > 47000) return { ok: false, error: 'That is too much text for one report. Shorten the notes and send again.' };
  var cfg = chCfg_(id), now = new Date(), clean = !d.flag;
  var o = { id: eid, created_at: now.toISOString(), form: form, title: String(d.title || form).slice(0, 80), side: side, by: String(d.by || '').slice(0, 80), site: String(d.site || '').slice(0, 80), day: /^\d{4}-\d{2}-\d{2}$/.test(d.day || '') ? d.day : bxYmd_(now), line: String(d.line || '').slice(0, 300), flag: !!d.flag, status: 'new', shared: side === 'cw' || h.auto.indexOf(form) >= 0 || (side === 'vendor' && cfg.share_reports === 'auto' && clean), reply: '', cw_note: '', answers: js, photos: '[]', updated_at: now.toISOString(), source: 'hub' };
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try { if (chFind_(id, eid)) return { ok: true, id: eid, again: true }; chAppend_(id, [o]); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  return { ok: true, id: eid };
}
function chUpdate_(id, d) {
  var o = chFind_(id, String(d.id || '')); if (!o) return { ok: false, error: 'That entry is no longer here.' };
  var set = { updated_at: new Date().toISOString() };
  if (d.status !== undefined) { if (['new', 'seen', 'scheduled', 'done', 'closed'].indexOf(d.status) < 0) return { ok: false, error: 'Unknown status.' }; set.status = d.status; }
  if (d.shared !== undefined) { set.shared = !!d.shared; if (o.status === 'new' && o.side === 'vendor' && d.status === undefined) set.status = 'seen'; }
  if (d.reply !== undefined) set.reply = String(d.reply);
  if (d.cw_note !== undefined) set.cw_note = String(d.cw_note);
  chSet_(id, o._row, set); SpreadsheetApp.flush();
  return { ok: true, entry: chShort_(chFind_(id, o.id), 'team') };
}
/* Shares reports with nothing flagged. With dates it covers that range and the old Jotform reports too. */
function chShareClean_(id, from, to) {
  var keys = CH_HUBS[id].board || [], n = 0, lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var sh = chTab_(id), last = sh.getLastRow(); if (last < 2) return { ok: true, shared: 0 };
    var a = chAll_(id), cs = CH_HEADERS.indexOf('shared') + 1, st = CH_HEADERS.indexOf('status') + 1, S = sh.getRange(2, cs, last - 1, 1), T = sh.getRange(2, st, last - 1, 1), sv = S.getValues(), tv = T.getValues();
    a.forEach(function (o) { if (o.side === 'vendor' && !o.flag && !o.shared && (from ? keys.indexOf(o.form) >= 0 && o.day >= from && o.day <= to : o.source === 'hub')) { sv[o._row - 2][0] = 'yes'; if (o.status === 'new') tv[o._row - 2][0] = 'seen'; n++; } });
    if (n) { S.setValues(sv); T.setValues(tv); }
  } finally { lock.releaseLock(); }
  return { ok: true, shared: n };
}

/* ---------- photos ---------- */
function chMonthFolder_(id, ymd) {
  var root = DriveApp.getFolderById(chP_('CH_' + id.toUpperCase() + '_FOLDER_ID')), m = String(ymd || '').slice(0, 7) || 'undated';
  var p = root.getFoldersByName('Photos'), pf = p.hasNext() ? p.next() : root.createFolder('Photos'), q = pf.getFoldersByName(m);
  return q.hasNext() ? q.next() : pf.createFolder(m);
}
function chPhotoPut_(id, role, d) {
  var pid = String(d.pid || ''), data = String(d.data || ''), m = data.match(/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/);
  if (!/^p[a-z0-9]{8,24}$/.test(pid) || !m || m[1].length > 3500000) return { ok: false, error: 'That photo could not be read.' };
  var o = chFind_(id, String(d.id || '')); if (!o || (role !== 'team' && o.side !== role)) return { ok: false, error: 'Report not found.' };
  if (Date.now() - Date.parse(o.created_at) > 2 * 864e5) return { ok: false, error: 'This report is closed to new photos.' };
  var ph = chPh_(o); if (ph.some(function (p) { return p.p === pid; })) return { ok: true }; if (ph.length >= 60) return { ok: false, error: 'This report already has 60 photos.' };
  var file = chMonthFolder_(id, o.day).createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg', o.id + '_' + pid + '.jpg'));
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try { var c = chFind_(id, o.id); ph = chPh_(c); if (!ph.some(function (p) { return p.p === pid; })) { ph.push({ p: pid, f: String(d.field || '').slice(0, 30), t: String(d.label || '').slice(0, 80), d: file.getId() }); chSet_(id, c._row, { photos: JSON.stringify(ph) }); SpreadsheetApp.flush(); } } finally { lock.releaseLock(); }
  return { ok: true };
}
function chPhotoGet_(id, role, d) {
  var g = chGet_(id, role, String(d.id || '')); if (!g.ok) return g;
  var pid = String(d.pid || ''); if (!g.entry.pics.some(function (p) { return p.p === pid; })) return { ok: false, error: 'Photo not found.' };
  var p = chPh_(chFind_(id, String(d.id))).filter(function (x) { return x.p === pid; })[0], blob = null;
  if (p.d) { if (p.f === 'jf') blob = chThumb_(p.d); if (!blob) { try { blob = DriveApp.getFileById(p.d).getBlob(); } catch (e) {} } }
  if (!blob && p.u) blob = chJfBlob_(p.u);
  if (!blob) return { ok: false, error: 'Photo not available.' };
  if (/hei[cf]/i.test(blob.getContentType())) return { ok: false, error: 'This photo is still being prepared. Try again in a few minutes.' };
  return { ok: true, src: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
/* Jotform sends photos as plain bytes and turns some calls away, so read the first bytes for the type and try again. */
function chImgType_(b) {
  var h = b.slice(0, 12).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
  return h.indexOf('ffd8') === 0 ? 'image/jpeg' : h.indexOf('89504e47') === 0 ? 'image/png' : h.indexOf('47494638') === 0 ? 'image/gif' : h.slice(0, 8) === '52494646' && h.slice(16, 24) === '57454250' ? 'image/webp' : h.slice(8, 16) === '66747970' && /^(68656963|68656978|6d696631|68657663)/.test(h.slice(16, 24)) ? 'image/heic' : '';
}
function chJfBlob_(u) {
  if (!/^https:\/\/([a-z0-9-]+\.)*jotform\.com\//i.test(u)) return null;
  var base = encodeURI(decodeURI(u)), key = base + (u.indexOf('?') < 0 ? '?' : '&') + 'apiKey=' + bxProp_('JF_API_KEY');
  for (var i = 0; i < 5; i++) {
    var r = UrlFetchApp.fetch(i % 2 ? base : key, { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() === 200) { var b = r.getBlob(), t = chImgType_(b.getBytes()); if (t) return b.setContentType(t); return null; }
    if (r.getResponseCode() === 404) return null;
    Utilities.sleep(500 * (i + 1));
  }
  return null;
}
/* A phone sized copy from Drive. It also turns iPhone HEIC photos into JPEG. */
function chThumb_(fid) {
  try {
    var r = UrlFetchApp.fetch('https://drive.google.com/thumbnail?id=' + fid + '&sz=w1400', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) return null; var b = r.getBlob(), t = chImgType_(b.getBytes()); return t ? b.setContentType(t) : null;
  } catch (e) { return null; }
}

/* ---------- the Jotforms that are already in use keep running and land here too ---------- */
function chPlain_(a) {
  if (a === null || a === undefined) return '';
  if (Array.isArray(a)) return a.map(chPlain_).filter(Boolean).join(', ');
  if (typeof a === 'object') return Object.keys(a).map(function (k) { return chPlain_(a[k]); }).filter(Boolean).join(' ');
  return String(a).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
function chJfParse_(id, f, s) {
  var qs = Object.keys(s.answers || {}).map(function (k) { return s.answers[k]; }).filter(function (q) { return q && (/head/.test(q.type) || (q.answer !== undefined && q.answer !== '' && q.answer !== null)); });
  qs.sort(function (a, b) { return (+a.order || 0) - (+b.order || 0); });
  var at = new Date(String(s.created_at).replace(' ', 'T') + '-05:00'), sum = Date.parse(at), off = +Utilities.formatDate(at, 'America/New_York', 'Z') / 100; at = new Date(sum - (off + 5) * 36e5);
  var o = { by: '', site: f.site === '?' ? '' : f.site, day: '', items: [], pics: [], flag: false, yes: 0, no: 0 }, area = '', freq = '', night = f.form === 'v_night', put = function (i) { if (night) i.s = area ? area + (freq ? ', ' + freq : '') : 'Visit'; o.items.push(i); };
  qs.forEach(function (q) {
    var t = String(q.type || ''), text = chPlain_(q.text).replace(/[:?]?\s*$/, function (m) { return /\?/.test(m) ? '?' : ''; }), v = q.answer;
    /* the nightly forms repeat the same task under each area, so keep the heading it came from */
    if (night && /head/.test(t)) { var fr = text.match(/(daily|weekly|monthly|quarterly|as needed) tasks$/i); if (fr) freq = /daily/i.test(fr[1]) ? '' : fr[1].toLowerCase(); else if (/damage|photos/i.test(text)) { area = 'Report and photos'; freq = ''; } else if (o.items.length && !/checklist|scheduled/i.test(text)) { area = text; freq = ''; } return; }
    if (night && !text && area === 'Report and photos') text = 'Any damage or oddities to report?';
    if (/head|button|text$|captcha|image|divider|pagebreak|signature/.test(t) && t !== 'control_textbox' && t !== 'control_textarea') return;
    /* form plumbing, not answers: hidden sender fields, calculations, blank labels and the Friday questions that only open more items */
    if (!text || /^sender( name| email)?$|^calculation$|^is it (the last )?friday/i.test(text) || /calculation|widget_hidden/.test(t) || /^FORMAT\(/.test(chPlain_(v)) || /^lvservicecall@/i.test(chPlain_(v))) return;
    if (/email|phone/.test(t) || /e-?mail|phone number/i.test(text)) { put({ k: 'reach', q: text, a: chPlain_(q.prettyFormat || v) }); return; }
    if (/fileupload|imageupload/.test(t) || /jotform\.com\/uploads\//.test(chPlain_(v))) { (Array.isArray(v) ? v : [v]).forEach(function (u) { if (/^https:/.test(String(u))) o.pics.push({ p: 'pjf' + String(s.id).slice(-8) + o.pics.length, f: 'jf', t: text.slice(0, 60), u: String(u) }); }); return; }
    if (/fullname/.test(t) || (!o.by && /name/i.test(text) && !/center|site|account/i.test(text))) { o.by = chPlain_(q.prettyFormat || v).slice(0, 80); return; }
    if (/datetime/.test(t) && !o.day && v && v.year) { o.day = v.year + '-' + ('0' + v.month).slice(-2) + '-' + ('0' + v.day).slice(-2); put({ k: 'when', q: text, a: chPlain_(q.prettyFormat || v) }); return; }
    if (f.site === '?' && !o.site && (/shift|campus|which|site|location|center/i.test(text)) && !/how|went/i.test(text)) { o.site = chPlain_(v).slice(0, 80); }
    if (v && typeof v === 'object' && !Array.isArray(v) && !/datetime|time|address/.test(t)) { Object.keys(v).forEach(function (k) { var a = chPlain_(v[k]); if (a) put({ k: 'jf', q: k, a: a }); }); return; }
    put({ k: /invoic/i.test(text) ? 'invoice' : 'jf', q: text, a: chPlain_(/datetime|time/.test(t) && q.prettyFormat ? q.prettyFormat : v).slice(0, 3000) });
  });
  o.items.forEach(function (i) { if (/^yes$/i.test(i.a)) o.yes++; if (/^no$/i.test(i.a)) { o.no++; if (!/damage|irregular|incident|turn|escort|alarm|oddit|door problem|guest|talent|visitor|general observ/i.test(i.q) && !/, as needed$/.test(i.s || '')) i.b = 1; } });
  o.flag = o.items.some(function (i) { return i.b || (/^yes$/i.test(i.a) && /damage|irregular|incident|oddit|door problem|not locked|propped open/i.test(i.q)); });
  if (id === 'fox5') o.site = chFoxShift_(o.site, at, o.day);
  if (id === 'amplus') o.site = /rainbow/i.test(o.site) ? 'Rainbow' : /durango/i.test(o.site) ? 'Durango' : o.site;
  o.at = at; o.doors = f.form === 'v_doors';
  if (!o.day) o.day = bxYmd_(new Date(at.getTime() - (f.form === 'v_night' ? 6 : 0) * 36e5));
  if (id === 'fox5' && ((o.site === 'Overnight' && +Utilities.formatDate(at, CH_TZ, 'H') < 12) || (o.site === 'Evening' && +Utilities.formatDate(at, CH_TZ, 'H') < 3))) o.day = bxAddDays_(bxYmd_(at), -1);
  if (id === 'amplus') { o.items.forEach(function (i) { if (/^(doors checked|doors locked|no doors propped open)$/i.test(i.q) && !/^i checked every|^every door|^no doors were propped/i.test(i.a)) i.b = 1; }); o.flag = o.flag || o.items.some(function (i) { return i.b; }); }
  return o;
}
/* The guard form only says First or Second shift, so the time it was sent decides which shift it was. */
function chFoxShift_(label, at, day) {
  if (/evening/i.test(label)) return 'Evening';
  var h = +Utilities.formatDate(at, CH_TZ, 'H'), dow = bxDow_(bxYmd_(at));
  if (h >= 8 && h < 17) return 'Day';
  if (h >= 17) return dow === 5 || dow === 6 ? 'Evening' : 'Overnight';
  if (h < 3 && (dow === 6 || dow === 0)) return 'Evening';
  return 'Overnight';
}
function chJfAns_(o) { var out = [], at = {}; o.items.forEach(function (i) { var s = i.s || 'Answers', c = { k: i.k, q: i.q, a: i.a }; if (i.b) c.b = 1; if (!at[s]) out.push(at[s] = { s: s, i: [] }); at[s].i.push(c); }); return out; }
function chJfLine_(o) { var bad = o.items.filter(function (i) { return i.b; }); if (o.doors) return bad.length ? bad[0].a.slice(0, 200) : 'Every door checked and locked. None propped open.'; var dmg = o.items.some(function (i) { return /damage/i.test(i.q) && /^yes$/i.test(i.a); }); return (o.yes - (dmg ? 1 : 0)) + ' tasks done' + (bad.length ? ', ' + bad.length + ' not done. ' + bad[0].q.slice(0, 90) : '') + (dmg ? (bad.length ? ' ' : '. ') + 'Damage or something odd reported.' : ''); }
function chJfSum_(f, o) {
  var txt = o.items.filter(function (i) { return i.k === 'jf' && i.a !== o.site && !/^(yes|no)$/i.test(i.a) && i.a.length > 12; }), first = txt.filter(function (i) { return /detail|feedback|describe|observ/i.test(i.q); })[0] || txt[0];
  return (f.form.charAt(0) === 'c' || f.form === 'v_shift') && first ? first.a.slice(0, 200) : chJfLine_(o);
}
/* Run from the editor after a change to how Jotform answers are read. Keeps status, sharing, replies, notes and photos. */
function chReparse() {
  Object.keys(CH_HUBS).forEach(function (id) {
    var rows = {}, n = 0; chAll_(id).forEach(function (o) { if (o.source === 'jotform') rows[o.id] = o; });
    CH_HUBS[id].jf.forEach(function (f) { bxJfPage_(f, 0, '').forEach(function (s) {
      var x = rows['ejf' + s.id]; if (!x) return; var o = chJfParse_(id, f, s), js = JSON.stringify(chJfAns_(o)); if (js.length > 47000) return;
      chSet_(id, x._row, { by: o.by, site: o.site, day: o.day, line: chJfSum_(f, o), flag: o.flag, answers: js }); n++;
    }); });
    Logger.log(id + ' read again ' + n);
  });
}
function chSync_(id) {
  var h = CH_HUBS[id], added = 0, live = chP_('CH_' + id.toUpperCase() + '_LIVE_AT'); chSS_(id);
  live = chP_('CH_' + id.toUpperCase() + '_LIVE_AT');
  var have = {}, last = ''; chAll_(id).forEach(function (o) { if (o.source.indexOf('jotform') === 0) { have[o.id] = 1; if (o.created_at > last) last = o.created_at; } });
  var since = last ? Utilities.formatDate(new Date(Date.parse(last) - 3 * 864e5), 'UTC', 'yyyy-MM-dd HH:mm:ss') : '', add = [];
  h.jf.forEach(function (f) {
    for (var off = 0; off < 10000; off += 1000) {
      var page = bxJfPage_(f, off, since);
      page.forEach(function (s) {
        var eid = 'ejf' + s.id; if (have[eid] || String(s.status || '') !== 'ACTIVE') return; have[eid] = 1;
        var o = chJfParse_(id, f, s), side = f.form.charAt(0) === 'c' ? 'client' : 'vendor', at = o.at.toISOString(), old = at < live;
        var js = JSON.stringify(chJfAns_(o)); if (js.length > 47000) js = JSON.stringify([{ s: 'Answers', i: o.items.slice(0, 60) }]).slice(0, 47000);
        add.push({ id: eid, created_at: at, form: f.form, title: { v_night: 'Nightly checklist', v_shift: 'Shift report', v_doors: 'Door check' }[f.form] || 'Request', side: side, by: o.by, site: o.site, day: o.day, line: chJfSum_(f, o), flag: o.flag, status: old ? 'closed' : 'new', shared: false, reply: '', cw_note: '', answers: js, photos: JSON.stringify(o.pics.slice(0, 40)), updated_at: at, source: 'jotform' });
      });
      if (page.length < 1000) break;
    }
  });
  if (add.length) {
    add.sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
    var lock = LockService.getScriptLock(); lock.waitLock(25000);
    try { var now = {}; chAll_(id).forEach(function (o) { now[o.id] = 1; }); add = add.filter(function (o) { return !now[o.id]; }); chAppend_(id, add); SpreadsheetApp.flush(); added = add.length; } finally { lock.releaseLock(); }
  }
  return added;
}
/* Copies Jotform photos into the client's own folder, because Jotform does not keep them for long. */
function chArchive_(id, max, until) {
  var a = chAll_(id), done = 0;
  for (var i = a.length - 1; i >= 0 && done < max && Date.now() < until; i--) {
    var o = a[i]; if (o.source !== 'jotform') continue;
    var ph = chPh_(o), hit = false;
    for (var j = 0; j < ph.length && Date.now() < until; j++) { var p = ph[j]; if (p.d || !p.u || (+p.x || 0) > 3) continue; hit = true; try { var b = chJfBlob_(p.u); if (b) p.d = chMonthFolder_(id, o.day).createFile(b.setName(o.id + '_' + p.p + '.' + ((b.getContentType() || 'image/jpeg').split('/')[1]))).getId(); else p.x = (+p.x || 0) + 1; } catch (e) { p.x = (+p.x || 0) + 1; } done++; }
    if (hit) chSet_(id, o._row, { photos: JSON.stringify(ph) });
  }
  return done;
}
/* Raise CH_READ after changing how Jotform answers are read. The next chTick reads the old ones again, once. */
var CH_READ = '2';
function chTick() { var t = Date.now(); if (chP_('CH_READ') !== CH_READ) { PropertiesService.getScriptProperties().setProperty('CH_READ', CH_READ); try { chReparse(); } catch (e) { Logger.log(e); } return; } Object.keys(CH_HUBS).forEach(function (id) { try { chSync_(id); } catch (e) { Logger.log(id + ' ' + e); } }); Object.keys(CH_HUBS).forEach(function (id) { if (Date.now() - t < 240000) { try { chArchive_(id, 40, t + 270000); } catch (e) { Logger.log(id + ' ' + e); } } }); }

/* ---------- email ---------- */
function chShell_(id, title, inner, hash, label) { return bxShell_(title, inner, label).split(BX_HUB).join(CH_ROOT + CH_HUBS[id].path + (hash || '')); }
function chRowsHtml_(rows, empty, side) { return rows.length ? '<table style="width:100%;border-collapse:collapse;font-size:14px;">' + rows.map(function (o) { return '<tr><td style="padding:8px 0;border-top:1px solid #e5e5e5;"><b>' + bxEsc_(o.title) + '</b>' + (o.site ? ', ' + bxEsc_(o.site) : '') + (o.day ? ', ' + bxEsc_(Utilities.formatDate(new Date(o.day + 'T12:00:00Z'), 'UTC', 'EEE MMM d')) : '') + '<br>' + bxEsc_(o.line) + (o.reply && o.side === side ? '<br>City Wide: ' + bxEsc_(o.reply) : '') + '</td></tr>'; }).join('') + '</table>' : '<p style="font-size:14px;margin:0;">' + bxEsc_(empty) + '</p>'; }
/* The only thing that emails anyone. A City Wide person picks the side, the dates or one report, adds a note, looks at the
   preview and taps Send. It holds only what that side can already see on the hub. */
function chMail_(id, d) {
  var h = CH_HUBS[id], cfg = chCfg_(id), side = d.side === 'vendor' ? 'vendor' : 'client', note = String(d.note || '').trim().slice(0, 3000), by = String(d.by || '').trim().slice(0, 60);
  var ymd = /^\d{4}-\d{2}-\d{2}$/, from = ymd.test(d.from || '') ? d.from : '', to = ymd.test(d.to || '') ? d.to : bxYmd_(new Date()), rows = [];
  if (d.id) { var one = chFind_(id, String(d.id)); if (!one || !chSees_(one, side, cfg)) return { ok: false, error: 'The ' + (side === 'client' ? 'customer' : 'vendor') + ' cannot see that report yet. Share it first.' }; rows = [one]; }
  else if (from) rows = chAll_(id).filter(function (o) { var y = o.day || o.created_at.slice(0, 10); return chSees_(o, side, cfg) && y >= from && y <= to; }).reverse();
  var total = rows.length; rows = rows.slice(0, 40);
  var inner = (note ? '<p style="font-size:15px;margin:0 0 14px;">' + bxEsc_(note).replace(/\n/g, '<br>') + '</p>' : '') + (from || d.id ? chRowsHtml_(rows, 'Nothing on file for those dates.', side) : '') + (total > rows.length ? '<p style="font-size:14px;">The other ' + (total - rows.length) + ' are on the hub.</p>' : '') + (by ? '<p style="font-size:14px;margin:14px 0 0;">' + bxEsc_(by) + '<br>City Wide Facility Solutions</p>' : '');
  var subject = String(d.subject || '').replace(/\s+/g, ' ').trim().slice(0, 120) || h.name + ' update from City Wide', html = chShell_(id, h.name + ' update', inner, d.id ? '#/r/' + rows[0].id : '#/' + side, 'Open the hub');
  if (!d.send) return { ok: true, n: total, subject: subject, html: html };
  if (!note && !total) return { ok: false, error: 'There is nothing to send. Write a note or pick other dates.' };
  if (!by) return { ok: false, error: 'Add your name.' };
  var parts = String(d.to_list || '').split(/[,;\s]+/).filter(Boolean), list = bxEmails_(d.to_list); if (!parts.length) return { ok: false, error: 'Add an email address.' };
  if (parts.length !== list.length) return { ok: false, error: 'One of the email addresses is not complete.' }; if (list.length > 10) return { ok: false, error: 'Ten addresses at most.' };
  var c = CacheService.getScriptCache(), ck = 'ch_mail_' + id + '_' + String(d.key || '').replace(/[^a-z0-9]/g, '').slice(0, 30); if (!d.key) return { ok: false, error: 'Refresh the page and try again.' };
  if (c.get(ck)) return { ok: true, sent: list, again: true }; c.put(ck, '1', 21600);
  try { MailApp.sendEmail({ to: list.join(','), subject: subject, htmlBody: html, name: 'City Wide Facility Solutions', replyTo: cfg.reply_to || 'lvservicecall@gocitywide.com' }); } catch (e) { c.remove(ck); return { ok: false, error: 'The email did not go out. Check the addresses and try again.' }; }
  try { var ss = chSS_(id), log = ss.getSheetByName('Sent'); if (!log) { log = ss.insertSheet('Sent'); log.getRange(1, 1, 1, 6).setValues([['sent_at', 'by', 'side', 'to', 'subject', 'note']]).setFontWeight('bold'); } log.getRange(log.getLastRow() + 1, 1, 1, 6).setNumberFormat('@').setValues([[new Date().toISOString(), chCell_(by), side, chCell_(list.join(', ')), chCell_(subject), chCell_(note, 3000)]]); } catch (e) {}
  return { ok: true, sent: list };
}

/* Run once from the editor. Makes the five Sheets, folders and passcodes, then sets the one trigger, which reads Jotform and sends no email. Safe to run again. */
function chSetup() {
  Object.keys(CH_HUBS).forEach(function (id) { chSS_(id); chAccess_(id); Logger.log(id + ' ready, added ' + chSync_(id)); });
  ScriptApp.getProjectTriggers().forEach(function (t) { if (/^(chTick|chMorningAll)$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('chTick').timeBased().everyMinutes(15).create();
  Logger.log('triggers now: ' + ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).join(', '));
}
