/* City Wide client hubs, shared front end. Build 2026-12-30.
   One page per client at citywidelv.github.io/{client}-hub/. That page loads its own hub.js (words, forms, colours) and this file.
   Views are hash links: #/ home, #/client, #/vendor, #/cw (City Wide), #/new/FORM, #/r/ENTRY.
   Passcodes are checked by the server (ClientHubs.gs, ch_ kinds). There is no passcode in this file.
   Forms save to the phone as they are filled in. Photos send one at a time after the report itself is safe. */
(function(){
  "use strict";
  var WEBHOOK = window.CH_WEBHOOK || "https://script.google.com/macros/s/AKfycbz2ygO_Tikde676GCWB2v7rpT5NYlK6GuTj2PA4ER3PKX7KppsAXHyBuW9yOdFgKspb/exec";
  var H = window.HUB, PHONE = "702-483-1874", TEL = "tel:7024831874";
  var LOGO = "https://emailer.emfluence.com/clients/citywide/uploadedfiles/signature_logo.png";
  var MAXAGE = 90 * 864e5, K = "cwCH_" + H.id + "_";
  var root, HOME = null, busy = false, dirtyLeave = null;

  /* ---------- small helpers ---------- */
  function ls(fn){ try { return fn(); } catch(e){ return null; } }
  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
  function $(s, r){ return (r || document).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function uid(p, n){ var a = new Uint8Array(n || 14), o = ""; crypto.getRandomValues(a); for(var i = 0; i < a.length; i++) o += "abcdefghijklmnopqrstuvwxyz0123456789"[a[i] % 36]; return p + o; }
  function today(){ var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function dt(ymd){ var p = String(ymd).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function nice(ymd){ return /^\d{4}-\d\d-\d\d$/.test(ymd || "") ? dt(ymd).toLocaleDateString("en-US", { weekday:"short", month:"short", day:"numeric" }) : ""; }
  function clock(iso){ var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month:"short", day:"numeric" }) + ", " + d.toLocaleTimeString("en-US", { hour:"numeric", minute:"2-digit" }); }
  function ago(iso){ var m = Math.round((Date.now() - Date.parse(iso)) / 6e4); if(isNaN(m)) return ""; if(m < 2) return "just now"; if(m < 60) return m + " min ago"; var h = Math.round(m / 60); if(h < 24) return h + " hr ago"; return clock(iso).split(",")[0]; }
  var P = { /* one drawn icon set, 1.8 stroke */
    check:'<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2"/><path d="m8.5 14 2.5 2.5 4.5-5"/>', warn:'<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17v.3"/>', box:'<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
    walk:'<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><path d="m9 9.500 2.200 2.200L15.200 7.700"/>', msg:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>', cal:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    tool:'<path d="M14.500 6.500a4 4 0 0 0-5.300 5L4 16.700 7.300 20l5.200-5.200a4 4 0 0 0 5-5.300l-2.600 2.600-2.600-.7-.7-2.600z"/>', shield:'<path d="M12 3 5 6v5c0 4.600 3 8.200 7 10 4-1.800 7-5.400 7-10V6z"/><path d="m9 12 2 2 4-4.500"/>', door:'<path d="M6 21V4h9v17M4 21h16M15 6l3 1v14"/><path d="M12 12.500v.5"/>',
    drop:'<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>', people:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 5.500a3 3 0 0 1 0 5M18 14.500c2 .8 3 2.800 3 5.500"/>', cam:'<path d="M4 8h3l1.500-2.500h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.200"/>',
    home:'<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', chev:'<path d="m9 5 7 7-7 7"/>', back:'<path d="m15 5-7 7 7 7"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>', tick:'<path d="m5 12.500 4.500 4.500L19 7.500"/>', plus:'<path d="M12 5v14M5 12h14"/>', gear:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>' };
  function ic(n, c){ return '<svg class="i ' + (c || "") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[n] || P.check) + '</svg>'; }

  /* ---------- sign in ---------- */
  function sess(){
    var t = ls(function(){ return sessionStorage.getItem("cwCH_team"); }); if(t) return { p:t, r:"team" };
    var s = ls(function(){ return JSON.parse(localStorage.getItem(K + "in") || "null"); }); if(!s) return null;
    if(Date.now() - s.t > MAXAGE){ signOut(); return null; }
    s.t = Date.now(); ls(function(){ localStorage.setItem(K + "in", JSON.stringify(s)); }); return s;
  }
  function remember(p, r){ if(r === "team") ls(function(){ sessionStorage.setItem("cwCH_team", p); }); else ls(function(){ localStorage.setItem(K + "in", JSON.stringify({ p:p, r:r, t:Date.now() })); }); }
  function signOut(){ ls(function(){ sessionStorage.removeItem("cwCH_team"); sessionStorage.removeItem(K + "home"); localStorage.removeItem(K + "in"); wipeBoards(); }); HOME = null; }
  function wipeBoards(){ for(var i = sessionStorage.length - 1; i >= 0; i--){ var k = sessionStorage.key(i); if(k && k.indexOf(K + "b_") === 0) sessionStorage.removeItem(k); } }
  function post(b){ b.hub = H.id; return fetch(WEBHOOK, { method:"POST", headers:{ "Content-Type":"text/plain;charset=utf-8" }, body:JSON.stringify(b) }).then(function(r){ return r.json(); }); }
  function call(kind, x){ var s = sess() || {}, b = { kind:kind, passcode:s.p || "" }; for(var k in (x || {})) b[k] = x[k];
    return post(b).then(function(r){ if(r && !r.ok && r.error === "locked"){ signOut(); gate("Your sign in ended. Enter the passcode again."); throw new Error("Signed out."); } if(!r || !r.ok) throw new Error((r && r.error) || "That did not go through. Try again."); return r; },
      function(){ throw new Error("No connection. Check the signal and try again."); }); }
  /* customer logos: file in client-hubs/logos and its header height. A hub with no entry shows its name as text. */
  var MARK = ({ infinity:["infinity.png", 44], stile:["stile.png", 34], cancer:["cancer-centers.png", 32], fox5:["fox5.svg", 34], amplus:["amplus.png", 42] })[H.id];
  function brands(sm){ return '<div class="brands"><img class="cw" src="' + LOGO + '" alt="City Wide Facility Solutions" width="214" height="30"><span class="div"></span>' + (MARK ? '<img class="ovl" src="../client-hubs/logos/' + MARK[0] + '" alt="' + esc(H.name) + '" style="--lh:' + MARK[1] + 'px">' : '<span class="wm">' + esc(sm ? H.short : H.word) + '</span>') + '</div>'; }
  function gate(msg){
    HOME = null; root.innerHTML = '<main class="gate"><form class="lockcard" id="gf" novalidate>' + brands() + '<h1>' + esc(H.short) + ' Hub</h1><p>Enter the passcode City Wide gave you. This device stays signed in.</p><label for="pc">Passcode</label><input type="password" id="pc" autocomplete="current-password" autocapitalize="characters" spellcheck="false"><button class="btn" type="submit">Open the hub</button><div class="err" id="ge" role="alert">' + esc(msg || "") + '</div><p class="hint">Need the passcode? Call City Wide at <a class="tel" href="' + TEL + '">' + PHONE + '</a>.</p></form></main>';
    var f = $("#gf"), i = $("#pc"), b = $("button", f), e = $("#ge");
    f.addEventListener("submit", function(ev){ ev.preventDefault(); var v = i.value.trim(); if(!v){ e.textContent = "Type the passcode first."; i.focus(); return; }
      b.disabled = true; b.textContent = "Checking"; e.textContent = "";
      post({ kind:"ch_auth", passcode:v }).then(function(r){ if(r && r.ok){ remember(v, r.role); if(!location.hash || location.hash === "#/") go(r.role === "team" ? "#/cw" : "#/" + r.role); route(); return; }
        b.disabled = false; b.textContent = "Open the hub"; e.textContent = r && r.error !== "locked" ? r.error : "That passcode did not work. Check it and try again."; i.select(); })
        .catch(function(){ b.disabled = false; b.textContent = "Open the hub"; e.textContent = "No connection. Check the signal and try again."; }); });
    if(matchMedia("(hover:hover)").matches) i.focus();
  }
  /* A device already signed in to the City Wide hubs may not need to type it again. The server decides. */
  function tryTeam(){ var p = ls(function(){ return localStorage.getItem("cwOpsHubPass"); }); if(!p || sess() || ls(function(){ return sessionStorage.getItem("cwCH_skip"); })) return Promise.resolve(false);
    return post({ kind:"ch_auth", passcode:p }).then(function(r){ if(r && r.ok && r.role === "team"){ remember(p, "team"); return true; } ls(function(){ sessionStorage.setItem("cwCH_skip", "1"); }); return false; }).catch(function(){ return false; }); }

  /* ---------- page frame ---------- */
  function go(h){ if(location.hash === h) route(); else location.hash = h; }
  function frame(o){
    var s = sess() || {}, foot = '<footer class="foot"><span class="line">' + esc(H.foot) + '</span><span class="line">City Wide Facility Solutions Las Vegas. <a class="tel" href="' + TEL + '">' + PHONE + '</a></span>' + (s.r ? '<button type="button" class="lnk" data-out>Sign out</button>' : '') + '</footer>';
    root.innerHTML = '<header class="top"><div class="bar' + (o.wide ? " wide" : "") + '">' + (o.back ? '<a class="back" href="' + o.back + '">' + ic("back") + esc(o.backText || "Back") + '</a>' : '') + brands(!!o.back) + '</div></header>' + (o.hero || "") + '<main class="wrap' + (o.wide ? " wide" : "") + (o.hero ? " under" : "") + '" id="main" tabindex="-1">' + o.body + '</main>' + (o.noFoot ? "" : foot) + (o.after || "");
    document.title = (o.title ? o.title + " | " : "") + H.short + " Hub | City Wide Facility Solutions";
    window.scrollTo(0, 0);
  }
  function fail(el, msg, again){ el.innerHTML = '<div class="note warn" role="alert"><b>' + esc(msg) + '</b> <button type="button" class="lnk">Try again</button></div>'; $("button", el).addEventListener("click", again); }
  var skel = '<div class="skel"></div><div class="skel"></div><div class="skel"></div><span class="sr" role="status">Loading</span>';
  function load(){ return call("ch_home").then(function(r){ HOME = r; ls(function(){ sessionStorage.setItem(K + "home", JSON.stringify(r)); }); return r; }); }
  function cached(){ return HOME || (HOME = ls(function(){ return JSON.parse(sessionStorage.getItem(K + "home") || "null"); })); }

  /* ---------- entries ---------- */
  var ST = { c:{ "new":"Received", seen:"Seen by City Wide", scheduled:"Scheduled", done:"Done", closed:"On file" }, v:{ "new":"Sent", seen:"Read by City Wide", scheduled:"Being handled", done:"Handled", closed:"On file" } };
  function stWord(e){ return (ST[e.side === "client" ? "c" : "v"] || ST.v)[e.status] || e.status; }
  function pill(e){ var c = { "new":"", seen:"reviewed", scheduled:"reviewed", done:"sent", closed:"" }[e.status] || ""; return '<span class="pill ' + c + '">' + esc(stWord(e)) + '</span>'; }
  function row(e, o){ o = o || {};
    return '<a class="row' + (e.flag && o.flags ? " flagged" : "") + '" href="#/r/' + esc(e.id) + '"><span class="tx"><b>' + esc(e.title) + (e.site ? '<span class="site">' + esc(e.site) + '</span>' : '') + '</b><span>' + esc(e.line || "") + '</span>' + (e.reply ? '<span class="rep"><b>City Wide</b> ' + esc(e.reply) + '</span>' : '') + '<small>' + esc(nice(e.day) || clock(e.at)) + (o.by && e.by ? ", " + esc(e.by) : "") + (e.photos ? ", " + e.photos + (e.photos === 1 ? " photo" : " photos") : "") + '</small></span><span class="sd">' + (e.flag && o.flags && e.status === "new" ? '<span class="pill new">Needs a look</span>' : o.status && e.status !== "closed" ? pill(e) : "") + ic("chev") + '</span></a>'; }
  function more(list, n, fmt, empty){ if(!list.length) return '<p class="empty">' + esc(empty) + '</p>'; var a = list.slice(0, n), b = list.slice(n); return a.map(fmt).join("") + (b.length ? '<details class="more"><summary>Show ' + b.length + ' more</summary>' + b.map(fmt).join("") + '</details>' : ''); }
  function formLinks(side, skip){ return H.forms.filter(function(f){ return f.key.charAt(0) === side && f.key !== skip; }).map(function(f){ return '<a class="act" href="#/new/' + f.key + '">' + ic(f.icon) + '<span><b>' + esc(f.title) + '</b><small>' + esc(f.blurb) + '</small></span>' + ic("chev", "go") + '</a>'; }).join(""); }
  function lead(key){ var f = formBy(key), d = ls(function(){ return JSON.parse(localStorage.getItem(K + "d_" + key)); }); return '<a class="btn lead" href="#/new/' + key + '">' + ic(f.icon) + '<span>' + esc(d && d.touched ? "Finish your " + f.title.toLowerCase() : f.go || f.title) + '</span></a>'; }
  function formBy(k){ return H.forms.filter(function(f){ return f.key === k; })[0]; }

  /* ---------- home ---------- */
  function vHome(){
    var s = sess(), t = s.r === "team";
    if(s.r === "client" || s.r === "vendor"){ go("#/" + s.r); return; }
    var hero = '<section class="hero"><div class="in"><h1>' + esc(H.head) + '</h1><p>' + esc(H.sub) + '</p></div></section>';
    function door(k){ var d = H.doors[k]; return '<a class="door" href="#/' + k + '">' + ic(d.icon, "lg") + '<h2>' + esc(d.title) + '</h2><p>' + esc(d.text) + '</p><span class="go">' + esc(d.go) + ic("chev") + '</span></a>'; }
    frame({ hero:hero, body:'<div class="doors">' + door("client") + door("vendor") + '</div>' + (t ? '<a class="team" href="#/cw">' + ic("shield", "lg") + '<span class="tx"><b>City Wide view</b><span>Everything from both sides, what to share, and settings.</span></span>' + ic("chev") + '</a>' : "") });
  }

  /* ---------- customer and vendor sides ---------- */
  function vSide(side){
    var s = sess(); if(s.r !== "team" && s.r !== side){ go("#/" + s.r); return; }
    var c = side === "client", d = H.doors[side], el;
    frame({ title:d.title, wide:!!H.board, back:s.r === "team" ? "#/" : "", backText:"Home", hero:'<section class="hero"><div class="in"><h1>' + esc(d.head) + '</h1><p id="stat" aria-live="polite">' + esc(d.text) + '</p></div></section>',
      body:'<div class="lead-row">' + lead(d.lead) + '</div>' + (H.board ? '<div id="bd"></div>' : '') + '<div class="split"><section><h2>' + (c ? "Send City Wide something" : "Other reports") + '</h2><div class="acts">' + formLinks(side.charAt(0), d.lead) + '</div>' + (d.link ? '<p class="aside">' + d.link + '</p>' : '') + '<div class="note info"><b>Something urgent right now?</b> Call City Wide at <a class="tel" href="' + TEL + '">' + PHONE + '</a>. You can still log it here so there is a record.</div></section><div id="lists">' + skel + '</div></div>' });
    el = $("#lists"); if(H.board) board($("#bd"));
    function paint(r){
      var mine = r.entries.filter(function(e){ return e.side === side; }), notes = r.entries.filter(function(e){ return e.side === "cw" && e.form === "w_" + side; }), theirs = r.entries.filter(function(e){ return e.side !== side && e.side !== "cw" && e.shared; });
      var st = d.stat ? d.stat(theirs, mine, nice) : ""; if(st) $("#stat").textContent = st;
      var n = notes.length ? '<section><h2>From City Wide</h2>' + more(notes, 2, function(e){ return row(e); }, "") + '</section>' : "";
      var a = H.board && c ? '' : '<section><h2>' + esc(d.theirs) + '</h2>' + more(theirs, 5, function(e){ return row(e, { status:!c }); }, d.none) + '</section>';
      var b = '<section><h2>' + (c ? "What you sent" : "What you sent in") + '</h2>' + more(mine, 5, function(e){ return row(e, { status:true, by:true }); }, c ? "Nothing yet. Requests you send show here with their status." : "Nothing yet. Reports you send show here.") + '</section>';
      el.innerHTML = n + a + b;
    }
    if(cached()) paint(HOME);
    load().then(function(r){ if($("#lists") === el) paint(r); }).catch(function(e){ if($("#lists") === el && !HOME) fail(el, e.message, function(){ el.innerHTML = skel; vSide(side); }); });
  }

  /* ---------- one entry ---------- */
  function ansHtml(a){
    return a.map(function(s){
      var bad = s.i.filter(function(q){ return q.b; }), long = s.i.filter(function(q){ return q.a.length > 60 || /\n/.test(q.a); }), all = s.i.length > 3 && s.i.every(function(q){ return /^(Yes|Not needed)$/i.test(q.a); });
      var rows = s.i.map(function(q){ return '<div class="qa' + (q.b ? " bad" : "") + (long.indexOf(q) >= 0 ? " long" : "") + '"><dt>' + esc(q.q) + '</dt><dd>' + esc(q.a) + (q.n ? '<span class="n">' + esc(q.n) + '</span>' : '') + '</dd></div>'; }).join("");
      if(all) return '<details class="sec"><summary><b>' + esc(s.s) + '</b><span class="okt">All ' + s.i.length + ' done</span></summary><dl>' + rows + '</dl></details>';
      return '<section class="sec"><h2>' + esc(s.s) + (bad.length ? '<span class="pill new">' + bad.length + ' to look at</span>' : '') + '</h2><dl>' + rows + '</dl></section>'; }).join("");
  }
  function vEntry(id){
    var s = sess(), t = s.r === "team", back = t ? "#/cw" : "#/" + s.r;
    frame({ title:"Report", back:back, body:'<div id="ent">' + skel + '</div>' }); var el = $("#ent");
    call("ch_get", { id:id }).then(function(r){ if($("#ent") !== el) return; var e = r.entry;
      document.title = e.title + " | " + H.short + " Hub";
      el.innerHTML = '<div class="ehead"><h1>' + esc(e.title) + '</h1><div class="pills">' + (e.side !== "cw" && e.status !== "closed" ? pill(e) : "") + (t && e.flag ? '<span class="pill new">Needs a look</span>' : "") + (t && e.shared && e.side !== "cw" ? '<span class="pill sent">' + (e.side === "vendor" ? "Customer can see it" : "Vendor can see it") + '</span>' : "") + '</div></div><p class="lead">' + esc([e.site, nice(e.day), e.by].filter(Boolean).join(", ")) + '<br><small>Sent ' + esc(clock(e.at)) + (e.source === "jotform" ? " through Jotform" : "") + '</small></p>' + (e.reply ? '<div class="note info"><b>City Wide replied.</b> ' + esc(e.reply) + '</div>' : '') + (t && e.side !== "cw" ? teamBox(e) : "") + (e.pics.length ? '<section class="sec"><h2>Photos</h2><div class="shots"></div></section>' : "") + ansHtml(e.answers) + (!t && e.side === "vendor" && s.r === "client" ? '<p><a class="btn ghost" href="#/new/' + H.doors.client.about + '">Tell City Wide about this visit</a></p>' : '');
      if(e.pics.length) shots($(".shots", el), e); if(t) wireTeam(el, e);
    }).catch(function(x){ if($("#ent") === el) fail(el, x.message, function(){ vEntry(id); }); });
  }
  function shots(box, e){
    var q = e.pics.slice(); q.forEach(function(p, i){ var b = document.createElement("button"); b.type = "button"; b.className = "shot skel"; b.setAttribute("aria-label", "Photo " + (i + 1) + (p.t ? ", " + p.t : "")); b.innerHTML = "<span>" + esc(p.t || "") + "</span>"; box.appendChild(b); p.el = b; });
    function next(){ var p = q.shift(); if(!p || !document.body.contains(box)) return; call("ch_photo", { id:e.id, pid:p.p }).then(function(r){ p.el.classList.remove("skel"); var im = new Image(); im.alt = p.t || "Report photo"; im.src = r.src; p.el.insertBefore(im, p.el.firstChild); p.el.addEventListener("click", function(){ big(r.src, p.t); }); }).catch(function(){ p.el.classList.remove("skel"); p.el.disabled = true; p.el.innerHTML = "<span>Photo not available</span>"; }).then(next); }
    next(); next(); next();
  }
  function big(src, cap){ var d = document.createElement("dialog"); d.className = "light"; d.innerHTML = '<img alt="' + esc(cap || "Report photo") + '"><div><span>' + esc(cap || "") + '</span><button type="button" class="btn sm ghost">Close</button></div>'; $("img", d).src = src; document.body.appendChild(d); d.addEventListener("click", function(e){ if(e.target === d || e.target.closest("button")) d.close(); }); d.addEventListener("close", function(){ d.remove(); }); d.showModal(); }

  /* ---------- forms ---------- */
  var IDB = null;
  function idb(){ return IDB ? Promise.resolve(IDB) : new Promise(function(ok, no){ var r = indexedDB.open("cwClientHubs", 1); r.onupgradeneeded = function(){ r.result.createObjectStore("photos"); }; r.onsuccess = function(){ IDB = r.result; ok(IDB); }; r.onerror = no; }); }
  function tx(mode, fn){ return idb().then(function(db){ return new Promise(function(ok, no){ var t = db.transaction("photos", mode), q = fn(t.objectStore("photos")); t.oncomplete = function(){ ok(q && q.result); }; t.onerror = no; }); }); }
  function phPut(k, v){ return tx("readwrite", function(s){ return s.put(v, k); }).catch(function(){}); }
  function phGet(k){ return tx("readonly", function(s){ return s.get(k); }).catch(function(){ return null; }); }
  function phDel(k){ return tx("readwrite", function(s){ return s.delete(k); }).catch(function(){}); }
  function shrink(file, max, q){
    function draw(src, w, h){ var r = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * r)); c.height = Math.max(1, Math.round(h * r)); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q); }
    function viaImg(){ return new Promise(function(ok, no){ var u = URL.createObjectURL(file), m = new Image(); m.onload = function(){ try { ok(draw(m, m.naturalWidth, m.naturalHeight)); } catch(e){ no(e); } URL.revokeObjectURL(u); }; m.onerror = function(){ URL.revokeObjectURL(u); no(new Error("unreadable")); }; m.src = u; }); }
    return window.createImageBitmap ? createImageBitmap(file, { imageOrientation:"from-image" }).then(function(b){ var o = draw(b, b.width, b.height); if(b.close) b.close(); return o; }).catch(viaImg) : viaImg();
  }
  function dueNow(w, day){ var d = dt(day); if(w === "fri") return d.getDay() === 5; if(w === "lastfri"){ var n = new Date(d); n.setDate(d.getDate() + 7); return d.getDay() === 5 && n.getMonth() !== d.getMonth(); } return false; }

  function vForm(key){
    var F = formBy(key), s = sess(); if(!F){ go("#/"); return; }
    var side = key.charAt(0) === "c" ? "client" : "vendor"; if(s.r !== "team" && s.r !== side){ go("#/" + s.r); return; }
    var DK = K + "d_" + key, S = ls(function(){ return JSON.parse(localStorage.getItem(DK)); });
    if(!S || Date.now() - (S.t || 0) > 3 * 864e5) S = { id:uid("e"), v:{}, n:{}, ph:{}, open:{}, t:Date.now() };
    var who = ls(function(){ return localStorage.getItem(K + "me_" + side); }) || "", T = {}; if(!S.v.by && who) S.v.by = who; if(F.people && F.people.indexOf(S.v.by) < 0) S.v.by = ""; if(!S.v.day) S.v.day = today();
    if(!S.v.site){ if(!H.sites || F.nosite) S.v.site = ""; else { var ls1 = ls(function(){ return localStorage.getItem(K + "site_" + side); }); if(ls1 && siteList().indexOf(ls1) >= 0) S.v.site = ls1; } }
    function siteList(){ return F.sites || H.sites || []; }
    function save(){ S.t = Date.now(); S.touched = 1; ls(function(){ localStorage.setItem(DK, JSON.stringify(S)); }); }
    function on(f){ if(f.only && f.only.indexOf(S.v.site) < 0) return false; if(!f.if) return true; var v = S.v[f.if.k], up = fld(f.if.k); if(up && !on(up)) return false; return Array.isArray(v) ? v.indexOf(f.if.v) >= 0 : Array.isArray(f.if.v) ? f.if.v.indexOf(v) >= 0 : v === f.if.v; }
    function secs(){ var out = []; F.sections.forEach(function(x){ if(on(x)) out.push(x); }); return out; }
    function fields(x){ return (x.f || []).filter(on); }
    function tk(x, i){ return x.k + "_" + i; }
    function optOn(x){ return !x.opt || S.v["do_" + x.k] === "y"; }
    /* what still needs an answer, in page order */
    function todo(){
      var m = []; if(siteList().length && !F.nosite && !S.v.site) m.push({ k:"site", q:H.siteWord || "Building" }); 
      secs().forEach(function(x){
        if(x.opt && dueNow(x.due, S.v.day) && !S.v["do_" + x.k]) m.push({ k:"do_" + x.k, q:x.t });
        if(x.tasks && optOn(x)) x.tasks.forEach(function(q, i){ var k = tk(x, i); if(!S.v[k]) m.push({ k:k, q:q, task:1 }); else if(S.v[k] === "n" && !String(S.n[k] || "").trim()) m.push({ k:k, q:"Reason for: " + q, why:1 }); });
        if(!x.opt || optOn(x)) fields(x).forEach(function(f){ if(f.y === "rate" && !f.r && !f.o.some(function(q, i){ return S.v[f.k + "_" + i]; })) m.push({ k:f.k, q:"at least one area marked" });
          if(f.y === "rate") f.o.forEach(function(q, i){ var k = f.k + "_" + i; if(f.r && !S.v[k]) m.push({ k:k, q:q }); if(S.v[k] === "bad" && !String(S.n[k] || "").trim()) m.push({ k:k, q:"What to fix: " + q, why:1 }); });
          else if(f.y === "photos"){ if((f.min || 0) > (S.ph[f.k] || []).length) m.push({ k:f.k, q:f.t }); }
          else if(f.r){ var v = S.v[f.k]; if(v === undefined || v === "" || (Array.isArray(v) && !v.length)) m.push({ k:f.k, q:f.t }); } }); });
      if(!String(S.v.by || "").trim()) m.push({ k:"by", q:"Your name" });
      return m;
    }
    function count(){ var n = 0, d = 0; secs().forEach(function(x){ if(x.tasks && optOn(x)) x.tasks.forEach(function(q, i){ n++; if(S.v[tk(x, i)]) d++; }); }); return { n:n, d:d }; }
    function yn(k, opts, q){ return '<span class="yn" role="radiogroup" aria-label="' + esc(q) + '">' + opts.map(function(o){ return '<button type="button" role="radio" aria-checked="' + (S.v[k] === o[0]) + '" class="' + o[2] + '" data-k="' + k + '" data-v="' + o[0] + '">' + esc(o[1]) + '</button>'; }).join("") + '</span>'; }
    function why(k, q, word){ return '<div class="why" data-why="' + k + '"' + ((S.v[k] === "n" || S.v[k] === "bad") ? "" : " hidden") + '><label for="w_' + k + '">' + word + '</label><input type="text" id="w_' + k + '" data-n="' + k + '" maxlength="300" value="' + esc(S.n[k] || "") + '"></div>'; }
    function taskHtml(x){ return '<div class="tasks">' + x.tasks.map(function(q, i){ var k = tk(x, i); return '<div class="task" id="f_' + k + '"><span class="q">' + esc(q) + '</span>' + yn(k, [["y","Yes","y"],["n","No","n"],["x","Not needed","x"]], q) + why(k, q, "Why not?") + '</div>'; }).join("") + '</div><button type="button" class="btn ghost sm all" data-all="' + x.k + '">' + ic("tick") + 'Mark the rest of this section done</button>'; }
    function fieldHtml(f){
      var id = "i_" + f.k, v = S.v[f.k], h = f.h ? '<span class="hint" id="h_' + f.k + '">' + esc(f.h) + '</span>' : '', des = f.h ? ' aria-describedby="h_' + f.k + '"' : '', req = (f.r || f.min) ? '' : ' <span class="optl">optional</span>', lab = '<label for="' + id + '">' + esc(f.t) + req + '</label>' + h, grp = '<span class="lbl" id="l_' + f.k + '">' + esc(f.t) + req + '</span>' + h, body;
      if(f.y === "area") body = lab + '<textarea id="' + id + '" data-i="' + f.k + '" maxlength="3500"' + des + '>' + esc(v || "") + '</textarea>';
      else if(f.y === "chips" || f.y === "multi") body = grp + '<div class="chips" role="' + (f.y === "chips" ? "radiogroup" : "group") + '" aria-labelledby="l_' + f.k + '">' + f.o.map(function(o){ var on_ = f.y === "chips" ? v === o : (v || []).indexOf(o) >= 0; return '<button type="button" class="chip' + (on_ ? " on" : "") + '" ' + (f.y === "chips" ? 'role="radio" aria-checked="' : 'aria-pressed="') + on_ + '" data-c="' + f.k + '" data-v="' + esc(o) + '"' + (f.y === "multi" ? ' data-m="1"' : '') + '>' + esc(o) + '</button>'; }).join("") + '</div>';
      else if(f.y === "yn") body = '<div class="task solo"><span class="q">' + esc(f.t) + req + h + '</span>' + yn(f.k, [["y","Yes",f.bad === "y" ? "n" : "y"],["n","No",f.bad === "n" ? "n" : "y"]], f.t) + '</div>';
      else if(f.y === "rate") body = grp + '<div class="tasks">' + f.o.map(function(q, i){ var k = f.k + "_" + i; return '<div class="task" id="f_' + k + '"><span class="q">' + esc(q) + '</span>' + yn(k, [["good","Good","y"],["bad","Needs work","n"],["x","Did not check","x"]], q) + why(k, q, "What should we fix?") + '</div>'; }).join("") + '</div>';
      else if(f.y === "score"){ var o = []; for(var i = 1; i <= 10; i++) o.push('<button type="button" role="radio" aria-checked="' + (v === String(i)) + '" class="' + (v === String(i) ? "on" : "") + '" data-c="' + f.k + '" data-v="' + i + '">' + i + '</button>'); body = grp + '<div class="score" role="radiogroup" aria-labelledby="l_' + f.k + '">' + o.join("") + '</div><div class="ends"><span>Poor</span><span>Great</span></div>'; }
      else if(f.y === "ticks") body = grp + f.o.map(function(q){ var c = (v || []).indexOf(q) >= 0; return '<label class="check"><input type="checkbox" data-t="' + f.k + '" value="' + esc(q) + '"' + (c ? " checked" : "") + '><span>' + esc(q) + '</span></label>'; }).join("");
      else if(f.y === "photos") body = grp + '<div class="photos" data-ph="' + f.k + '"></div>';
      else body = lab + '<input type="' + ({ date:"date", time:"time", num:"number" }[f.y] || "text") + '" id="' + id + '" data-i="' + f.k + '" value="' + esc(v || "") + '"' + (f.y === "num" ? ' inputmode="numeric" min="0" max="999"' : '') + (f.p ? ' placeholder="' + esc(f.p) + '"' : '') + ' maxlength="300"' + des + '>';
      return '<div class="field" id="f_' + f.k + '">' + body + '</div>';
    }
    function secHtml(x, i){
      var inner = (x.note ? '<p class="sub">' + esc(x.note) + '</p>' : '') + (x.tasks ? taskHtml(x) : '') + fields(x).map(fieldHtml).join("");
      if(x.opt){ var due = dueNow(x.due, S.v.day); return '<section class="card" data-sec="' + x.k + '"><h2>' + esc(x.t) + '</h2><div class="field" id="f_do_' + x.k + '"><div class="task solo"><span class="q">' + esc(due ? x.dueText || "This work is due today. Did you do it?" : x.ask || "Did you do any of this work today?") + '</span>' + yn("do_" + x.k, [["y","Yes","y"],["n","No",due ? "n" : "y"]], x.t) + '</div></div>' + (optOn(x) ? inner : '') + '</section>'; }
      return '<section class="card" data-sec="' + (x.k || i) + '">' + (x.t ? '<h2>' + esc(x.t) + (x.tasks ? '<span class="cnt" data-cnt="' + x.k + '"></span>' : '') + '</h2>' : '') + inner + '</section>';
    }
    function headCard(){
      var sl = siteList(); return '<section class="card" data-sec="top">' + (sl.length && !F.nosite ? '<div class="field" id="f_site"><span class="lbl" id="l_site">' + esc(H.siteWord || "Building") + '</span>' + (sl.length > 5 ? '<select aria-labelledby="l_site" data-i="site" data-re="1"><option value="">Choose one</option>' + sl.map(function(o){ return '<option' + (S.v.site === o ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select>' : '<div class="chips" role="radiogroup" aria-labelledby="l_site">' + sl.map(function(o){ return '<button type="button" role="radio" aria-checked="' + (S.v.site === o) + '" class="chip' + (S.v.site === o ? " on" : "") + '" data-c="site" data-v="' + esc(o) + '" data-re="1">' + esc(o) + '</button>'; }).join("") + '</div>') + '</div>' : '') +
        '<div class="row2"><div class="field" id="f_by"><label for="i_by">Your name</label>' + (F.people ? '<select id="i_by" data-i="by"><option value="">Choose your name</option>' + F.people.map(function(o){ return '<option' + (S.v.by === o ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select>' : '<input type="text" id="i_by" data-i="by" maxlength="80" autocomplete="name" value="' + esc(S.v.by || "") + '">') + '</div><div class="field" id="f_day"><label for="i_day">' + esc(F.dayWord || "Date") + '</label><input type="date" id="i_day" data-i="day" data-re="1" value="' + esc(S.v.day) + '"></div></div></section>';
    }
    function draw(){
      var y = window.scrollY;
      $("#form").innerHTML = headCard() + secs().map(secHtml).join("");
      $$("[data-ph]").forEach(function(b){ paintPh(b.getAttribute("data-ph")); }); tally(); window.scrollTo(0, y);
    }
    function tally(){
      var m = todo(), c = count(), st = $("#st"); if(!st) return;
      st.innerHTML = c.n ? '<b>' + c.d + ' of ' + c.n + '</b> tasks answered' + (m.length && c.d === c.n ? '<br>' + m.length + (m.length === 1 ? " thing" : " things") + ' left' : '') : m.length ? '<b>' + m.length + '</b> left to fill in' : '<b>Ready to send</b>';
      var bar = $("#bar i"); if(bar && c.n) bar.style.transform = "scaleX(" + c.d / c.n + ")";
      secs().forEach(function(x){ if(!x.tasks) return; var e = $('[data-cnt="' + x.k + '"]'); if(!e) return; var d = x.tasks.filter(function(q, i){ return S.v[tk(x, i)]; }).length; e.textContent = d + " of " + x.tasks.length; e.classList.toggle("okt", d === x.tasks.length); });
    }
    function fld(k){ var r = null; F.sections.forEach(function(x){ (x.f || []).forEach(function(f){ if(f.k === k) r = f; }); }); return r; }
    function paintPh(k){
      var b = $('[data-ph="' + k + '"]'), f = fld(k); if(!b || !f) return; var l = S.ph[k] || [];
      b.innerHTML = '<div class="pgrid">' + l.map(function(p, i){ return '<div class="ph"><img alt="Photo ' + (i + 1) + '" data-pid="' + p + '"><button type="button" class="rm" data-rm="' + k + '" data-p="' + p + '" aria-label="Remove photo ' + (i + 1) + '">' + ic("x") + '</button></div>'; }).join("") + '<button type="button" class="add" data-add="' + k + '">' + ic("cam") + '<span>' + (l.length ? "Add another" : "Add a photo") + '</span></button></div>' + (f.min ? '<p class="pcount">' + (l.length >= f.min ? l.length + (l.length === 1 ? " photo added" : " photos added") : "At least " + f.min + " needed") + '</p>' : '');
      l.forEach(function(p){ var im = $('img[data-pid="' + p + '"]', b); if(T[p]) im.src = T[p]; else phGet(p).then(function(d){ if(d){ T[p] = d; im.src = d; } }); });
    }
    frame({ title:F.title, back:"#/" + side, wide:false, noFoot:true, body:'<h1>' + esc(F.title) + '</h1><p class="lead">' + esc(F.intro || F.blurb) + '</p>' + (H.privacy ? '<div class="note">' + ic("eye") + '<span>' + esc(H.privacy) + '</span></div>' : '') + '<div id="form"></div><div class="err" id="fe" role="alert"></div><button type="button" class="lnk" id="wipe">Start over</button><input type="file" id="pick" accept="image/*" multiple class="sr" tabindex="-1" aria-hidden="true">',
      after:'<div class="sticky"><div id="bar" class="bar2"><i></i></div><div class="in"><div class="st" id="st" aria-live="polite"></div><button type="button" class="btn" id="send">' + esc(F.send || "Send to City Wide") + '</button></div></div>' });
    draw();
    var box = $("#form"), adding = "";
    box.addEventListener("click", function(ev){
      var b = ev.target.closest("button"); if(!b) return; var k, v;
      if(b.hasAttribute("data-k")){ k = b.getAttribute("data-k"); v = b.getAttribute("data-v"); S.v[k] = v; save();
        $$('[data-k="' + k + '"]', box).forEach(function(x){ x.setAttribute("aria-checked", x === b); });
        var w = $('[data-why="' + k + '"]', box); if(w){ var show = v === "n" || v === "bad"; w.hidden = !show; if(show) $("input", w).focus(); }
        mark(k); if(/^do_/.test(k) || isGate(k)) redraw(k, v); else tally(); return; }
      if(b.hasAttribute("data-c")){ k = b.getAttribute("data-c"); v = b.getAttribute("data-v"); if(b.hasAttribute("data-m")){ var a = S.v[k] || [], at = a.indexOf(v); if(at < 0) a = a.concat(v); else a = a.filter(function(x){ return x !== v; }); S.v[k] = a; b.classList.toggle("on", at < 0); b.setAttribute("aria-pressed", at < 0); } else { S.v[k] = v; $$('[data-c="' + k + '"]', box).forEach(function(x){ x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }); }
        save(); mark(k); if(b.hasAttribute("data-re") || isGate(k)) redraw(k, v, 1); else tally(); return; }
      if(b.hasAttribute("data-all")){ var x = F.sections.filter(function(z){ return z.k === b.getAttribute("data-all"); })[0]; x.tasks.forEach(function(q, i){ if(!S.v[tk(x, i)]) S.v[tk(x, i)] = "y"; }); save(); x.tasks.forEach(function(q, i){ var kk = tk(x, i); $$('[data-k="' + kk + '"]', box).forEach(function(z){ z.setAttribute("aria-checked", z.getAttribute("data-v") === S.v[kk]); }); mark(kk); }); tally(); return; }
      if(b.hasAttribute("data-add")){ adding = b.getAttribute("data-add"); var pk = $("#pick"); pk.value = ""; pk.click(); return; }
      if(b.hasAttribute("data-rm")){ k = b.getAttribute("data-rm"); var p = b.getAttribute("data-p"); S.ph[k] = (S.ph[k] || []).filter(function(z){ return z !== p; }); phDel(p); save(); paintPh(k); tally(); }
    });
    function isGate(k){ return F.sections.some(function(x){ return (x.if && x.if.k === k) || (x.f || []).some(function(f){ return f.if && f.if.k === k; }); }); }
    function redraw(k, v, c){ draw(); var e = $((c ? '[data-c="' : '[data-k="') + k + '"][data-v="' + String(v).replace(/"/g, '\\"') + '"]', box); if(e) e.focus({ preventScroll:true }); }
    function mark(k){ var e = document.getElementById("f_" + k); if(e) e.classList.remove("miss"); }
    box.addEventListener("input", function(ev){ var e = ev.target, k = e.getAttribute("data-i"); if(k){ S.v[k] = e.value; mark(k); } else if((k = e.getAttribute("data-n"))){ S.n[k] = e.value; mark(k); } else if((k = e.getAttribute("data-t"))) S.v[k] = $$('[data-t="' + k + '"]', box).filter(function(z){ return z.checked; }).map(function(z){ return z.value; }); else return; save(); tally(); });
    box.addEventListener("change", function(ev){ if(ev.target.hasAttribute("data-re")){ if(ev.target.getAttribute("data-i") === "day" && !ev.target.value) S.v.day = today(); save(); draw(); } });
    $("#pick").addEventListener("change", function(){ var fs = Array.prototype.slice.call(this.files || []), k = adding, bad = 0; if(!fs.length) return;
      fs.reduce(function(c, f){ return c.then(function(){ return shrink(f, 1400, .74).then(function(d){ var p = uid("p", 12); T[p] = d; return phPut(p, d).then(function(){ (S.ph[k] = S.ph[k] || []).push(p); save(); mark(k); paintPh(k); tally(); }); }).catch(function(){ bad++; }); }); }, Promise.resolve()).then(function(){ $("#fe").textContent = bad ? (bad === 1 ? "One photo" : bad + " photos") + " could not be read. Try taking it again." : ""; }); });
    var arm = 0; $("#wipe").addEventListener("click", function(){ if(!arm){ arm = 1; this.textContent = "Tap again to clear every answer"; var t = this; setTimeout(function(){ arm = 0; t.textContent = "Start over"; }, 4000); return; } clearDraft(); vForm(key); });
    function clearDraft(){ Object.keys(S.ph).forEach(function(k){ S.ph[k].forEach(phDel); }); ls(function(){ localStorage.removeItem(DK); }); }
    function collect(){
      var out = [], flag = false, no = 0, yes = 0, nn = 0, notes = [];
      var top = []; if(S.v.site) top.push({ k:"site", q:H.siteWord || "Building", a:S.v.site }); top.push({ k:"day", q:F.dayWord || "Date", a:nice(S.v.day) });
      out.push({ s:"Visit", i:top });
      secs().forEach(function(x){ var it = [];
        if(x.opt){ var dn = S.v["do_" + x.k]; if(!dn) return; if(dn === "n"){ if(!dueNow(x.due, S.v.day)) return; it.push({ k:"do", q:"Done on the day it was due", a:"No", b:1 }); flag = true; out.push({ s:x.t, i:it }); return; } }
        (x.tasks || []).forEach(function(q, i){ var k = tk(x, i), v = S.v[k]; var o = { k:"task", q:q, a:v === "y" ? "Yes" : v === "n" ? "No" : "Not needed" }; if(v === "n"){ o.b = 1; o.n = S.n[k] || ""; no++; flag = true; notes.push(q + ": " + (S.n[k] || "no")); } else if(v === "y") yes++; else nn++; it.push(o); });
        fields(x).forEach(function(f){ var v = S.v[f.k];
          if(f.y === "photos"){ var l = (S.ph[f.k] || []).length; if(l) it.push({ k:f.k, q:f.t, a:l + (l === 1 ? " photo" : " photos") }); return; }
          if(f.y === "rate"){ f.o.forEach(function(q, i){ var k = f.k + "_" + i, z = S.v[k]; if(!z) return; var o = { k:f.k, q:q, a:z === "good" ? "Good" : z === "bad" ? "Needs work" : "Did not check" }; if(z === "bad"){ o.b = 1; o.n = S.n[k] || ""; flag = true; notes.push(q + ": " + (S.n[k] || "needs work")); } it.push(o); }); return; }
          if(v === undefined || v === "" || (Array.isArray(v) && !v.length)) return;
          var o = { k:f.k, q:f.t, a:f.y === "yn" ? (v === "y" ? "Yes" : "No") : Array.isArray(v) ? v.join(", ") : f.y === "score" ? v + " of 10" : f.y === "date" ? nice(v) : f.y === "time" ? tm(v) : String(v) };
          if((f.y === "yn" && f.bad === v) || (f.y === "score" && +v < 7) || (f.bad && f.bad.indexOf && f.y !== "yn" && (Array.isArray(v) ? v.some(function(z){ return f.bad.indexOf(z) >= 0; }) : f.bad.indexOf(v) >= 0))){ o.b = 1; flag = true; }
          it.push(o); });
        if(it.length) out.push({ s:x.t || "Details", i:it }); });
      var line = F.line ? F.line(S.v, notes) : ""; if(!line) line = yes + no + nn ? yes + " done" + (nn ? ", " + nn + " not needed" : "") + (no ? ", " + no + " not done" : "") + (notes.length ? ". " + notes[0] : "") : "";
      return { answers:out, flag:flag || !!F.alwaysFlag, line:String(line).replace(/\s+/g, " ").slice(0, 280) };
    }
    function tm(v){ var p = v.split(":"), h = +p[0]; return (h % 12 || 12) + ":" + p[1] + (h < 12 ? " AM" : " PM"); }
    $("#send").addEventListener("click", function(){
      if(busy) return; var m = todo(), e = $("#fe"); $$(".miss", box).forEach(function(z){ z.classList.remove("miss"); });
      if(m.length){ m.forEach(function(z){ var q = document.getElementById("f_" + z.k); if(q) q.classList.add("miss"); }); e.textContent = m.length === 1 ? "One thing left: " + m[0].q + "." : m.length + " things left. The first is " + m[0].q + "."; var q = document.getElementById("f_" + m[0].k); if(q){ q.scrollIntoView({ block:"center", behavior:"smooth" }); var fo = $("input:not([type=file]),textarea,select,button", q); if(fo) fo.focus({ preventScroll:true }); } return; }
      e.textContent = ""; busy = true; var c = collect(), btn = this; btn.disabled = true; btn.textContent = "Sending";
      ls(function(){ localStorage.setItem(K + "me_" + side, S.v.by.trim()); if(S.v.site) localStorage.setItem(K + "site_" + side, S.v.site); });
      var list = []; Object.keys(S.ph).forEach(function(k){ var f = fld(k), vis = secs().some(function(x){ return (!x.opt || optOn(x)) && fields(x).indexOf(f) >= 0; }); if(f && vis) S.ph[k].forEach(function(p){ list.push({ p:p, f:k, t:f.short || f.t }); }); });
      call("ch_save", { id:S.id, form:key, title:F.saved || F.title, by:S.v.by.trim(), site:S.v.site || "", day:S.v.day, line:c.line, flag:c.flag, answers:c.answers }).then(function(){ sendPhotos(list, 0, 0); }).catch(function(x){ busy = false; btn.disabled = false; btn.textContent = F.send || "Send to City Wide"; e.textContent = x.message + " Your answers are saved on this device."; e.scrollIntoView({ block:"center" }); });
    });
    function sendPhotos(list, i, bad){
      var left = list.filter(function(p){ return !p.ok; }), main = $("#main"); window.scrollTo(0, 0); var stk = $(".sticky"); if(stk) stk.remove();
      if(left.length) main.innerHTML = '<div class="done"><h1>Sending your photos</h1><p id="pp" role="status"></p><div class="progress"><i id="pi"></i></div><p>The report itself is safe. Keep this page open until the photos finish.</p></div>';
      var n = list.length, fails = 0;
      left.reduce(function(c, p){ return c.then(function(){ var dn = list.filter(function(z){ return z.ok; }).length; if($("#pp")){ $("#pp").textContent = "Photo " + (dn + 1) + " of " + n; $("#pi").style.width = Math.round(100 * dn / n) + "%"; }
        return (T[p.p] ? Promise.resolve(T[p.p]) : phGet(p.p)).then(function(d){ if(!d){ p.ok = 1; return; } return call("ch_photo_put", { id:S.id, pid:p.p, field:p.f, label:p.t, data:d }).then(function(){ p.ok = 1; phDel(p.p); }); }).catch(function(){ fails++; }); }); }, Promise.resolve()).then(function(){
        busy = false;
        if(fails){ main.innerHTML = '<div class="done"><h1>' + (fails === 1 ? "One photo" : fails + " photos") + ' did not send</h1><p>The report is safe. The signal probably dropped.</p><button type="button" class="btn" id="rt">Send the photos again</button></div>'; $("#rt").addEventListener("click", function(){ busy = true; sendPhotos(list); }); return; }
        clearDraft(); HOME = null; ls(function(){ sessionStorage.removeItem(K + "home"); });
        main.innerHTML = '<div class="done"><div class="big">' + ic("tick") + '</div><h1>' + esc(F.doneHead || "Sent to City Wide") + '</h1><p>' + esc(F.done || "City Wide has it.") + '</p>' + (F.after || "") + '<div class="btnrow"><a class="btn" href="#/' + side + '">Back to your page</a><a class="btn ghost" href="#/r/' + S.id + '">See what you sent</a></div></div>'; $("#main").focus();
      });
    }
  }

  /* ---------- City Wide ---------- */
  var cwTab = H.board && !H.board.later ? "board" : "need", MAIL = null;
  function vTeam(){
    if(sess().r !== "team"){ go("#/" + sess().r); return; }
    frame({ title:"City Wide view", wide:true, back:"#/", backText:"Home", body:'<div class="ehead"><h1>' + esc(H.name) + '</h1><div class="pills"><a class="btn sm ghost" href="#/client">Customer side</a><a class="btn sm ghost" href="#/vendor">Vendor side</a></div></div><p class="lead" id="cl">City Wide view</p><div class="tabs" role="tablist">' + (H.board ? [["board",H.board.tab || "Guard board"]] : []).concat([["need","To handle"],["client","From the customer"],["vendor","From the vendor"],["post","Post a note"],["mail","Send an update"],["set","Settings"]]).map(function(t){ return '<button type="button" role="tab" id="t_' + t[0] + '" aria-controls="tp" aria-selected="' + (t[0] === cwTab) + '" tabindex="' + (t[0] === cwTab ? 0 : -1) + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join("") + '</div><div id="tp" role="tabpanel" aria-labelledby="t_' + cwTab + '">' + skel + '</div>' });
    var tp = $("#tp"), tabs = $(".tabs");
    tabs.addEventListener("click", function(e){ var b = e.target.closest("[data-tab]"); if(b) pick(b); });
    tabs.addEventListener("keydown", function(e){ if(e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; var a = $$("[data-tab]", tabs), i = a.indexOf(document.activeElement); if(i < 0) return; e.preventDefault(); var n = a[(i + (e.key === "ArrowRight" ? 1 : a.length - 1)) % a.length]; pick(n); n.focus(); });
    function pick(b){ cwTab = b.getAttribute("data-tab"); $$("[data-tab]", tabs).forEach(function(x){ var o = x === b; x.setAttribute("aria-selected", o); x.tabIndex = o ? 0 : -1; }); tp.setAttribute("aria-labelledby", b.id); paint(); }
    function count(r){ var need = r.entries.filter(function(e){ return e.status === "new" && e.side !== "cw" && (e.side === "client" || e.flag || !e.shared); }); $("#cl").textContent = need.length ? need.length + (need.length === 1 ? " item" : " items") + " waiting on City Wide." : "Nothing is waiting on City Wide."; return need; }
    function paint(){
      var r = HOME; if(cwTab === "set") return settings(tp); if(cwTab === "post") return poster(tp); if(cwTab === "mail") return mailer(tp); if(cwTab === "board" && r) count(r); if(cwTab === "board"){ if(!$("#bd", tp)){ tp.innerHTML = '<div id="bd"></div>'; board($("#bd", tp)); } return; } if(!r){ tp.innerHTML = skel; return; }
      var need = count(r), clean = r.entries.filter(function(e){ return e.side === "vendor" && !e.flag && !e.shared && e.source === "hub"; });
      if(cwTab === "need"){
        tp.innerHTML = (r.missing.length ? '<section class="card plain"><h2>No report on file</h2><p class="sub">Scheduled in the last two weeks with nothing sent in. Edit the schedule in Settings.</p><ul class="days">' + r.missing.slice(0, 24).map(function(m){ return '<li><b>' + esc(nice(m.day)) + '</b> ' + esc(m.site) + '</li>'; }).join("") + '</ul></section>' : '') + (clean.length ? '<div class="note info split-note"><span><b>' + clean.length + (clean.length === 1 ? " report has" : " reports have") + ' nothing flagged</b> and the customer cannot see ' + (clean.length === 1 ? "it" : "them") + ' yet.</span><button type="button" class="btn sm dark" id="sc">Share with the customer</button></div>' : '') + '<div class="list">' + more(need, 15, function(e){ return row(e, { flags:true, by:true, status:true }); }, "All caught up.") + '</div>';
        var b = $("#sc"); if(b) b.addEventListener("click", function(){ b.disabled = true; b.textContent = "Sharing"; call("ch_share_clean").then(load).then(paint).catch(function(x){ b.disabled = false; b.textContent = "Share with the customer"; toast(x.message); }); });
        return; }
      tp.innerHTML = '<div class="list">' + more(r.entries.filter(function(e){ return e.side === cwTab; }), 25, function(e){ return row(e, { flags:true, by:true, status:true }); }, cwTab === "client" ? "The customer has not sent anything yet." : "The vendor has not sent anything yet.") + '</div>';
    }
    if(cached()) paint(); load().then(function(){ if($("#tp") === tp && cwTab !== "set" && cwTab !== "post" && cwTab !== "mail") paint(); }).catch(function(e){ if($("#tp") === tp && !HOME) fail(tp, e.message, vTeam); });
    if(cwTab !== "need" && cwTab !== "client" && cwTab !== "vendor" && !cached()) paint();
  }
  function teamBox(e){
    var v = e.side === "vendor", opts = v ? [["new","New"],["seen","Reviewed"],["scheduled","Being handled"],["done","Handled"]] : [["new","New"],["seen","Seen"],["scheduled","Scheduled"],["done","Done"]]; if(e.status === "closed") opts.push(["closed","On file"]);
    return '<section class="card black" id="tb"><h2>City Wide</h2><div class="field"><span class="lbl" id="stl">Status</span><div class="chips" role="radiogroup" aria-labelledby="stl">' + opts.map(function(o){ return '<button type="button" role="radio" class="chip' + (e.status === o[0] ? " on" : "") + '" aria-checked="' + (e.status === o[0]) + '" data-s="' + o[0] + '">' + o[1] + '</button>'; }).join("") + '</div></div>' + (e.open ? '<p class="sub"><b>The customer can already see this report.</b> Names, private notes and City Wide notes stay hidden. To change that, open Settings and Sharing reports.</p>' : '<label class="check"><input type="checkbox" id="shr"' + (e.shared ? " checked" : "") + '><span><b>' + (v ? "The customer can see this report" : "The vendor can see this") + '</b><br>' + (v ? "Names and City Wide notes stay hidden." : "The sender's name and contact details stay hidden.") + '</span></label>') + '<div class="field"><label for="rp">Reply to the ' + (v ? "vendor" : "customer") + ' <span class="optl">optional</span></label><textarea id="rp" maxlength="1500">' + esc(e.reply) + '</textarea></div><div class="field"><label for="nt">City Wide note <span class="optl">only City Wide sees this</span></label><textarea id="nt" maxlength="1500">' + esc(e.cw_note) + '</textarea></div><div class="btnrow"><button type="button" class="btn" id="sv">Save</button><button type="button" class="btn ghost" id="em">Email this report</button></div><div class="err" id="se" role="status"></div></section>';
  }
  function wireTeam(el, e){ var tb = $("#tb", el); if(!tb) return; var st = e.status, v = e.side === "vendor";
    tb.addEventListener("click", function(ev){ var c = ev.target.closest("[data-s]"); if(c){ st = c.getAttribute("data-s"); $$("[data-s]", tb).forEach(function(x){ x.classList.toggle("on", x === c); x.setAttribute("aria-checked", x === c); }); }
      if(ev.target.closest("#em")){ if(v && !e.shared){ $("#se").textContent = "Share it with the customer and save first. Then it can be emailed."; return; } MAIL = { id:e.id, side:"client", what:[e.title, e.site, nice(e.day)].filter(Boolean).join(", ") }; cwTab = "mail"; go("#/cw"); return; }
      var b = ev.target.closest("#sv"); if(!b) return; b.disabled = true; b.textContent = "Saving"; var sh = $("#shr") ? $("#shr").checked : e.shared, x = { id:e.id, status:st, reply:$("#rp").value.trim(), cw_note:$("#nt").value.trim() }; if($("#shr")) x.shared = sh; if(st === "new" && (x.reply || sh !== e.shared)) x.status = "seen";
      call("ch_update", x).then(function(){ HOME = null; ls(function(){ sessionStorage.removeItem(K + "home"); wipeBoards(); }); toast("Saved"); vEntry(e.id); }).catch(function(z){ b.disabled = false; b.textContent = "Save"; $("#se").textContent = z.message; }); }); }
  /* ---------- report board: a week of shifts, the BOXABL patrol board idea ---------- */
  function shift(y, n){ var d = dt(y); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function hm(iso){ var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("en-US", { hour:"numeric", minute:"2-digit" }); }
  function short(n){ n = String(n || "").trim().split(/\s+/); return n.length > 1 ? n[0] + " " + n[n.length - 1].charAt(0) + "." : n[0] || ""; }
  function board(el){
    var B = H.board, W = B.words || {}, two = !!B.kinds, wk = "", cur = null, t = sess().r === "team", seq = 0;
    el.className = "board";
    el.innerHTML = '<div class="bhead"><h2 id="bh">' + esc(B.title) + '</h2><p class="sub">' + esc(B.text) + '</p></div><div class="nightbar"><button type="button" class="btn ghost sm" data-w="-7">' + ic("back") + 'Earlier week</button><button type="button" class="btn ghost sm" data-w="7">Later week' + ic("chev") + '</button><label class="sr" for="bp">Pick a date</label><input type="date" id="bp" class="pick"><span class="lbl" id="bl" aria-live="polite"></span></div><div id="bb">' + skel + '</div><section class="card" id="bdt" hidden tabindex="-1" aria-label="Report"></section><div id="bn"></div>';
    function cache(w){ return ls(function(){ return JSON.parse(sessionStorage.getItem(K + "b_" + w)); }); }
    function get(w){
      var n = ++seq, c = cache(w || "now"); if(c) paint(c); else if(!cur) $("#bb", el).innerHTML = skel;
      call("ch_board", { week:w }).then(function(r){ if(n !== seq || !document.body.contains(el)) return; if(!w && W.in && !r.fig.reports && r.latest && r.latest < r.week){ get(r.latest); return; } /* a quiet week opens on the last one with something in it */ ls(function(){ sessionStorage.setItem(K + "b_" + (w || "now"), JSON.stringify(r)); }); paint(r); })
        .catch(function(x){ if(n === seq && document.body.contains(el)) fail($("#bb", el), x.message, function(){ cur = null; get(w); }); });
    }
    function cell(c, site){
      var lab = site + ", " + nice(c.day);
      if(c.st === "in") return '<div class="cell multi' + (c.reps.some(function(x){ return x.flag; }) ? " flag" : "") + '">' + c.reps.map(function(x){ return '<button type="button" class="chk" data-id="' + esc(x.id) + '" aria-label="' + esc(lab + ", sent " + hm(x.at) + (x.by ? " by " + x.by : "") + (x.flag ? ", has something to read" : "") + ". Open the report") + '"><b>' + esc(hm(x.at)) + '</b><span class="who">' + esc(two ? B.kinds[x.form] || "Report" : x.by ? short(x.by) : x.flag ? "Read this one" : "Read it") + '</span>' + (t && !x.shared ? '<span class="who ns">Not shared</span>' : '') + '</button>'; }).join("") + '</div>';
      var w = { miss:W.none || "No report", wait:"Not due yet", held:"Not posted", none:"" }[c.st];
      return '<div class="cell ' + c.st + '"><span class="sr">' + esc(lab + ": ") + '</span>' + (w || '<span class="sr">' + (W.blank || "no shift") + '</span>') + '</div>';
    }
    function fig(n, w, bad){ return '<div class="fig' + (bad && n ? " bad" : "") + '"><b>' + n + '</b><span>' + w + '</span></div>'; }
    function paint(b){
      cur = b; wk = b.week; var f = b.fig;
      $("#bl", el).textContent = "Week of " + dt(b.days[0]).toLocaleDateString("en-US", { month:"long", day:"numeric" }) + " to " + dt(b.days[6]).toLocaleDateString("en-US", { month:"long", day:"numeric", year:"numeric" });
      $("[data-w='7']", el).disabled = b.week >= b.current; $("[data-w='-7']", el).disabled = b.week <= b.first; var pk = $("#bp", el); pk.max = b.today; pk.min = b.first; pk.value = b.week;
      var h = '<div class="figs">' + (b.open ? (W.in ? (f.due ? fig(f.got + " of " + f.due, W.in) + fig(f.missed, W.missed, 1) : fig(f.reports, W.in)) : fig(f.due ? f.got + " of " + f.due : "0", "Shift reports in") + fig(f.missed, f.missed === 1 ? "Shift with no report" : "Shifts with no report", 1)) : fig(f.reports, W.in || (f.reports === 1 ? "Shift report posted" : "Shift reports posted"))) + (W.in ? fig(f.flagged, W.flag) + (b.open ? fig(f.incidents, f.incidents === 1 ? "Problem reported" : "Problems reported", 1) : "") : fig(f.flagged, "Flagged to read", 1) + fig(f.incidents, f.incidents === 1 ? "Incident reported" : "Incidents reported", 1)) + '</div>';
      h += '<div class="gridwrap"><div class="wk" style="--n:' + b.rows.length + '"><span class="corner"></span>' + b.rows.map(function(r, i){ return '<div class="f" style="--s:' + (i + 2) + '">' + esc(r.site) + '<small>' + esc((B.hours || {})[r.site] || "") + '</small></div>'; }).join("");
      b.days.forEach(function(d, i){ h += '<div class="h' + (d === b.today ? " now" : "") + '" style="--d:' + (i + 2) + '"><b>' + dt(d).toLocaleDateString("en-US", { weekday:"short" }) + '</b> ' + dt(d).toLocaleDateString("en-US", { month:"short", day:"numeric" }) + '</div>'; b.rows.forEach(function(r, j){ h += '<div class="slot" style="--d:' + (i + 2) + ';--s:' + (j + 2) + '">' + cell(r.cells[i], r.site) + '</div>'; }); });
      h += '</div><div class="legend"><span>Tap a time to read the full report.</span><span><i></i>Report in</span><span><i class="g"></i>Something to read</span>' + (b.open ? '' + (W.in && !f.due ? "" : '<span><i class="m"></i>' + (W.none || "No report") + '</span>') : W.in ? "" : '<span><i class="w"></i>Not posted</span>') + '</div></div>';
      if(b.clean) h += '<div class="note info split-note"><span><b>' + b.clean + (b.clean === 1 ? " report this week has" : " reports this week have") + ' nothing flagged</b> and the customer cannot see ' + (b.clean === 1 ? "it" : "them") + ' yet.</span><button type="button" class="btn sm dark" id="bsc">Share with the customer</button></div>';
      $("#bb", el).innerHTML = h;
      $("#bn", el).innerHTML = '<section class="bnotes"><h2>' + (W.notes || "Incidents and guard notes") + '</h2>' + more(b.notes, 6, function(e){ return row(e, { flags:t, by:b.open }).replace('class="row', 'data-id="' + esc(e.id) + '" class="row' + (e.form === "v_incident" ? " flagged" : "")); }, W.quiet || "Nothing posted for this week.") + '</section>';
    }
    function open(id){
      var d = $("#bdt", el); d.hidden = false; d.innerHTML = skel; d.scrollIntoView({ behavior:matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block:"start" });
      d.dataset.id = id; $$(".chk", el).forEach(function(x){ x.classList.toggle("sel", x.dataset.id === id); });
      call("ch_get", { id:id }).then(function(r){ if(d.dataset.id !== id || !document.body.contains(d)) return; var e = r.entry;
        d.innerHTML = '<div class="rephead"><h2>' + esc([e.site, e.title.toLowerCase()].filter(Boolean).join(" ")) + '</h2><button type="button" class="btn ghost sm" data-close>Close</button></div><div class="repgrid"><div><span>' + (W.day || "Shift started") + '</span><b>' + esc(nice(e.day)) + '</b></div><div><span>Sent</span><b>' + esc(clock(e.at)) + '</b></div>' + (e.by ? '<div><span>' + (W.who || "Guard") + '</span><b>' + esc(e.by) + '</b></div>' : '') + '<div><span>Photos</span><b>' + e.photos + '</b></div></div>' + (e.pics.length ? '<div class="shots"></div>' : '') + ansHtml(e.answers) + '<p><a class="btn ghost sm" href="#/r/' + esc(e.id) + '">' + (t ? "Share, reply or set the status" : "Open on its own page") + '</a></p>';
        if(e.pics.length) shots($(".shots", d), e); d.focus({ preventScroll:true });
      }).catch(function(x){ if(d.dataset.id === id) fail(d, x.message, function(){ open(id); }); });
    }
    el.addEventListener("click", function(ev){
      var w = ev.target.closest("[data-w]"), i = ev.target.closest("[data-id]"), d = $("#bdt", el);
      if(w){ d.hidden = true; get(shift(wk || today(), +w.getAttribute("data-w"))); return; }
      if(ev.target.closest("[data-close]")){ d.hidden = true; $$(".chk.sel", el).forEach(function(x){ x.classList.remove("sel"); x.focus(); }); return; }
      if(ev.target.closest("#bsc")){ var b = ev.target.closest("#bsc"); b.disabled = true; b.textContent = "Sharing"; call("ch_share_clean", { from:cur.days[0], to:cur.days[6] }).then(function(r){ HOME = null; ls(function(){ sessionStorage.removeItem(K + "home"); wipeBoards(); }); toast(r.shared + (r.shared === 1 ? " report shared" : " reports shared")); get(wk); }).catch(function(x){ b.disabled = false; b.textContent = "Share with the customer"; toast(x.message); }); return; }
      if(i && i !== d && !ev.metaKey && !ev.ctrlKey){ ev.preventDefault(); open(i.getAttribute("data-id")); }
    });
    $("#bp", el).addEventListener("change", function(){ if(this.value){ $("#bdt", el).hidden = true; get(this.value); } });
    get("");
  }

  /* ---------- send an update: the only way this hub sends an email ---------- */
  function mailer(tp){
    var m = MAIL || {}, side = m.side || "client", days = m.id ? "one" : "7", to = (HOME && HOME.to) || {}, key = uid("m"), touched = false;
    function chips(name, list, on){ return list.map(function(o){ return '<button type="button" class="chip' + (o[0] === on ? " on" : "") + '" role="radio" aria-checked="' + (o[0] === on) + '" data-' + name + '="' + o[0] + '">' + esc(o[1]) + '</button>'; }).join(""); }
    tp.innerHTML = '<form class="card" id="mf" novalidate><h2>Send an update by email</h2><p class="sub">Nothing goes out until you tap Send. It holds only what that side can already see on the hub.</p>' + (m.id ? '<div class="note info"><b>Sending one report.</b> ' + esc(m.what) + ' <button type="button" class="lnk" id="mx">Send a range of dates instead</button></div>' : '<div class="field"><span class="lbl" id="ms">Who is it for</span><div class="chips" role="radiogroup" aria-labelledby="ms">' + chips("side", [["client","The customer"],["vendor","The vendor owner"]], side) + '</div></div><div class="field"><span class="lbl" id="md">What to include</span><div class="chips" role="radiogroup" aria-labelledby="md">' + chips("days", [["1","Since yesterday"],["7","Last 7 days"],["30","Last 30 days"],["0","Just my note"]], days) + '</div></div>') + '<div class="field"><label for="mt">Send to</label><input type="text" id="mt" inputmode="email" autocapitalize="off" spellcheck="false" placeholder="name@company.com, name@company.com" value="' + esc(to[side] || "") + '"></div><div class="field"><label for="mj">Subject</label><input type="text" id="mj" maxlength="120" value="' + esc(H.name + (m.id ? ": " + m.what : " update from City Wide")) + '"></div><div class="field"><label for="mn">Your note <span class="optl">optional</span></label><textarea id="mn" maxlength="3000"></textarea></div><div class="field"><label for="mb">Your name</label><input type="text" id="mb" maxlength="60" autocomplete="name" value="' + esc(ls(function(){ return localStorage.getItem(K + "me_cw"); }) || "") + '"></div><div class="btnrow"><button type="button" class="btn ghost" id="mv">Preview it</button><button type="submit" class="btn" id="mg">Send the email</button></div><div class="err" id="me" role="alert"></div></form><div id="mp"></div>';
    var f = $("#mf"), err = $("#me");
    if(!HOME) load().then(function(r){ to = r.to || {}; if(document.body.contains(f) && !touched && !$("#mt").value) $("#mt").value = to[side] || ""; }).catch(function(){});
    function body(send){ var n = +days; return { side:side, id:m.id || "", from:m.id || !n ? "" : shift(today(), -n), to:today(), note:$("#mn").value.trim(), by:$("#mb").value.trim(), subject:$("#mj").value.trim(), to_list:$("#mt").value.trim(), key:key, send:send }; }
    f.addEventListener("input", function(e){ if(e.target.id === "mt") touched = true; err.textContent = ""; $("#mp").innerHTML = ""; });
    f.addEventListener("click", function(e){ var c = e.target.closest("[data-side],[data-days]");
      if(e.target.closest("#mx")){ MAIL = null; mailer(tp); return; }
      if(c){ if(c.dataset.side){ side = c.dataset.side; if(!touched) $("#mt").value = to[side] || ""; } else days = c.dataset.days; $$(".chip", c.parentNode).forEach(function(x){ x.classList.toggle("on", x === c); x.setAttribute("aria-checked", x === c); }); $("#mp").innerHTML = ""; return; }
      if(e.target.closest("#mv")){ var b = $("#mv"); b.disabled = true; b.textContent = "Loading"; call("ch_mail", body(false)).then(function(q){ $("#mp").innerHTML = '<section class="card plain"><h2>' + esc(q.subject) + '</h2><iframe sandbox="" title="Email preview"></iframe></section>'; $("#mp iframe").srcdoc = q.html; $("#mp").scrollIntoView({ block:"nearest" }); }).catch(function(x){ err.textContent = x.message; }).then(function(){ b.disabled = false; b.textContent = "Preview it"; }); } });
    f.addEventListener("submit", function(e){ e.preventDefault(); var x = body(true), g = $("#mg"); if(!x.to_list || !x.by){ err.textContent = !x.to_list ? "Add an email address." : "Add your name."; $(x.to_list ? "#mb" : "#mt").focus(); return; }
      ls(function(){ localStorage.setItem(K + "me_cw", x.by); }); g.disabled = true; g.textContent = "Sending";
      call("ch_mail", x).then(function(q){ MAIL = null; tp.innerHTML = '<div class="done"><div class="big">' + ic("tick") + '</div><h2>Email sent</h2><p>It went to ' + esc(q.sent.join(", ")) + '.</p><button type="button" class="btn ghost sm" id="mr">Send another</button></div>'; $("#mr").addEventListener("click", function(){ mailer(tp); }); })
        .catch(function(z){ g.disabled = false; g.textContent = "Send the email"; err.textContent = z.message; }); });
  }
  function poster(tp){
    tp.innerHTML = '<form class="card" id="pf" novalidate><h2>Post a note to one side</h2><p class="sub">It shows at the top of their page under From City Wide. No email goes out.</p><div class="field"><span class="lbl" id="tol">Who sees it</span><div class="chips" role="radiogroup" aria-labelledby="tol"><button type="button" class="chip on" role="radio" aria-checked="true" data-to="client">The customer</button><button type="button" class="chip" role="radio" aria-checked="false" data-to="vendor">The vendor</button></div></div><div class="field"><label for="ph">Heading</label><input type="text" id="ph" maxlength="70"></div><div class="field"><label for="pt">Note</label><textarea id="pt" maxlength="3000"></textarea></div><div class="field"><label for="pb">Your name</label><input type="text" id="pb" maxlength="60" autocomplete="name" value="' + esc(ls(function(){ return localStorage.getItem(K + "me_cw"); }) || "") + '"></div><button class="btn" type="submit">Post the note</button><div class="err" role="alert" id="pe"></div></form>';
    var to = "client", f = $("#pf"); f.addEventListener("click", function(e){ var b = e.target.closest("[data-to]"); if(!b) return; to = b.getAttribute("data-to"); $$("[data-to]", f).forEach(function(x){ x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }); });
    f.addEventListener("submit", function(e){ e.preventDefault(); var h = $("#ph").value.trim(), t = $("#pt").value.trim(), n = $("#pb").value.trim(), b = $("[type=submit]", f); if(!h || !t || !n){ $("#pe").textContent = !h ? "Add a heading." : !t ? "Write the note." : "Add your name."; return; } b.disabled = true; ls(function(){ localStorage.setItem(K + "me_cw", n); });
      call("ch_save", { id:uid("e"), form:"w_" + to, title:h, by:n, day:today(), line:t.slice(0, 280), answers:[{ s:"Note", i:[{ k:"note", q:"From City Wide", a:t }] }] }).then(function(){ HOME = null; toast("Posted"); go("#/" + to); }).catch(function(x){ b.disabled = false; $("#pe").textContent = x.message; }); });
  }
  function settings(tp){
    tp.innerHTML = skel;
    call("ch_config").then(function(r){ if(cwTab !== "set") return;
      function codes(a){ return ["client","vendor"].map(function(s){ return '<div class="code"><span>' + (s === "client" ? "Customer passcode" : "Vendor passcode") + '</span><b>' + esc(a[s]) + '</b><button type="button" class="btn sm ghost" data-copy="' + s + '">Copy the invite</button><button type="button" class="lnk" data-new="' + s + '">Make a new one</button></div>'; }).join(""); }
      tp.innerHTML = '<section class="card"><h2>Sign in for each side</h2><p class="sub">Give the customer one passcode and the vendor owner the other. A new passcode locks out everyone using the old one.</p><div id="cd">' + codes(r.access) + '</div></section><section class="card plain"><h2>Settings</h2><p class="sub">This hub never sends an email on its own. To send one, use Send an update. <a href="' + esc(r.sheet) + '" target="_blank" rel="noopener">Open the Google Sheet</a></p>' + r.rows.map(function(c){ return '<form class="cfg" data-key="' + esc(c.key) + '"><label for="g_' + esc(c.key) + '">' + esc(label(c.key)) + '<small>' + esc(c.help) + '</small></label>' + (PICK[c.key] ? '<select id="g_' + esc(c.key) + '">' + PICK[c.key].map(function(z){ return '<option value="' + z[0] + '"' + (z[0] === c.value ? " selected" : "") + '>' + z[1] + '</option>'; }).join("") + '</select>' : '<input type="text" id="g_' + esc(c.key) + '" value="' + esc(c.value) + '">') + '<button class="btn sm ghost" type="submit">Save</button></form>'; }).join("") + '</section>';
      var acc = r.access;
      $("#cd").addEventListener("click", function(e){ var c = e.target.closest("[data-copy]"), n = e.target.closest("[data-new]"), s;
        if(c){ s = c.getAttribute("data-copy"); var txt = H.name + " hub from City Wide\n" + location.origin + location.pathname + "\nPasscode: " + acc[s]; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function(){ toast("Copied. Paste it into a text or email."); }, function(){ toast("Copy is blocked in this browser. The passcode is " + acc[s] + "."); }); }
        if(n){ if(!n.dataset.arm){ n.dataset.arm = 1; n.textContent = "Tap again to replace it"; setTimeout(function(){ delete n.dataset.arm; n.textContent = "Make a new one"; }, 4000); return; } n.disabled = true; call("ch_new_code", { side:n.getAttribute("data-new") }).then(function(q){ acc = q.access; $("#cd").innerHTML = codes(acc); toast("New passcode is ready."); }).catch(function(x){ n.disabled = false; toast(x.message); }); } });
      $$("form.cfg", tp).forEach(function(f){ f.addEventListener("submit", function(e){ e.preventDefault(); var b = $("button", f), k = f.dataset.key, i = $("input,select", f); b.disabled = true; b.textContent = "Saving"; call("ch_config_set", { key:k, value:i.value }).then(function(q){ q.rows.forEach(function(z){ if(z.key === k) i.value = z.value; }); HOME = null; ls(function(){ sessionStorage.removeItem(K + "home"); wipeBoards(); }); toast("Saved"); }).catch(function(x){ toast(x.message); }).then(function(){ b.disabled = false; b.textContent = "Save"; }); }); });
    }).catch(function(x){ fail(tp, x.message, function(){ settings(tp); }); });
  }
  var PICK = { share_reports:[["review","City Wide shares each report"],["auto","Show new hub reports if nothing is flagged"],["all","Show every report right away. Problem and supply reports still wait"]] };
  function label(k){ return { client_to:"Customer emails", vendor_to:"Vendor owner email", share_reports:"Sharing reports", schedule:"Expected reports", vendor_since:"Vendor start date", reply_to:"Reply address" }[k] || k; }
  function toast(m){ var t = $("#toast"); if(!t){ t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = m; t.className = "on"; clearTimeout(toast.t); toast.t = setTimeout(function(){ t.className = ""; }, 3600); }

  /* ---------- routes ---------- */
  function route(){
    if(!sess()){ gate(); return; }
    if(busy) return;
    var p = (location.hash || "#/").slice(2).split("/");
    if(p[0] === "client" || p[0] === "vendor") vSide(p[0]); else if(p[0] === "new") vForm(p[1]); else if(p[0] === "r") vEntry(p[1]); else if(p[0] === "cw") vTeam(); else vHome();
  }
  document.addEventListener("click", function(e){ if(e.target.closest("[data-out]")){ signOut(); ls(function(){ sessionStorage.setItem("cwCH_skip", "1"); }); history.replaceState(null, "", location.pathname); gate(); } });
  window.addEventListener("hashchange", route);
  window.addEventListener("beforeunload", function(e){ if(busy){ e.preventDefault(); e.returnValue = ""; } });
  document.addEventListener("DOMContentLoaded", function(){ root = document.getElementById("hub"); if(sess()) route(); else tryTeam().then(function(ok){ if(ok && location.hash.length < 3) location.hash = "#/cw"; route(); }); });
})();
