# BOXABL Hub

Client hub for BOXABL (5345 E North Belt Rd, North Las Vegas) and the security guards who patrol Factories 1, 2
and 3. Live at https://citywidelv.github.io/boxabl-hub/ . Same pattern as the Kens Hub, with its OWN Apps Script
project (CW Boxabl Hub Backend).

| Page | Who | Gate |
|---|---|---|
| `index.html` | everyone | any hub passcode |
| `board.html` | BOXABL staff (and City Wide) | BOXABL passcode (`BX_PASSCODE`) |
| `guard.html` | the guards | guard passcode (`BX_GUARD_PASSCODE`) |
| `review.html` | City Wide view (read only; settings tucked under a TJ-only fold) | team passcode (`BX_TEAM_PASSCODE`), this browser tab only |

The guards keep filing the three Jotform door reports (GPS and photo). `Boxabl.gs` reads them through the Jotform
API (script property `JF_API_KEY`) and builds the hour-by-hour patrol board: Mon to Fri 5:30 PM to 5 AM, Sat and Sun
5:30 AM to 5 AM (signed proposal Feb 2026). Storage: the "CW Boxabl Hub" sheet (Reports, Missed Hours, Config) and
Drive folder, created on first use by `bxSetup`.

Morning summary `bxDigestDaily` at 6 AM Pacific: one email to BOXABL (`client_to`, City Wide on `client_cc`) and one
to the guard vendor only (`vendor_to`, City Wide on `vendor_cc`). `Config!digest_live` starts FALSE (test mode,
everything to `test_to`).
