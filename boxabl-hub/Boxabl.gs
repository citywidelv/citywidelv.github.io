/**
 * CW Boxabl Hub Backend - standalone Apps Script project for citywidelv.github.io/boxabl-hub/ (Dec 9 2026).
 * Same pattern as CW Kens Hub Backend: its own project, its own /exec, its own Sheet and Drive folder.
 * Owner and executing account: citywidenv@cwfs-nv.com.
 *
 * Account facts (from the account folder, Dec 9 2026):
 *   BOXABL, 5345 E North Belt Rd, Suite 115, North Las Vegas, NV 89115. Client contact Ryan Dunn, ryan@boxabl.com.
 *   One rover unarmed guard. Patrol hours (signed proposal Feb 5 2026): Mon to Fri 5:30 PM to 5:00 AM,
 *   Sat and Sun 5:30 AM to 5:00 AM. Hourly checkpoint scans and hourly perimeter walk at Factories 1, 2 and 3.
 *   Guard vendor: Las Vegas Security LLC (Exhibit A effective Sep 1 2026). FSM Alex Manon.
 *
 * Three passcodes, script properties only, never in code:
 *   BX_PASSCODE        BOXABL staff
 *   BX_GUARD_PASSCODE  the guards (Las Vegas Security)
 *   BX_TEAM_PASSCODE   City Wide; the same team passcode every hub uses
 * JF_API_KEY: Jotform API key (tjroberts account). The three door report forms keep running; this reads them.
 *
 * Kinds (doPost, JSON body, text/plain): bx_auth, bx_board, bx_submit, bx_feed, bx_queue, bx_update,
 *   bx_config, bx_config_set, bx_digest_now, bx_digest_dry.
 * Digest: bxDigestDaily 6:00 AM Pacific, last night's patrol. Two emails: BOXABL copy (client_to + client_cc) and
 *   guard vendor copy (vendor_to + vendor_cc). Config!digest_live FALSE = both copies go to test_to only.
 */
var BX_TZ = 'America/Los_Angeles';
var BX_HUB = 'https://citywidelv.github.io/boxabl-hub/';
var BX_LOGO = 'https://emailer.emfluence.com/clients/citywide/uploadedfiles/signature_logo.png';
var BX_EDITOR = 'tjroberts@gocitywide.com';
var BX_FORMS = [
  { key: 'f1', name: 'Factory 1', id: '240497652719063', url: 'https://form.jotform.com/tjroberts/boxabl-Factory1DoorReport' },
  { key: 'f2', name: 'Factory 2', id: '241213994099161', url: 'https://form.jotform.com/tjroberts/boxabl---factory-2-door-report' },
  { key: 'f3', name: 'Factory 3', id: '241213952485154', url: 'https://form.jotform.com/tjroberts/boxabl---factory-3-door-report' }
];
var BX_REPORT_HEADERS = ['id', 'created_at', 'kind', 'role', 'name', 'category', 'factory', 'urgency', 'message', 'status', 'cw_notes', 'updated_at'];
var BX_MISS_HEADERS = ['id', 'night', 'factory', 'hour', 'status', 'cw_notes', 'updated_at'];
var BX_CONFIG_HEADERS = ['key', 'value', 'what it does'];
var BX_CONFIG_SEED = [
  ['client_to', 'ryan@boxabl.com', 'BOXABL addresses on the 6 AM morning summary. Comma separated.'],
  ['client_cc', 'tjroberts@gocitywide.com, alejandro.manon@gocitywide.com', 'City Wide addresses copied on the BOXABL copy.'],
  ['vendor_to', '', 'Guard vendor addresses (Las Vegas Security) on the vendor copy. Comma separated. Never put a BOXABL address here.'],
  ['vendor_cc', 'tjroberts@gocitywide.com, alejandro.manon@gocitywide.com', 'City Wide addresses copied on the vendor copy.'],
  ['report_notify', 'tjroberts@gocitywide.com, alejandro.manon@gocitywide.com', 'Emailed the moment BOXABL sends a message or a guard reports an incident.'],
  ['test_to', 'tjroberts@gocitywide.com', 'While digest_live is FALSE every morning email goes here only.'],
  ['sender_name', 'City Wide Facility Solutions', 'Display name on every email from this hub.'],
  ['reply_to', 'lvservicecall@gocitywide.com', 'Reply-to on every email from this hub.'],
  ['digest_live', 'FALSE', 'TRUE sends the 6 AM summaries to BOXABL and the guard vendor. FALSE sends them to test_to only.'],
  ['last_daily_night', '', 'Set by the morning summary. The night it last covered.']
];

// ------------------------------------------------------------------ router --
function doPost(e) {
  var d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return bxOut_({ ok: false, error: 'bad request' }); }
  try { return bxOut_(bxDispatch(d)); } catch (x) { return bxOut_({ ok: false, error: String(x && x.message || x) }); }
}
function doGet() { return ContentService.createTextOutput('CW Boxabl Hub Backend').setMimeType(ContentService.MimeType.TEXT); }
function bxOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function bxProp_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || ''); }
function bxRole_(d) {
  var p = String(d.passcode || '');
  if (!p) return '';
  if (p === bxProp_('BX_TEAM_PASSCODE')) return 'team';
  if (p === bxProp_('BX_GUARD_PASSCODE')) return 'guard';
  if (p === bxProp_('BX_PASSCODE')) return 'client';
  return '';
}
function bxDispatch(d) {
  var role = bxRole_(d), k = String(d.kind || '');
  if (k === 'bx_auth') return role ? { ok: true, role: role } : { ok: false, error: 'That passcode did not work.' };
  if (!role) return { ok: false, error: 'locked' };
  if (k === 'bx_board') return bxBoard_(d, role);
  if (k === 'bx_submit') return bxSubmit_(d, role);
  if (k === 'bx_feed') return bxFeed_();
  if (role !== 'team') return { ok: false, error: 'City Wide only' };
  if (k === 'bx_queue') return bxQueue_();
  if (k === 'bx_update') return bxUpdate_(d);
  if (k === 'bx_config') return { ok: true, rows: bxConfigRows_() };
  if (k === 'bx_config_set') { bxConfigSet_(String(d.key || ''), String(d.value || '')); return { ok: true, rows: bxConfigRows_() }; }
  if (k === 'bx_digest_dry') return bxDigest_(d.night || '', true);
  if (k === 'bx_digest_now') return bxDigest_(d.night || '', false);
  return { ok: false, error: 'unknown kind' };
}

// ----------------------------------------------------------------- storage --
function bxSS_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('BOXABL_SHEET_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('CW Boxabl Hub');
    props.setProperty('BOXABL_SHEET_ID', ss.getId());
    try { ss.addEditor(BX_EDITOR); } catch (e) {}
    var f = DriveApp.createFolder('CW Boxabl Hub');
    props.setProperty('BOXABL_FOLDER_ID', f.getId());
    try { f.addEditor(BX_EDITOR); } catch (e) {}
    try { DriveApp.getFileById(ss.getId()).moveTo(f); } catch (e) {}
  }
  return ss;
}
function bxTab_(name, headers, seed) {
  var ss = bxSS_(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (seed && seed.length) sh.getRange(2, 1, seed.length, headers.length).setValues(seed);
    var def = ss.getSheetByName('Sheet1'); if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
  }
  return sh;
}
function bxReports_() { return bxTab_('Reports', BX_REPORT_HEADERS); }
function bxMisses_() { return bxTab_('Missed Hours', BX_MISS_HEADERS); }
function bxConfigTab_() { return bxTab_('Config', BX_CONFIG_HEADERS, BX_CONFIG_SEED); }
function bxConfigRows_() { var v = bxConfigTab_().getDataRange().getValues(); v.shift(); return v.map(function (r) { return { key: String(r[0]), value: String(r[1]), help: String(r[2]) }; }); }
function bxConfig_() { var o = {}; bxConfigRows_().forEach(function (r) { o[r.key] = r.value; }); return o; }
function bxConfigSet_(key, value) {
  if (!key || key === 'last_daily_night') return;
  var sh = bxConfigTab_(), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === key) { sh.getRange(i + 1, 2).setValue(value); return; }
}
function bxConfigWrite_(key, value) {
  var sh = bxConfigTab_(), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === key) { sh.getRange(i + 1, 2).setValue(value); return; }
}
function bxRows_(sh, headers) {
  var v = sh.getDataRange().getValues(); v.shift();
  return v.map(function (r) { var o = {}; headers.forEach(function (h, i) { var x = r[i]; o[h] = x instanceof Date ? x.toISOString() : String(x === null || x === undefined ? '' : x); }); return o; });
}
function bxStr_(v, n) { return String(v === undefined || v === null ? '' : v).slice(0, n || 500); }
function bxEsc_(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function bxEmails_(s) { return String(s || '').split(/[,;\s]+/).filter(function (x) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); }); }

// ------------------------------------------------------------- patrol model --
/* A "night" is named by the date the patrol starts. Mon to Fri start 5:30 PM, Sat and Sun start 5:30 AM;
   every patrol ends 5:00 AM the next morning. Hour slots are clock hours: 17 to 4 on weekdays (12),
   5 to 4 on weekends (24). A report from 30 minutes before the start to 30 minutes after the end belongs
   to the night; edge reports fold into the first or last slot. */
function bxYmd_(d) { return Utilities.formatDate(d, BX_TZ, 'yyyy-MM-dd'); }
function bxDow_(ymd) { var m = ymd.split('-'); return new Date(Date.UTC(+m[0], +m[1] - 1, +m[2], 12)).getUTCDay(); }
function bxAddDays_(ymd, n) { var m = ymd.split('-'); var t = new Date(Date.UTC(+m[0], +m[1] - 1, +m[2], 12) + n * 864e5); return Utilities.formatDate(t, 'UTC', 'yyyy-MM-dd'); }
function bxStartHour_(ymd) { var w = bxDow_(ymd); return (w === 0 || w === 6) ? 5 : 17; }
function bxSlots_(ymd) { var s = bxStartHour_(ymd), out = []; for (var h = s; h < 24; h++) out.push({ day: ymd, h: h }); var nx = bxAddDays_(ymd, 1); for (var h2 = 0; h2 < 5; h2++) out.push({ day: nx, h: h2 }); return out; }
function bxHourLabel_(h) { var hh = h % 12 === 0 ? 12 : h % 12; return hh + (h < 12 ? ' AM' : ' PM'); }
function bxLocalMs_(ymd, h, mi) { // Pacific wall clock to epoch ms
  var m = ymd.split('-'); var guess = new Date(Date.UTC(+m[0], +m[1] - 1, +m[2], h, mi || 0));
  var off = Utilities.formatDate(guess, BX_TZ, 'Z'); var sign = off[0] === '-' ? 1 : -1;
  return guess.getTime() + sign * (parseInt(off.slice(1, 3), 10) * 60 + parseInt(off.slice(3), 10)) * 6e4;
}
function bxNightFor_(now) { // the most recent night whose patrol has started
  var today = bxYmd_(now), h = +Utilities.formatDate(now, BX_TZ, 'H');
  if (h < 5 || (h === 5 && +Utilities.formatDate(now, BX_TZ, 'm') < 30)) return bxAddDays_(today, -1);
  if (h < bxStartHour_(today)) return bxAddDays_(today, -1);
  return today;
}

// ---------------------------------------------------------------- Jotform --
function bxJfFetch_(form, sinceYmd) {
  var key = bxProp_('JF_API_KEY'); if (!key) throw new Error('JF_API_KEY missing');
  var filter = encodeURIComponent(JSON.stringify({ 'created_at:gt': sinceYmd + ' 00:00:00' }));
  var url = 'https://api.jotform.com/form/' + form.id + '/submissions?apiKey=' + key + '&limit=400&orderby=created_at&filter=' + filter;
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Jotform ' + r.getResponseCode());
  var body = JSON.parse(r.getContentText()); var subs = body.content || [];
  return subs.filter(function (s) { return String(s.status || '') === 'ACTIVE'; }).map(function (s) { return bxParse_(form, s); }).filter(function (x) { return x; });
}
function bxParse_(form, s) {
  var a = s.answers || {}, o = { id: String(s.id), factory: form.key, sides: [], guard: '', at: '', end: false, summary: '', feedback: '', incident: '' };
  Object.keys(a).forEach(function (q) {
    var x = a[q] || {}, t = String(x.text || ''), ans = x.answer;
    if (/guard name/i.test(t) && ans) o.guard = [ans.first, ans.last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    else if (x.type === 'control_datetime' && ans && ans.datetime) o.at = String(ans.datetime);
    else if (/side\s*$/i.test(t) && x.type === 'control_radio') o.sides.push({ side: t.replace(/^.*-\s*/, '').replace(/\s*side\s*$/i, ''), v: String(ans || '') });
    else if (/end of your shift/i.test(t)) o.end = /^yes/i.test(String(ans || ''));
    else if (/end of shift summary/i.test(t)) o.summary = bxStr_(ans, 1000);
    else if (/general feedback/i.test(t)) o.feedback = bxStr_(ans, 1000);
    else if (/incident report/i.test(t)) o.incident = bxStr_(ans, 1000);
  });
  if (!o.at) return null;
  var m = o.at.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})/); if (!m) return null;
  o.ymd = m[1]; o.h = +m[2]; o.mi = +m[3];
  o.ms = bxLocalMs_(o.ymd, o.h, o.mi);
  o.time = (o.h % 12 || 12) + ':' + m[3] + (o.h < 12 ? ' AM' : ' PM');
  o.clear = o.sides.every(function (x) { return /all clear/i.test(x.v); });
  return o;
}
function bxNightData_(ymd, fresh) {
  var ck = 'bxn_' + ymd, cache = CacheService.getScriptCache();
  if (!fresh) { var hit = cache.get(ck); if (hit) return JSON.parse(hit); }
  var slots = bxSlots_(ymd), first = slots[0], last = slots[slots.length - 1];
  var startMs = bxLocalMs_(first.day, first.h, 0) - (first.h === 17 ? 30 * 6e4 : 0), endMs = bxLocalMs_(last.day, last.h, 0) + (bxStartHour_(last.day) === 5 ? 60 : 90) * 6e4, now = Date.now();
  var out = { night: ymd, label: bxNightLabel_(ymd), hours: slots.map(function (s) { return bxHourLabel_(s.h); }), factories: [], checks: 0, missed: 0, due: 0, incidents: [], notes: [] };
  BX_FORMS.forEach(function (f) {
    var rows = bxJfFetch_(f, bxAddDays_(ymd, -1)).filter(function (r) { return r.ms >= startMs && r.ms < endMs; });
    rows.sort(function (a, b) { return a.ms - b.ms; });
    var cells = slots.map(function (s, i) {
      var a = bxLocalMs_(s.day, s.h, 0), b = a + 36e5;
      if (i === 0) a = startMs; if (i === slots.length - 1) b = endMs;
      var hits = rows.filter(function (r) { return r.ms >= a && r.ms < b; });
      var over = b <= now;
      return { label: bxHourLabel_(s.h), over: over, checks: hits.map(function (r) { return { id: r.id, time: r.time, guard: r.guard, clear: r.clear, end: r.end, sides: r.sides }; }) };
    });
    cells.forEach(function (c) { if (c.over || c.checks.length) out.due++; if (c.over && !c.checks.length) out.missed++; });
    out.checks += rows.length;
    rows.forEach(function (r) {
      if (r.incident || !r.clear) out.incidents.push({ factory: f.name, time: r.time, guard: r.guard, text: r.incident || 'A side was not marked All Clear.' });
      if (r.summary || r.feedback) out.notes.push({ factory: f.name, time: r.time, guard: r.guard, text: r.summary || r.feedback, end: r.end });
    });
    out.factories.push({ key: f.key, name: f.name, url: f.url, sides: rows.length ? rows[rows.length - 1].sides.map(function (x) { return x.side; }) : [], cells: cells, last: rows.length ? rows[rows.length - 1].time : '' });
  });
  out.covered = out.due - out.missed;
  out.built = new Date().toISOString();
  try { cache.put(ck, JSON.stringify(out), ymd === bxNightFor_(new Date()) ? 240 : 3600); } catch (e) {}
  return out;
}
function bxNightLabel_(ymd) {
  var m = ymd.split('-'), d = new Date(Date.UTC(+m[0], +m[1] - 1, +m[2], 12)), n = new Date(d.getTime() + 864e5);
  return Utilities.formatDate(d, 'UTC', 'EEE MMM d') + ' to ' + Utilities.formatDate(n, 'UTC', 'EEE MMM d');
}
function bxBoard_(d, role) {
  var night = /^\d{4}-\d{2}-\d{2}$/.test(String(d.night || '')) ? String(d.night) : bxNightFor_(new Date());
  var data = bxNightData_(night, !!d.fresh && role === 'team');
  data.current = bxNightFor_(new Date());
  data.role = role;
  return { ok: true, board: data };
}

// ---------------------------------------------------------- reports / feed --
function bxSubmit_(d, role) {
  var kind = role === 'guard' ? 'incident' : role === 'client' ? 'message' : String(d.type || 'message');
  var msg = bxStr_(d.message, 2000).trim(); if (!msg) return { ok: false, error: 'Write a message first.' };
  var row = { id: 'bxr_' + Date.now().toString(36), created_at: new Date().toISOString(), kind: kind, role: role, name: bxStr_(d.name, 80), category: bxStr_(d.category, 80), factory: bxStr_(d.factory, 40), urgency: bxStr_(d.urgency, 40), message: msg, status: 'New', cw_notes: '', updated_at: '' };
  bxReports_().appendRow(BX_REPORT_HEADERS.map(function (h) { return row[h]; }));
  try { bxNotify_(row); } catch (e) {}
  return { ok: true, id: row.id };
}
function bxFeed_() { // what guards see from BOXABL: message text only, no names or contact details
  var rows = bxRows_(bxReports_(), BX_REPORT_HEADERS).filter(function (r) { return r.kind === 'message' && r.status !== 'Closed'; });
  rows = rows.slice(-15).reverse();
  return { ok: true, items: rows.map(function (r) { return { when: r.created_at, category: r.category, message: r.message }; }) };
}
function bxQueue_() {
  var reports = bxRows_(bxReports_(), BX_REPORT_HEADERS).slice(-60).reverse();
  var misses = bxRows_(bxMisses_(), BX_MISS_HEADERS).slice(-60).reverse();
  return { ok: true, reports: reports, misses: misses };
}
function bxUpdate_(d) {
  var id = String(d.id || ''), sh = /^bxm_/.test(id) ? bxMisses_() : bxReports_(), headers = /^bxm_/.test(id) ? BX_MISS_HEADERS : BX_REPORT_HEADERS;
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) {
    if (d.status !== undefined) sh.getRange(i + 1, headers.indexOf('status') + 1).setValue(bxStr_(d.status, 40));
    if (d.cw_notes !== undefined) sh.getRange(i + 1, headers.indexOf('cw_notes') + 1).setValue(bxStr_(d.cw_notes, 1000));
    sh.getRange(i + 1, headers.indexOf('updated_at') + 1).setValue(new Date().toISOString());
    return { ok: true };
  }
  return { ok: false, error: 'not found' };
}

// ------------------------------------------------------------------ email --
function bxMail_(to, cc, subject, html) {
  var c = bxConfig_();
  if (!to.length && !cc.length) return;
  MailApp.sendEmail({ to: (to.length ? to : cc).join(','), cc: to.length ? cc.join(',') : '', subject: subject, htmlBody: html, name: c.sender_name || 'City Wide Facility Solutions', replyTo: c.reply_to || 'lvservicecall@gocitywide.com' });
}
function bxShell_(title, inner, linkLabel) {
  return '<div style="font-family:Verdana,Arial,sans-serif;color:#2D2A26;max-width:620px;">' +
    '<img src="' + BX_LOGO + '" alt="City Wide Facility Solutions" style="height:30px;width:auto;display:block;margin:0 0 14px;">' +
    '<div style="border-top:4px solid #D22730;padding-top:14px;"><h2 style="font-size:18px;margin:0 0 12px;">' + bxEsc_(title) + '</h2>' + inner +
    '<p style="margin:18px 0 0;"><a href="' + BX_HUB + '" style="background:#D22730;color:#fff;text-decoration:none;font-weight:bold;padding:11px 18px;border-radius:6px;display:inline-block;">' + bxEsc_(linkLabel) + '</a></p>' +
    '<p style="font-size:12px;color:#636466;margin:18px 0 0;">City Wide Facility Solutions Las Vegas. 702-483-1874.</p></div></div>';
}
function bxNotify_(row) {
  var c = bxConfig_(), to = bxEmails_(c.report_notify);
  var who = row.kind === 'incident' ? 'Guard incident report' : 'Message from BOXABL';
  var inner = '<p style="margin:0 0 8px;"><b>' + bxEsc_(row.category || who) + '</b>' + (row.factory ? ' at ' + bxEsc_(row.factory) : '') + '</p><p style="margin:0 0 8px;white-space:pre-wrap;">' + bxEsc_(row.message) + '</p>' + (row.name ? '<p style="margin:0;color:#636466;">From ' + bxEsc_(row.name) + '</p>' : '');
  bxMail_(to, [], who + (row.urgency && /urgent|emergency/i.test(row.urgency) ? ' (URGENT)' : '') + ': BOXABL', bxShell_(who, inner, 'Open the review queue'));
}
function bxDigestDaily() { var night = bxAddDays_(bxYmd_(new Date()), -1); bxDigest_(night, false); }
function bxDigest_(night, dry) {
  night = /^\d{4}-\d{2}-\d{2}$/.test(String(night || '')) ? String(night) : bxAddDays_(bxYmd_(new Date()), -1);
  var n = bxNightData_(night, true), c = bxConfig_(), live = /^true$/i.test(String(c.digest_live || ''));
  var missList = [];
  n.factories.forEach(function (f) { f.cells.forEach(function (cell) { if (cell.over && !cell.checks.length) missList.push(f.name + ' at ' + cell.label); }); });
  if (!dry) bxLogMisses_(n);
  var cover = n.covered + ' of ' + n.due + ' hours covered';
  var factLine = 'Factories 1, 2 and 3. ' + n.checks + ' door checks logged. ' + (missList.length ? 'Missed: ' + missList.join(', ') + '.' : 'Every hour was checked.') + ' ' + (n.incidents.length ? n.incidents.length + ' incident' + (n.incidents.length > 1 ? 's' : '') + ' reported.' : 'No incidents. Every side read All Clear.');
  var incHtml = n.incidents.map(function (i) { return '<li>' + bxEsc_(i.factory + ', ' + i.time + '. ' + i.text) + '</li>'; }).join('');
  var clientHtml = bxShell_('BOXABL overnight security, ' + n.label, '<p style="margin:0 0 10px;">' + bxEsc_(factLine) + '</p>' + (incHtml ? '<ul style="margin:0 0 10px;padding-left:18px;">' + incHtml + '</ul>' : '') + (missList.length ? '<p style="margin:0;">City Wide is following up on the missed ' + (missList.length > 1 ? 'hours' : 'hour') + '.</p>' : ''), 'Open the BOXABL Hub');
  var vendorHtml = bxShell_('BOXABL door checks, ' + n.label, '<p style="margin:0 0 10px;">' + bxEsc_(n.checks + ' door checks logged. ' + cover + '.') + '</p>' + (missList.length ? '<p style="margin:0 0 10px;"><b>No check at ' + bxEsc_(missList.join(', ')) + '.</b> Every factory needs one check each hour, logged from that factory.</p>' : '<p style="margin:0 0 10px;">Every hour was checked. Thank you.</p>') + (incHtml ? '<ul style="margin:0;padding-left:18px;">' + incHtml + '</ul>' : ''), 'Open the guard desk');
  var cSubj = 'BOXABL overnight security, ' + n.label + ': ' + cover;
  var vSubj = 'BOXABL door checks, ' + n.label + ': ' + (missList.length ? missList.length + ' missed ' + (missList.length > 1 ? 'hours' : 'hour') : 'all hours covered');
  var test = bxEmails_(c.test_to);
  var plan = live ? { client: { to: bxEmails_(c.client_to), cc: bxEmails_(c.client_cc) }, vendor: { to: bxEmails_(c.vendor_to), cc: bxEmails_(c.vendor_cc) } }
                  : { client: { to: test, cc: [] }, vendor: { to: test, cc: [] } };
  if (dry) return { ok: true, live: live, plan: plan, client: { subject: cSubj, html: clientHtml }, vendor: { subject: vSubj, html: vendorHtml } };
  bxMail_(plan.client.to, plan.client.cc, (live ? '' : '[TEST] ') + cSubj, clientHtml);
  bxMail_(plan.vendor.to, plan.vendor.cc, (live ? '' : '[TEST] ') + vSubj, vendorHtml);
  bxConfigWrite_('last_daily_night', night);
  return { ok: true, live: live, sent: plan };
}
function bxLogMisses_(n) {
  var sh = bxMisses_(), have = {}; bxRows_(sh, BX_MISS_HEADERS).forEach(function (r) { have[r.night + '|' + r.factory + '|' + r.hour] = 1; });
  n.factories.forEach(function (f) { f.cells.forEach(function (cell) {
    if (cell.over && !cell.checks.length && !have[n.night + '|' + f.name + '|' + cell.label]) sh.appendRow(['bxm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), n.night, f.name, cell.label, 'New', '', '']);
  }); });
}

// ------------------------------------------------------------------ setup --
/* Run once from the editor after the script properties are set. Creates the Sheet and folder and the 6 AM trigger. */
function bxSetup() {
  bxReports_(); bxMisses_(); bxConfigTab_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'bxDigestDaily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('bxDigestDaily').timeBased().atHour(6).everyDays(1).inTimezone(BX_TZ).create();
  Logger.log('Sheet ' + bxProp_('BOXABL_SHEET_ID') + ' ready, trigger set. Night now: ' + bxNightFor_(new Date()));
}
function bxSelfTest() { var n = bxNightData_(bxAddDays_(bxYmd_(new Date()), -1), true); Logger.log(JSON.stringify({ night: n.label, checks: n.checks, due: n.due, missed: n.missed, incidents: n.incidents.length })); }
