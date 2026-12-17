# Market Year

Static Thai dashboard demo. No sign-in, market data API, backend dependency, private data, or real financial quotes.

- Example historical series: `data/<Gregorian year>/{gold,fuel,stocks}.json`.
- The OR embedded board displays publisher-hosted information separately from the synthetic charts.
- Do not publish private reports, holdings, or provider data without confirmed republication rights.
- Future observations should include date, report slot, asset ID, value, unit, source timestamp and source URL. Use (date, slot, asset ID) for idempotent updates. Never use zero for missing prices.

## Calendar UI
The dashboard uses an adapted, MIT-licensed shadcn/ui Calendar via React DayPicker; upstream attribution is in `frontend/calendar.jsx` and `LICENSE-shadcn.txt`. The deployed bundle is checked in for direct GitHub Pages publishing. No package installation is needed to view the website.

Run `node test.mjs` for data and calendar regression tests, and `node browser-test.mjs` with Chrome installed for the browser checks at 390px and 1280px.
