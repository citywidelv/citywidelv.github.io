/* City Wide client hubs, forms used by more than one client. Build 2026-12-30. Each hub.js picks what it needs and adds its own.
   Field kinds: text area date time num chips(one) multi(many) yn rate score ticks photos. r = required, min = photos needed,
   bad = the answer that flags the report for City Wide, if = only show when another answer matches, only = only for those buildings. */
window.CHF = (function(){
  function short(s){ return String(s || "").replace(/\s+/g, " ").trim(); }
  var CLOSE = ["Final walkthrough done, every room looked at", "Trash is in the dumpster and nothing is left outside", "Lights off", "All doors locked and checked", "Closet neat, mops hung to dry and buckets empty"];
  return {
    CLOSE: CLOSE,
    /* vendor: anything that is wrong at the building */
    problem: function(o){ o = o || {}; return { key:"v_problem", title:"Report a problem", icon:"warn", blurb:o.blurb || "Damage, a leak, a locked room or a safety concern", alwaysFlag:true, send:"Send to City Wide", doneHead:"City Wide has your report", done:"City Wide will read it and follow up. If anyone is hurt or water is still running, call City Wide now.",
      line:function(v){ return v.what + ": " + short(v.where) + ". " + short(v.detail); },
      sections:[{ t:"What happened", f:[
        { k:"what", y:"chips", t:"What kind of problem?", r:1, o:o.kinds || ["Something is damaged", "Leak or plumbing", "Lights or power", "Could not get in a room", "Safety concern", "Supplies or equipment", "Something else"] },
        { k:"where", y:"text", t:"Where is it?", r:1, p:o.where || "Room name or number" },
        { k:"detail", y:"area", t:"What did you see?", r:1 },
        { k:"found", y:"yn", t:"Was it like this when you got there?" },
        { k:"soon", y:"chips", t:"How soon does someone need to look?", r:1, o:["Tonight", "Tomorrow", "This week"], bad:["Tonight"] },
        { k:"pics", y:"photos", t:"Photos of the problem", short:"Problem" }] }] }; },
    /* vendor: supplies the building is low on */
    supplies: function(o){ o = o || {}; return { key:"v_supplies", title:"Supplies running low", icon:"box", blurb:"What the building needs before it runs out", alwaysFlag:true, doneHead:"Supply list sent", done:"City Wide has the list.",
      line:function(v){ return (v.low || []).join(", ") + (v.other ? ((v.low || []).length ? ", " : "") + short(v.other) : ""); },
      sections:[{ t:"What is low", f:[
        { k:"low", y:"multi", t:"Pick everything that is low or out", r:1, o:(o.items || ["Paper towels", "Toilet paper", "Hand soap", "Trash liners, small", "Trash liners, large", "Seat covers", "Feminine products", "Facial tissue", "Floor cleaner", "Disinfectant"]).concat(["Something else"]) },
        { k:"other", y:"text", t:"Sizes, amounts or anything not listed" },
        { k:"left", y:"chips", t:"How much is left?", r:1, o:["Out now", "A few days", "About a week"], bad:["Out now"] },
        { k:"pics", y:"photos", t:"Photo of the shelf or the label", short:"Supplies" }] }] }; },
    /* vendor: extra or detail work with before and after photos */
    detail: function(o){ return { key:"v_detail", title:"Detail work report", icon:"cam", blurb:o.blurb || "Monthly, quarterly or make-up work, with before and after photos", doneHead:"Detail work sent", done:"City Wide will check the photos and share them with the customer.",
      line:function(v){ return (v.work || []).join(", "); },
      sections:[{ t:"Work done", f:[
        { k:"work", y:"multi", t:"What did you do?", r:1, o:o.work },
        { k:"where", y:"text", t:"Which rooms or areas?", r:1 },
        { k:"notes", y:"area", t:"Anything City Wide should know" }] },
        { t:"Photos", f:[{ k:"before", y:"photos", t:"Before", min:1 }, { k:"after", y:"photos", t:"After", min:1 }] }] }; },
    /* customer: ask for something or report something */
    request: function(o){ return { key:"c_request", title:o.title || "Request or report something", icon:"msg", blurb:o.blurb || "Something missed, a spill, a repair or extra work", go:o.go, doneHead:"City Wide has it", done:"You can follow the status on your page. For something urgent, please call too.",
      line:function(v){ return v.kind + ": " + short(v.detail); },
      sections:[{ t:"What do you need?", f:[
        { k:"kind", y:"chips", t:"What is this about?", r:1, o:o.kinds, bad:o.bad },
        { k:"where", y:o.areas ? "multi" : "text", o:o.areas, t:"Where?", r:1, p:"Room or area" },
        { k:"detail", y:"area", t:"Tell us what you saw or need", r:1 },
        { k:"soon", y:"chips", t:"When does it need attention?", r:1, o:o.when || ["Today", "At the next cleaning", "This week", "No rush"], bad:["Today"] },
        { k:"pics", y:"photos", t:"Photos", short:"Request" }, 
        { k:"reach", y:"text", t:"Best phone or email to reach you" }] }] }; },
    /* customer: walk the building and mark each area */
    walk: function(o){ return { key:"c_walk", title:o.title || "Walkthrough checklist", icon:"walk", blurb:o.blurb || "Walk the building and mark each area good or needs work", doneHead:"Walkthrough sent", done:"City Wide will go over anything marked needs work and reply on your page.",
      intro:o.intro || "Mark the areas you looked at. Skip any you did not. A short note tells City Wide what to fix.",
      line:function(v, n){ return "Scored " + v.score + " of 10" + (n.length ? ". " + n.length + (n.length === 1 ? " area needs" : " areas need") + " work. " + n[0] : ". No area marked needs work"); },
      sections:[{ t:"Areas", f:[{ k:"areas", y:"rate", t:"How does each area look?", o:o.areas }] }].concat(o.more || [], [{ t:"Overall", f:[
        { k:"score", y:"score", t:"How would you score it?", r:1 }, { k:"like", y:"area", t:"What went well?" }, { k:"fix", y:"area", t:"What should change?" }, { k:"pics", y:"photos", t:"Photos", short:"Walkthrough" },
        { k:"call", y:"yn", t:"Would you like City Wide to call you?", bad:"y" }, { k:"reach", y:"text", t:"Best phone or email to reach you", if:{ k:"call", v:"y" } }] }]) }; },
    /* the top line on each side of a cleaning hub */
    lastClean: function(rep, mine, nice){ var n = rep.filter(function(e){ return e.form === "v_night" || e.form === "v_doors"; })[0]; return n ? (n.form === "v_doors" ? "Last door check: " : "Last checklist: ") + (n.site ? n.site + ", " : "") + nice(n.day) + ". " + String(n.line).split(". ")[0] + "." : ""; },
    visit: function(x){ return { t:x || "Arrival", f:[{ k:"in", y:"time", t:"Time you got there", r:1 }] }; },
    finish: function(extra, o){ o = o || {}; return [
      { k:"end", t:"Before you leave", tasks:(extra || []).concat(o.close || CLOSE) },
      { k:"wrap", t:"Report and photos", f:[
        { k:"odd", y:"yn", t:"Did you see any damage or anything unusual?", r:1, bad:"y" },
        { k:"oddtext", y:"area", t:"What did you see, and where?", r:1, if:{ k:"odd", v:"y" } },
        { k:"oddpics", y:"photos", t:"Photos of the damage", short:"Damage", min:1, if:{ k:"odd", v:"y" } },
        { k:"locked", y:"text", t:"Any room you could not get in, and why" },
        { k:"pics", y:"photos", t:"Photos of finished work", h:o.photoHint || "Restrooms, floors and the entry are the most useful.", min:o.min || 2, short:"Finished work" }].concat(o.wrap || [], [
        { k:"out", y:"time", t:"Time you left", r:1 },
        { k:"internal", y:"area", t:"Private note to City Wide", h:"The customer never sees this one." }]) }]; }
  };
})();
