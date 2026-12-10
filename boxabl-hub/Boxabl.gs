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
 * Door reports are logged to the sheet's Door Reports tab (bxSyncTick every 15 min, bxBackfill once); photos copied to Drive.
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
var BX_MISS_HEADERS = ['id', 'night', 'factory', 'hour', 'status', 'cw_notes', 'updated_at', 'vendor_note', 'vendor_name', 'noted_at'];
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
  if (k === 'bx_report') return bxReport_(String(d.id || ''));
  if (k === 'bx_photo') return bxPhoto_(String(d.id || ''), +d.k || 0);
  if (k === 'bx_misses' && role !== 'client') return bxMissList_();
  if (k === 'bx_explain' && role !== 'client') return bxExplain_(d, role);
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
function bxMisses_() {
  var sh = bxTab_('Missed Hours', BX_MISS_HEADERS);
  if (sh.getLastColumn() < BX_MISS_HEADERS.length) sh.getRange(1, 1, 1, BX_MISS_HEADERS.length).setValues([BX_MISS_HEADERS]).setFontWeight('bold'); // append-only header growth
  return sh;
}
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
function bxParse_(form, s) {
  var a = s.answers || {}, o = { id: String(s.id), factory: form.key, sides: [], guard: '', at: '', end: false, summary: '', feedback: '', incident: '', photos: [], jfCreated: String(s.created_at || ''), coords: '', reportType: '' };
  Object.keys(a).forEach(function (q) {
    var x = a[q] || {}, t = String(x.text || ''), ans = x.answer;
    [].concat(ans || []).forEach(function (v) { if (typeof v === 'string' && /jotform\.com\/uploads\//.test(v)) o.photos.push(v); });
    if (/guard name/i.test(t) && ans) o.guard = [ans.first, ans.last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    else if (x.type === 'control_datetime' && ans && ans.datetime) o.at = String(ans.datetime);
    else if (/side\s*$/i.test(t) && x.type === 'control_radio') o.sides.push({ side: t.replace(/^.*-\s*/, '').replace(/\s*side\s*$/i, ''), v: String(ans || '') });
    else if (/end of your shift/i.test(t)) o.end = /^yes/i.test(String(ans || ''));
    else if (/end of shift summary/i.test(t)) o.summary = bxStr_(ans, 1000);
    else if (/general feedback/i.test(t)) o.feedback = bxStr_(ans, 1000);
    else if (/incident report/i.test(t)) o.incident = bxStr_(ans, 1000);
    else if (/coordinates/i.test(t)) o.coords = bxStr_(ans, 200).replace(/\s*\n\s*/g, ', ');
    else if (/report type/i.test(t)) o.reportType = bxStr_(ans, 60);
  });
  if (!o.at) return null;
  var m = o.at.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})/); if (!m) return null;
  o.ymd = m[1]; o.h = +m[2]; o.mi = +m[3];
  o.ms = bxLocalMs_(o.ymd, o.h, o.mi);
  o.time = (o.h % 12 || 12) + ':' + m[3] + (o.h < 12 ? ' AM' : ' PM');
  o.clear = o.sides.every(function (x) { return /all clear/i.test(x.v); });
  return o;
}
// --------------------------------------------------------- door report log --
/* Every door report is copied into the "Door Reports" tab of the CW Boxabl Hub sheet (every 15 minutes, and
   right before the current night's board is built). The board reads this log, not Jotform, so history is kept
   even after Jotform's auto-delete removes old submissions. Photos are copied into the hub's Drive folder. */
var BX_LOG_HEADERS = ['id', 'factory', 'at', 'guard', 'sides', 'clear', 'end', 'summary', 'feedback', 'incident', 'photos', 'drive_photos', 'jf_created', 'logged_at', 'coords', 'report_type'];
function bxLog_() {
  var sh = bxTab_('Door Reports', BX_LOG_HEADERS);
  if (sh.getLastColumn() < BX_LOG_HEADERS.length) sh.getRange(1, 1, 1, BX_LOG_HEADERS.length).setValues([BX_LOG_HEADERS]).setFontWeight('bold'); // append-only header growth
  return sh;
}
function bxJfPage_(form, offset, sinceStr) {
  var key = bxProp_('JF_API_KEY'); if (!key) throw new Error('JF_API_KEY missing');
  var url = 'https://api.jotform.com/form/' + form.id + '/submissions?apiKey=' + key + '&limit=1000&offset=' + offset + '&orderby=created_at';
  if (sinceStr) url += '&filter=' + encodeURIComponent(JSON.stringify({ 'created_at:gt': sinceStr }));
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Jotform ' + r.getResponseCode());
  return JSON.parse(r.getContentText()).content || [];
}
function bxSync_(full) {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return 0;
  try {
    var sh = bxLog_(), have = {}, last = '';
    var n = sh.getLastRow();
    if (n > 1) sh.getRange(2, 1, n - 1, 1).getValues().forEach(function (r) { have[String(r[0])] = 1; });
    if (n > 1 && !full) { var jc = sh.getRange(2, 13, n - 1, 1).getValues(); jc.forEach(function (r) { var v = String(r[0]); if (v > last) last = v; }); }
    var since = (!full && last) ? Utilities.formatDate(new Date(new Date(last.replace(' ', 'T') + 'Z').getTime() - 2 * 864e5), 'UTC', 'yyyy-MM-dd HH:mm:ss') : '';
    var add = [];
    BX_FORMS.forEach(function (f) {
      for (var off = 0; off < 20000; off += 1000) {
        var page = bxJfPage_(f, off, since);
        page.forEach(function (s) {
          if (have[String(s.id)] || String(s.status || '') !== 'ACTIVE') return;
          var o = bxParse_(f, s); if (!o) return;
          have[o.id] = 1;
          add.push([o.id, f.key, o.at, o.guard, JSON.stringify(o.sides), o.clear, o.end, o.summary, o.feedback, o.incident, o.photos.join(' '), '', o.jfCreated, new Date().toISOString(), o.coords, o.reportType]);
        });
        if (page.length < 1000) break;
      }
    });
    if (add.length) {
      sh.getRange('C:C').setNumberFormat('@'); sh.getRange('M:M').setNumberFormat('@');
      add.sort(function (a, b) { return a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0; });
      sh.getRange(sh.getLastRow() + 1, 1, add.length, BX_LOG_HEADERS.length).setValues(add);
    }
    var first = sh.getLastRow() > 1 ? String(sh.getRange(2, 3).getValue()) : '';
    var all = sh.getLastRow() > 1 ? sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues() : [];
    all.forEach(function (r) { var v = String(r[0]); if (v && (!first || v < first)) first = v; });
    if (first) PropertiesService.getScriptProperties().setProperty('BX_FIRST_AT', first);
    CacheService.getScriptCache().put('bx_synced', '1', 120);
    return add.length;
  } finally { lock.releaseLock(); }
}
function bxLogRows_(fromMs, toMs) {
  var sh = bxLog_(), n = sh.getLastRow(); if (n < 2) return [];
  var v = sh.getRange(2, 1, n - 1, BX_LOG_HEADERS.length).getValues(), out = [];
  v.forEach(function (r) {
    var at = r[2] instanceof Date ? Utilities.formatDate(r[2], BX_TZ, 'yyyy-MM-dd HH:mm:ss') : String(r[2]);
    var m = at.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})/); if (!m) return;
    var ms = bxLocalMs_(m[1], +m[2], +m[3]); if (ms < fromMs || ms >= toMs) return;
    var sides = []; try { sides = JSON.parse(r[4] || '[]'); } catch (e) {}
    out.push({ id: String(r[0]), factory: String(r[1]), ms: ms, h: +m[2], time: (+m[2] % 12 || 12) + ':' + m[3] + (+m[2] < 12 ? ' AM' : ' PM'), guard: String(r[3]), sides: sides, clear: r[5] === true || r[5] === 'TRUE', end: r[6] === true || r[6] === 'TRUE', summary: String(r[7] || ''), feedback: String(r[8] || ''), incident: String(r[9] || ''), photos: String(r[11] || r[10] || ''), coords: String(r[14] || ''), reportType: String(r[15] || '') });
  });
  return out;
}
function bxArchivePhotos_(max) {
  var key = bxProp_('JF_API_KEY'), folderId = bxProp_('BOXABL_FOLDER_ID'); if (!key || !folderId) return 0;
  var root = DriveApp.getFolderById(folderId), sh = bxLog_(), n = sh.getLastRow(); if (n < 2) return 0;
  var v = sh.getRange(2, 1, n - 1, 12).getValues(), done = 0, t0 = Date.now();
  var sub = root.getFoldersByName('Door Report Photos'); var photosRoot = sub.hasNext() ? sub.next() : root.createFolder('Door Report Photos');
  for (var i = v.length - 1; i >= 0 && done < max && Date.now() - t0 < 240000; i--) {
    if (!v[i][10] || v[i][11]) continue;
    var month = String(v[i][2]).slice(0, 7) || 'undated', mf = photosRoot.getFoldersByName(month); var folder = mf.hasNext() ? mf.next() : photosRoot.createFolder(month);
    var links = [];
    String(v[i][10]).split(' ').filter(Boolean).forEach(function (u, k) {
      try {
        var r = UrlFetchApp.fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'apiKey=' + key, { muteHttpExceptions: true, followRedirects: true });
        var ct = String(r.getHeaders()['Content-Type'] || '');
        if (r.getResponseCode() === 200 && /^image\//.test(ct)) {
          var file = folder.createFile(r.getBlob().setName(BX_FORMS.filter(function (f) { return f.key === v[i][1]; }).map(function (f) { return f.name; })[0] + ' ' + String(v[i][2]).replace(/:/g, '') + ' ' + (k + 1) + '.' + (ct.split('/')[1] || 'png')));
          links.push(file.getUrl());
        }
      } catch (e) {}
    });
    sh.getRange(i + 2, 12).setValue(links.length ? links.join(' ') : 'none');
    done++;
  }
  return done;
}
/* Guard on duty for an hour with no report: the guard on the last report before the hour ended (any factory),
   or, at the very start of a shift, the guard on the first report after it. */
function bxOnDuty_(rows, a, b) {
  var before = null, after = null;
  rows.forEach(function (r) { if (!r.guard) return; if (r.ms < b && (!before || r.ms > before.ms)) before = r; if (r.ms >= b && (!after || r.ms < after.ms)) after = r; });
  return (before || after || {}).guard || '';
}
function bxFindLog_(id) {
  var sh = bxLog_(), n = sh.getLastRow(); if (n < 2 || !id) return null;
  var ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id) return sh.getRange(i + 2, 1, 1, BX_LOG_HEADERS.length).getValues()[0];
  return null;
}
function bxReport_(id) {
  var r = bxFindLog_(id); if (!r) return { ok: false, error: 'Report not found.' };
  var at = r[2] instanceof Date ? Utilities.formatDate(r[2], BX_TZ, 'yyyy-MM-dd HH:mm:ss') : String(r[2]);
  var m = at.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/), when = at;
  if (m) when = Utilities.formatDate(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)), 'UTC', 'EEE MMM d, yyyy') + ', ' + ((+m[4]) % 12 || 12) + ':' + m[5] + (+m[4] < 12 ? ' AM' : ' PM');
  var sides = []; try { sides = JSON.parse(r[4] || '[]'); } catch (e) {}
  var raw = String(r[10] || '').split(' ').filter(Boolean), drive = String(r[11] || '').split(' ').filter(function (x) { return /^https?:/.test(x); });
  var f = BX_FORMS.filter(function (x) { return x.key === String(r[1]); })[0] || {};
  return { ok: true, report: { id: id, factory: f.name || String(r[1]), when: when, guard: String(r[3]), sides: sides, clear: r[5] === true || r[5] === 'TRUE', end: r[6] === true || r[6] === 'TRUE', summary: String(r[7] || ''), feedback: String(r[8] || ''), incident: String(r[9] || ''), photos: Math.max(raw.length, drive.length), coords: String(r[14] || ''), reportType: String(r[15] || '') } };
}
function bxPhoto_(id, k) {
  var r = bxFindLog_(id); if (!r) return { ok: false, error: 'Report not found.' };
  var drive = String(r[11] || '').split(' ').filter(function (x) { return /^https?:/.test(x); }), raw = String(r[10] || '').split(' ').filter(Boolean), blob = null;
  try { if (drive[k]) { var fid = (drive[k].match(/[-\w]{25,}/) || [])[0]; if (fid) blob = DriveApp.getFileById(fid).getBlob(); } } catch (e) { blob = null; }
  if (!blob && raw[k]) {
    var key = bxProp_('JF_API_KEY'), res = UrlFetchApp.fetch(raw[k] + (raw[k].indexOf('?') < 0 ? '?' : '&') + 'apiKey=' + key, { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() === 200 && /^image\//.test(String(res.getHeaders()['Content-Type'] || ''))) blob = res.getBlob();
  }
  if (!blob) return { ok: false, error: 'Photo not available.' };
  return { ok: true, src: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
/* One time: fill coordinates and report type on rows logged before those columns existed. */
function bxFillCoords_() {
  var sh = bxLog_(), n = sh.getLastRow(); if (n < 2) return 0;
  var v = sh.getRange(2, 1, n - 1, 16).getValues(), need = {}, cnt = 0;
  v.forEach(function (r, i) { if (!r[14]) need[String(r[0])] = i; });
  if (!Object.keys(need).length) return 0;
  BX_FORMS.forEach(function (f) {
    for (var off = 0; off < 20000; off += 1000) {
      var page = bxJfPage_(f, off, '');
      page.forEach(function (s) { var i = need[String(s.id)]; if (i === undefined) return; var o = bxParse_(f, s); if (!o) return; v[i][14] = o.coords || 'none'; v[i][15] = o.reportType; cnt++; });
      if (page.length < 1000) break;
    }
  });
  sh.getRange(2, 15, v.length, 2).setValues(v.map(function (r) { return [r[14], r[15]]; }));
  return cnt;
}
function bxSyncTick() { bxSync_(false); try { if (!bxProp_('BX_COORDS_DONE')) { bxFillCoords_(); PropertiesService.getScriptProperties().setProperty('BX_COORDS_DONE', '1'); } } catch (e) {} try { bxArchivePhotos_(40); } catch (e) {} }
/* Run once from the editor: copies every door report Jotform still has into the log. */
function bxBackfill() { Logger.log('added ' + bxSync_(true) + ', first ' + bxProp_('BX_FIRST_AT')); }
function bxFirstNight_() {
  var a = bxProp_('BX_FIRST_AT'); if (!a) return '';
  var m = a.match(/^(\d{4}-\d{2}-\d{2}) (\d{2})/); if (!m) return '';
  return +m[2] < 5 ? bxAddDays_(m[1], -1) : m[1];
}
function bxNightData_(ymd, fresh, preRows) {
  var ck = 'bxn2_' + ymd, cache = CacheService.getScriptCache();
  if (!fresh) { var hit = cache.get(ck); if (hit) return JSON.parse(hit); }
  var slots = bxSlots_(ymd), first = slots[0], last = slots[slots.length - 1];
  var startMs = bxLocalMs_(first.day, first.h, 0) - (first.h === 17 ? 30 * 6e4 : 0), endMs = bxLocalMs_(last.day, last.h, 0) + (bxStartHour_(last.day) === 5 ? 60 : 90) * 6e4, now = Date.now();
  var out = { night: ymd, label: bxNightLabel_(ymd), hours: slots.map(function (s) { return bxHourLabel_(s.h); }), factories: [], checks: 0, missed: 0, due: 0, incidents: [], notes: [] };
  if (!preRows && endMs > now - 864e5 && !CacheService.getScriptCache().get('bx_synced')) { try { bxSync_(false); } catch (e) {} }
  var logRows = preRows ? preRows.filter(function (r) { return r.ms >= startMs && r.ms < endMs; }) : bxLogRows_(startMs, endMs);
  BX_FORMS.forEach(function (f) {
    var rows = logRows.filter(function (r) { return r.factory === f.key; });
    rows.sort(function (a, b) { return a.ms - b.ms; });
    var cells = slots.map(function (s, i) {
      var a = bxLocalMs_(s.day, s.h, 0), b = a + 36e5;
      if (i === 0) a = startMs; if (i === slots.length - 1) b = endMs;
      var hits = rows.filter(function (r) { return r.ms >= a && r.ms < b; });
      var over = b <= now;
      return { label: bxHourLabel_(s.h), over: over, checks: hits.map(function (r) { return { id: r.id, time: r.time, guard: r.guard, clear: r.clear, end: r.end, sides: r.sides }; }), onDuty: hits.length ? '' : bxOnDuty_(logRows, a, b) };
    });
    cells.forEach(function (c) { if (c.over || c.checks.length) out.due++; if (c.over && !c.checks.length) out.missed++; });
    out.checks += rows.length;
    rows.forEach(function (r) {
      if (r.incident || !r.clear) out.incidents.push({ id: r.id, factory: f.name, time: r.time, guard: r.guard, text: r.incident || 'A side was not marked All Clear.' });
      if (r.summary || r.feedback) out.notes.push({ id: r.id, factory: f.name, time: r.time, guard: r.guard, text: r.summary || r.feedback, end: r.end });
    });
    out.factories.push({ key: f.key, name: f.name, url: f.url, sides: rows.length ? rows[rows.length - 1].sides.map(function (x) { return x.side; }) : [], cells: cells, last: rows.length ? rows[rows.length - 1].time : '' });
  });
  out.covered = out.due - out.missed;
  var gs = []; logRows.slice().sort(function (a, b) { return a.ms - b.ms; }).forEach(function (r) { if (r.guard && gs.indexOf(r.guard) < 0) gs.push(r.guard); });
  out.guards = gs;
  out.built = new Date().toISOString();
  if (!preRows) { try { cache.put(ck, JSON.stringify(out), ymd === bxNightFor_(new Date()) ? 240 : 3600); } catch (e) {} }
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
  data.first = bxFirstNight_();
  data.role = role;
  return { ok: true, board: data };
}

// ---------------------------------------------------- missed reports to explain --
/* Every hour in the log window with no door check, newest night first, with the guard vendor's explanation if
   one was sent from the guard desk. Computed from the Door Reports log, so it covers history, not just the
   nights the 6 AM summary has run. */
function bxMissList_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('bx_misslist2');
  var list;
  if (hit) list = JSON.parse(hit);
  else {
    var cur = bxNightFor_(new Date()), first = bxFirstNight_() || bxAddDays_(cur, -30), start = first > bxAddDays_(cur, -45) ? first : bxAddDays_(cur, -45);
    var rows = bxLogRows_(bxLocalMs_(start, 0, 0), Date.now() + 864e5);
    list = [];
    for (var n = cur; n >= start; n = bxAddDays_(n, -1)) {
      var d = bxNightData_(n, true, rows);
      d.factories.forEach(function (f) { f.cells.forEach(function (c) { if (c.over && !c.checks.length) list.push({ night: n, label: d.label, factory: f.name, hour: c.label, onDuty: c.onDuty || '' }); }); });
    }
    try { cache.put('bx_misslist2', JSON.stringify(list), 600); } catch (e) {}
  }
  var notes = {};
  bxRows_(bxMisses_(), BX_MISS_HEADERS).forEach(function (r) { if (r.vendor_note) notes[r.night + '|' + r.factory + '|' + r.hour] = { note: r.vendor_note, name: r.vendor_name, at: r.noted_at }; });
  list.forEach(function (m) { var x = notes[m.night + '|' + m.factory + '|' + m.hour]; if (x) { m.note = x.note; m.by = x.name; m.at = x.at; } });
  return { ok: true, misses: list };
}
function bxExplain_(d, role) {
  var night = String(d.night || ''), note = bxStr_(d.note, 1500).trim(), hours = [].concat(d.items || []);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(night) || !note || !hours.length) return { ok: false, error: 'Write what happened first.' };
  var sh = bxMisses_(); sh.getRange('B:B').setNumberFormat('@'); sh.getRange('D:D').setNumberFormat('@');
  var v = sh.getDataRange().getValues(), now = new Date().toISOString(), name = bxStr_(d.name, 80);
  hours.forEach(function (h) {
    var factory = bxStr_(h.factory, 40), hour = bxStr_(h.hour, 10), row = -1;
    for (var i = 1; i < v.length; i++) if (String(v[i][1]) === night && String(v[i][2]) === factory && String(v[i][3]) === hour) { row = i + 1; break; }
    if (row < 0) { sh.appendRow(['bxm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), night, factory, hour, 'Explained', '', now, note, name, now]); v = sh.getDataRange().getValues(); }
    else sh.getRange(row, 5, 1, 6).setValues([['Explained', String(v[row - 1][5] || ''), now, note, name, now]]);
  });
  try { bxNotify_({ kind: 'incident', category: 'Missed report explanation', factory: hours.map(function (h) { return h.factory + ' ' + h.hour; }).join(', '), urgency: '', name: name, message: 'Night of ' + night + '. ' + note }); } catch (e) {}
  return { ok: true };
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
  var since = Date.now() - 7 * 864e5; // view-only hub: no one closes messages, so guards see the last 7 days
  var rows = bxRows_(bxReports_(), BX_REPORT_HEADERS).filter(function (r) { return r.kind === 'message' && Date.parse(r.created_at) >= since; });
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
  bxMail_(to, [], who + (row.urgency && /urgent|emergency/i.test(row.urgency) ? ' (URGENT)' : '') + ': BOXABL', bxShell_(who, inner, 'Open the BOXABL Hub'));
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
  var clientHtml = bxShell_('BOXABL overnight security, ' + n.label, '<p style="margin:0 0 10px;">' + bxEsc_(factLine) + '</p>' + (incHtml ? '<ul style="margin:0 0 10px;padding-left:18px;">' + incHtml + '</ul>' : ''), 'Open the BOXABL Hub');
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
  var sh = bxMisses_(); sh.getRange('B:B').setNumberFormat('@'); var have = {}; bxRows_(sh, BX_MISS_HEADERS).forEach(function (r) { have[r.night + '|' + r.factory + '|' + r.hour] = 1; });
  n.factories.forEach(function (f) { f.cells.forEach(function (cell) {
    if (cell.over && !cell.checks.length && !have[n.night + '|' + f.name + '|' + cell.label]) sh.appendRow(['bxm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), n.night, f.name, cell.label, 'New', '', '']);
  }); });
}

// ------------------------------------------------------------------ setup --
/* Run once from the editor after the script properties are set. Creates the Sheet and folder and the 6 AM trigger. */
function bxSetup() {
  bxReports_(); bxMisses_(); bxConfigTab_();
  bxLog_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (/^(bxDigestDaily|bxSyncTick)$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('bxDigestDaily').timeBased().atHour(6).everyDays(1).inTimezone(BX_TZ).create();
  ScriptApp.newTrigger('bxSyncTick').timeBased().everyMinutes(15).create();
  Logger.log('backfill added ' + bxSync_(true));
  Logger.log('Sheet ' + bxProp_('BOXABL_SHEET_ID') + ' ready, trigger set. Night now: ' + bxNightFor_(new Date()));
}
function bxSelfTest() { var n = bxNightData_(bxAddDays_(bxYmd_(new Date()), -1), true); Logger.log(JSON.stringify({ night: n.label, checks: n.checks, due: n.due, missed: n.missed, incidents: n.incidents.length })); }
