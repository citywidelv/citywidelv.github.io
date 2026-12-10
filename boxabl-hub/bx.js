/* BOXABL Hub shared layer. Build 2026-12-09.
   citywidelv.github.io/boxabl-hub/ is the client hub for BOXABL (North Las Vegas) and the security guards who patrol
   Factories 1, 2 and 3. Same pattern as the Kens Hub: its own Apps Script project (CW Boxabl Hub Backend), three
   passcodes checked server side (BOXABL staff, guards, City Wide team), no passcode in this file.
   The guards keep filing the three Jotform door reports; the backend reads them and builds the patrol board.
   Pages paint from the last copy this device saw, then refresh, so nothing waits on the network to appear. */
(function(){
  "use strict";
  var WEBHOOK = "https://script.google.com/macros/s/AKfycbz2ygO_Tikde676GCWB2v7rpT5NYlK6GuTj2PA4ER3PKX7KppsAXHyBuW9yOdFgKspb/exec";
  var KEY = "cwBoxablPass", ROLEKEY = "cwBoxablRole", STAMP = "cwBoxablSince", TEAM = "cwBoxablTeam";
  var MAXAGE = 90 * 24 * 60 * 60 * 1000;
  var FORMS = {
    f1: { name:"Factory 1", url:"https://form.jotform.com/tjroberts/boxabl-Factory1DoorReport", sides:["North","East","South","West"] },
    f2: { name:"Factory 2", url:"https://form.jotform.com/tjroberts/boxabl---factory-2-door-report", sides:["North","East"] },
    f3: { name:"Factory 3", url:"https://form.jotform.com/tjroberts/boxabl---factory-3-door-report", sides:["North","East","South","West"] }
  };
  var HOME = { client:"board.html", guard:"guard.html", team:"review.html" };

  function ls(fn){ try { return fn(); } catch(e){ return null; } }
  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
  function $(id){ return document.getElementById(id); }

  /* ---------- passcodes ---------- */
  function session(){
    var t = ls(function(){ return sessionStorage.getItem(TEAM); });
    if(t) return { pass:t, role:"team" };
    var p = ls(function(){ return localStorage.getItem(KEY); }) || "", r = ls(function(){ return localStorage.getItem(ROLEKEY); }) || "";
    var since = Number(ls(function(){ return localStorage.getItem(STAMP); }) || 0);
    if(p && since && Date.now() - since > MAXAGE){ signOut(); return null; }
    if(p){ ls(function(){ localStorage.setItem(STAMP, String(Date.now())); }); return { pass:p, role:r }; }
    return null;
  }
  function remember(pass, role){
    if(role === "team"){ ls(function(){ sessionStorage.setItem(TEAM, pass); }); return; }
    ls(function(){ localStorage.setItem(KEY, pass); localStorage.setItem(ROLEKEY, role); localStorage.setItem(STAMP, String(Date.now())); });
  }
  function signOut(){
    ls(function(){ sessionStorage.removeItem(TEAM); localStorage.removeItem(KEY); localStorage.removeItem(ROLEKEY); localStorage.removeItem(STAMP);
      for(var i = localStorage.length - 1; i >= 0; i--){ var k = localStorage.key(i); if(k && k.indexOf("cwBxBoard_") === 0) localStorage.removeItem(k); } });
  }
  function post(body){
    return fetch(WEBHOOK, { method:"POST", headers:{ "Content-Type":"text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function(r){ return r.json(); });
  }
  function call(kind, extra){
    var s = session() || {};
    var body = { kind: kind, passcode: s.pass || "" };
    for(var k in (extra || {})) body[k] = extra[k];
    return post(body);
  }

  /* gate({ allow:["client","team"] }) shows the passcode card until the server accepts a passcode whose role is allowed. */
  function gate(opts){
    var allow = opts.allow || ["client","guard","team"];
    var g = $("gate"), app = $("app"), pc = $("pc"), btn = $("enter"), err = $("err");
    function open(role){ g.classList.add("hidden"); app.classList.remove("hidden"); if(opts.onOpen) opts.onOpen(role); }
    var s = session();
    if(s && allow.indexOf(s.role) >= 0){ open(s.role); return; }
    if(s && opts.redirect !== false && HOME[s.role] && location.pathname.indexOf(HOME[s.role]) < 0 && !opts.landing){ location.replace(HOME[s.role]); return; }
    g.classList.remove("hidden");
    function go(){
      var p = (pc.value || "").trim(); if(!p){ err.textContent = "Type the passcode."; return; }
      btn.disabled = true; btn.textContent = "Checking"; err.textContent = "";
      post({ kind:"bx_auth", passcode:p }).then(function(r){
        btn.disabled = false; btn.textContent = "Enter";
        if(!r || !r.ok){ err.textContent = "That passcode did not work. Check it and try again."; pc.select(); return; }
        remember(p, r.role);
        if(allow.indexOf(r.role) >= 0) open(r.role);
        else location.replace(HOME[r.role]);
      }).catch(function(){ btn.disabled = false; btn.textContent = "Enter"; err.textContent = "No connection. Check the signal and try again."; });
    }
    btn.addEventListener("click", go);
    pc.addEventListener("keydown", function(e){ if(e.key === "Enter") go(); });
  }

  /* ---------- the patrol board ---------- */
  function cacheBoard(night, data){ ls(function(){ localStorage.setItem("cwBxBoard_" + (night || "now"), JSON.stringify(data)); }); }
  function cachedBoard(night){ var v = ls(function(){ return localStorage.getItem("cwBxBoard_" + (night || "now")); }); return v ? ls(function(){ return JSON.parse(v); }) : null; }
  function loadBoard(night, fresh){
    var det = document.getElementById("detail");
    if(det && det.dataset.night !== String(night || "")){ det.hidden = true; det.innerHTML = ""; }
    if(det) det.dataset.night = String(night || "");
    return call("bx_board", { night: night || "", fresh: !!fresh }).then(function(r){
      if(!r || !r.ok) throw new Error(r && r.error || "failed");
      cacheBoard(night, r.board); return r.board;
    });
  }
  function gridHtml(b){
    var cols = b.hours.length;
    var h = '<div class="log" style="grid-template-columns:8.5em repeat(' + cols + ',minmax(' + (cols > 12 ? 46 : 54) + 'px,1fr));min-width:' + (cols > 12 ? 1240 : 760) + 'px" role="table" aria-label="Door checks by hour"><div class="corner" role="columnheader"></div>';
    b.hours.forEach(function(x){ h += '<div class="h" role="columnheader">' + esc(x) + '</div>'; });
    b.factories.forEach(function(f){
      h += '<div class="f" role="rowheader">' + esc(f.name) + '<small>' + esc((FORMS[f.key] || {}).sides ? FORMS[f.key].sides.length + " sides" : "") + '</small></div>';
      f.cells.forEach(function(c){
        if(!c.checks.length){
          h += c.over ? '<div class="cell miss" role="cell" aria-label="' + esc(f.name + " " + c.label + " missed, on duty " + (c.onDuty || "unknown")) + '">Missed' + (c.onDuty ? '<span class="who">' + esc(short(c.onDuty)) + '</span>' : '') + '</div>'
                      : '<div class="cell wait" role="cell" aria-label="' + esc(f.name + " " + c.label + " not due yet") + '"></div>';
          return;
        }
        var flag = c.checks.some(function(k){ return !k.clear; }), end = c.checks.some(function(k){ return k.end; });
        h += '<div class="cell multi' + (flag ? " flag" : "") + (end ? " end" : "") + '" role="cell">' +
             c.checks.map(function(k){ return '<button type="button" class="chk" data-id="' + esc(k.id) + '" aria-label="' + esc(f.name + " report " + k.time + " by " + k.guard + ", open full report") + '">' + esc(k.time.replace(/ (AM|PM)$/, "")) + '<span class="who">' + esc(short(k.guard)) + '</span></button>'; }).join("") + '</div>';
      });
    });
    return h + '</div>';
  }
  function short(n){ n = String(n || "").trim().split(/\s+/); return n.length > 1 ? n[0] + " " + n[n.length - 1].charAt(0) + "." : n[0] || ""; }
  /* Full report panel: fills el with one door report; photos load only when asked. */
  function openReport(id, el){
    el.hidden = false; el.innerHTML = '<div class="skel" style="height:120px"></div>';
    el.scrollIntoView({ behavior:"smooth", block:"nearest" });
    call("bx_report", { id:id }).then(function(r){
      if(!r || !r.ok) throw new Error(r && r.error);
      var x = r.report, sides = x.sides.map(function(sd){ return '<tr><td>' + esc(sd.side) + ' side</td><td class="' + (/all clear/i.test(sd.v) ? "okt" : "badt") + '">' + esc(sd.v || "Not answered") + '</td></tr>'; }).join("");
      var map = x.coords && /-?\d/.test(x.coords) ? (function(){ var lat = (x.coords.match(/Latitude:\s*(-?[\d.]+)/) || [])[1], lon = (x.coords.match(/Longitude:\s*(-?[\d.]+)/) || [])[1]; return lat && lon ? '<a href="https://www.google.com/maps?q=' + esc(lat) + ',' + esc(lon) + '" target="_blank" rel="noopener">Open location on map</a>' : esc(x.coords); })() : "Not recorded";
      el.innerHTML = '<div class="rephead"><h2>' + esc(x.factory) + ' door report</h2><button type="button" class="btn ghost sm" data-close>Close</button></div>' +
        '<div class="repgrid"><div><span class="sub">Guard on duty</span><b>' + esc(x.guard || "Not entered") + '</b></div><div><span class="sub">Time logged</span><b>' + esc(x.when) + '</b></div><div><span class="sub">Report type</span><b>' + esc(x.reportType || "Door Report") + '</b></div><div><span class="sub">Where it was filed</span><b>' + map + '</b></div></div>' +
        '<table class="reptab"><tbody>' + sides + '<tr><td>End of shift</td><td>' + (x.end ? "Yes" : "No") + '</td></tr></tbody></table>' +
        (x.incident ? '<div class="note warn"><b>Incident.</b> ' + esc(x.incident) + '</div>' : '') +
        (x.summary ? '<p><b>End of shift summary.</b> ' + esc(x.summary) + '</p>' : '') +
        (x.feedback ? '<p><b>Guard notes.</b> ' + esc(x.feedback) + '</p>' : '') +
        (x.photos ? '<div class="repphotos" data-id="' + esc(x.id) + '" data-n="' + x.photos + '"><button type="button" class="btn ghost sm" data-photos>Show ' + x.photos + ' photo' + (x.photos > 1 ? "s" : "") + '</button></div>' : '<p class="sub">No photos on this report.</p>');
    }).catch(function(err){ el.innerHTML = '<div class="err">' + esc((err && err.message) || "Could not open the report. Try again.") + '</div>'; });
  }
  function wireReports(root, panel){
    root.addEventListener("click", function(e){ var b = e.target.closest("[data-id].chk, [data-id].it"); if(b && b.getAttribute("data-id")) openReport(b.getAttribute("data-id"), panel); });
    root.addEventListener("keydown", function(e){ if(e.key !== "Enter" && e.key !== " ") return; var b = e.target.closest("[data-id].it"); if(b && b.getAttribute("data-id")){ e.preventDefault(); openReport(b.getAttribute("data-id"), panel); } });
    panel.addEventListener("click", function(e){
      if(e.target.closest("[data-close]")){ panel.hidden = true; panel.innerHTML = ""; return; }
      var pb = e.target.closest("[data-photos]"); if(!pb) return;
      var box = pb.parentElement, id = box.getAttribute("data-id"), n = +box.getAttribute("data-n");
      box.innerHTML = ""; for(var k = 0; k < n; k++) (function(k){
        var fig = document.createElement("div"); fig.className = "skel"; fig.style.height = "160px"; box.appendChild(fig);
        call("bx_photo", { id:id, k:k }).then(function(r){ if(!r || !r.ok) throw 0; var img = new Image(); img.src = r.src; img.alt = "Report photo " + (k + 1); img.loading = "lazy"; fig.replaceWith(img); })
          .catch(function(){ fig.className = "sub"; fig.style.height = ""; fig.textContent = "Photo " + (k + 1) + " is not available."; });
      })(k);
    });
  }
  function figsHtml(b){
    var pct = b.due ? Math.round(100 * b.covered / b.due) : 100;
    return '<div class="fig"><b>' + (b.due ? pct + "%" : "Not started") + '</b><span>Hours covered' + (b.due ? ", " + b.covered + " of " + b.due : "") + '</span></div>' +
      '<div class="fig' + (b.missed ? " bad" : "") + '"><b>' + b.missed + '</b><span>Missed ' + (b.missed === 1 ? "hour" : "hours") + '</span></div>' +
      '<div class="fig' + (b.incidents.length ? " bad" : "") + '"><b>' + b.incidents.length + '</b><span>Incidents reported</span></div>' +
      '<div class="fig"><b>' + b.checks + '</b><span>Door checks logged</span></div>';
  }
  function headline(b){
    if(!b.due) return "Patrol starts soon";
    var live = b.night === b.current && b.factories.some(function(f){ return f.cells.some(function(c){ return !c.over; }); });
    var lead = live ? "Tonight so far: " : "";
    return lead + b.checks + " door checks, " + (b.missed ? b.missed + " " + (b.missed === 1 ? "hour" : "hours") + " missed" : "no missed hours");
  }
  function listHtml(items, empty, fmt){
    if(!items || !items.length) return '<div class="empty">' + esc(empty) + '</div>';
    return items.map(fmt).join("");
  }
  function ymdShift(ymd, n){ var p = ymd.split("-"); var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n, 12)); return d.toISOString().slice(0, 10); }
  function ago(iso){ var t = Date.parse(iso); if(!t) return ""; var m = Math.round((Date.now() - t) / 6e4); if(m < 1) return "just now"; if(m < 60) return m + " min ago"; var h = Math.round(m / 60); if(h < 24) return h + " hr ago"; return new Date(t).toLocaleDateString(undefined, { month:"short", day:"numeric" }); }

  window.BX = { gate:gate, call:call, post:post, session:session, signOut:signOut, esc:esc, $:$, FORMS:FORMS,
    loadBoard:loadBoard, openReport:openReport, wireReports:wireReports, short:short, cachedBoard:cachedBoard, gridHtml:gridHtml, figsHtml:figsHtml, headline:headline, listHtml:listHtml, ymdShift:ymdShift, ago:ago };
})();
