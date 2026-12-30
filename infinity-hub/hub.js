/* Infinity Hospice Care hub. Tasks come from the nightly Jotform checklists the vendor already uses, for the Inpatient Unit and the Administration Office. */
(function(){
  var F = window.CHF, IPU = "Inpatient Unit", ADM = "Administration Office";
  window.HUB = { id:"infinity", name:"Infinity Hospice Care", short:"Infinity Hospice", word:"Infinity Hospice Care", sites:[IPU, ADM], siteWord:"Building",
    board:{ tab:"Checklist board", title:"Daily cleaning checklists", text:"One checklist per day for each building. Tap a time to read it and see the photos.", words:{ in:"Checklists in", missed:"No checklist", flag:"With something to read", none:"No checklist", blank:"no checklist on file", notes:"Notes and problems", quiet:"Nothing to read for this week.", day:"Date cleaned", who:"Cleaner" } },
    head:"Each cleaning, on the record", sub:"The cleaning checklist and photos for the Inpatient Unit and the Administration Office, with one place to tell City Wide what you need.",
    foot:"Cleaning services for Infinity Hospice Care", privacy:"No patient names, charts, screens or faces in any note or photo.",
    doors:{
      client:{ icon:"home", title:"Infinity Hospice staff", text:"Read each day's cleaning checklist, send a request, and mark a walkthrough.", go:"Open your page", head:"Your building, cleaned and checked", lead:"c_request", about:"c_request", theirs:"Checklists and reports", none:"No checklists yet.", stat:F.lastClean },
      vendor:{ icon:"check", title:"Cleaning team", text:"Fill in the checklist for each building, report problems, and read notes for tonight.", go:"Open the cleaning page", head:"Tonight's cleaning", lead:"v_night", theirs:"From Infinity Hospice", none:"No notes from the customer right now." } },
    forms:[
      { key:"v_night", title:"Nightly checklist", go:"Start the nightly checklist", icon:"check", blurb:"One for each building, every time you clean", intro:"Pick the building first. Answer each task Yes, No or Not needed. Your answers save as you go.", doneHead:"Checklist sent", done:"Thank you. City Wide has it.",
        sections:[ F.visit(),
          { k:"lobby", t:"Entry and lobbies", tasks:["Empty waste containers", "Damp wipe furniture and open surfaces", "Clean and disinfect drinking fountains", "Dust mop and wet mop hard floors", "Vacuum carpets and walk-off mats", "Clean fingerprints off entry glass"] },
          { k:"ext", t:"Outside", only:[IPU], tasks:["Walk the outside and pick up trash"], f:[{ k:"lot", y:"photos", t:"Photos of the lot and outside", min:1, short:"Outside" }] },
          { k:"nurse", t:"Nurses stations, offices and conference rooms", tasks:["Empty waste containers", "Damp dust open surfaces up to 30 inches", "Wipe away soda rings and spills", "Vacuum carpets", "Dust mop hard floors", "Wet mop where needed", "Spot clean glass"] },
          { k:"break", t:"Break rooms", tasks:["Empty waste containers", "Clean and disinfect sinks", "Wipe microwave outside", "Wipe refrigerator outside", "Clean counters and tabletops", "Low dust and straighten chairs", "Dust mop floors", "Wet mop where needed"] },
          { k:"hall", t:"Corridors", tasks:["Clean and disinfect drinking fountains", "Dust mop and wet mop hard floors", "Vacuum or spot clean carpets and mats"] },
          { k:"rest", t:"Restrooms", tasks:["Empty waste containers", "Clean mirrors", "Clean and disinfect sinks and countertops", "Clean and disinfect toilets and urinals", "Polish bright work", "Sweep, then wet mop with disinfectant", "Check and refill towels, tissue and soap"] },
          { k:"week", t:"Friday work", opt:1, due:"fri", ask:"Did you do any of the Friday work today?", dueText:"It is Friday. Did you do the weekly work?", tasks:["Dust the tops of cubicles", "Clean microwaves inside and out", "Restrooms: low dust and high dust", "Restrooms: clean dispensers", "Restrooms: fingerprints off doors, plates and handles", "All areas: high dust", "All areas: low dust chairs and small items", "Wet mop all tile"] },
          { k:"month", t:"Last Friday of the month", opt:1, due:"lastfri", ask:"Did you do any monthly work today?", dueText:"It is the last Friday of the month. Did you do the monthly work?", tasks:["Damp wipe restroom tile walls", "Clean and disinfect partitions", "Fingerprints off doors, frames and light switches"] }
        ].concat(F.finish([], { wrap:[] }), [{ k:"alarm", t:"Alarm", only:[ADM], f:[{ k:"alarm", y:"yn", t:"Did you set the alarm?", r:1, bad:"n" }, { k:"alarmpic", y:"photos", t:"Photo of the alarm panel showing it is set", h:"Do not include the code or the keypad while you type.", min:1, short:"Alarm set" }] }]) },
      F.problem(), F.supplies(),
      F.detail({ work:["Corners and edges detailed", "Ceiling vents dusted up to 12 feet", "Carpet corners edged", "Tile corners edged", "Upholstered chairs vacuumed", "Walls around trash cans, switches and counters cleaned", "Make-up work from a missed task"] }),
      F.request({ go:"Send a request to City Wide", kinds:["Something was missed", "Spill or urgent cleanup", "Restock supplies", "Extra or detail cleaning", "Repair or maintenance", "Something else"], bad:["Something was missed", "Spill or urgent cleanup"] }),
      F.walk({ areas:["Entry and lobby", "Nurses stations", "Offices and conference rooms", "Family and visitor areas", "Break rooms", "Corridors", "Restrooms", "Floors and corners", "Supplies stocked", "Outside and parking lot"] }),
      { key:"c_ready", title:"Heads up for tonight", icon:"cal", blurb:"A room in use, an area to skip or a schedule change", intro:"This goes straight to the cleaning team's page.", doneHead:"The cleaning team can see it", done:"It is on the cleaning team's page now, and City Wide has a copy.", line:function(v){ return (v.what || []).join(", ") + ": " + v.where; },
        sections:[{ t:"What should the cleaning team know?", f:[
          { k:"what", y:"multi", t:"Pick what fits", r:1, o:["Keep this area quiet", "Skip this area", "Clean this area first", "Event or visitors on site", "Building closed", "Different hours"] },
          { k:"where", y:"text", t:"Which area or room?", r:1, h:"Room numbers are fine. Please leave out names." },
          { k:"until", y:"date", t:"Last day this applies" }, { k:"detail", y:"area", t:"Anything else", h:"Please do not put alarm or door codes here." }] },
          { t:"Ready for cleaning", note:"A quick check that helps the team finish everything.", f:[{ k:"ready", y:"ticks", t:"Check what is true tonight", o:["Papers and personal items are off the counters", "Supply closet is unlocked or the team has a key", "Paper towels, tissue and soap are in stock"] }] }] }
    ] };
})();
