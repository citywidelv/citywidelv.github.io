# City Wide client hubs, shared code

One hub per client at `citywidelv.github.io/{client}-hub/`: infinity, stile, cancer-centers, fox5, amplus.

- `ch.js` views, forms, photos, City Wide review. `ch.css` styles. `forms.js` forms used by more than one client.
- `../{client}-hub/hub.js` words, buildings and forms for that client. `index.html` sets its colors. `review.html` opens the City Wide view.
- `ClientHubs.gs` archive of the backend module. It runs inside the CW Boxabl Hub Backend Apps Script project (kinds start with `ch_`, routed at the top of `doPost`).
- Each client has its own Google Sheet, Drive folder and two passcodes. City Wide staff see the passcodes on the hub's Settings tab. No passcode is in this repo.
- A device already unlocked for the Ops Hub opens these hubs as City Wide without typing the passcode again (TJ is fine with that, 12/30/2026). Everyone else types a passcode, and the server decides what each side can read.
- The hubs never send email on their own (TJ, 12/30/2026). The one email is City Wide view > Send an update, sent when a person taps Send, and logged on the Sent tab of that Sheet. `chSetup` makes one trigger, `chTick`, which only reads Jotform.
- A hub with `board` in its `hub.js` and in `CH_HUBS` shows a week of reports by shift (Fox 5). The customer sees shared reports only, unless Settings > Sharing reports is set to show every report right away.
- Infinity, Stile and Amplus use the same board for cleaning checklists (`quiet: true`). `words` in `hub.js` sets the labels. Those customers see every checklist right away (Settings > Sharing reports), but are never told one is missing. Problem and supply reports still wait for City Wide.
- The Stile checklist holds only what the signed scope covers. Do not add to it from complaints.
- Change the `?v=` stamp in each `index.html` after editing a shared file.
