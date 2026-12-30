# City Wide client hubs, shared code

One hub per client at `citywidelv.github.io/{client}-hub/`: infinity, stile, cancer-centers, fox5, amplus.

- `ch.js` views, forms, photos, City Wide review. `ch.css` styles. `forms.js` forms used by more than one client.
- `../{client}-hub/hub.js` words, buildings and forms for that client. `index.html` sets its colors. `review.html` opens the City Wide view.
- `ClientHubs.gs` archive of the backend module. It runs inside the CW Boxabl Hub Backend Apps Script project (kinds start with `ch_`, routed at the top of `doPost`).
- Each client has its own Google Sheet, Drive folder and two passcodes. City Wide staff see the passcodes on the hub's Settings tab. No passcode is in this repo.
- Emails go only to the test address until Live emails is turned on in that hub's Settings.
- Change the `?v=` stamp in each `index.html` after editing a shared file.
