# Market Year

Static Thai and English price board. No sign-in, backend or market data API. The language choice is stored locally.

- The OR embedded board displays publisher-hosted information separately from the EPPO monthly chart.
- Do not publish private reports, holdings, or provider data without confirmed republication rights.
- Future observations should include date, report slot, asset ID, value, unit, source timestamp and source URL. Use (date, slot, asset ID) for idempotent updates. Never use zero for missing prices.

## Official fuel data
- The official view uses the EPPO Open Data Common dataset linked on the page. It reproduces selected `WT.AVG` observations for Bangkok in THB/L, grouped by calendar year and month, not daily or OR-specific readings. The bundled source extract includes January 2025 through September 2026; missing months are not estimated. The OR board is hosted by the publisher.
- To refresh: download the CSV from the linked EPPO resource, then run `python scripts/import-eppo.py path/to/dataset_11_58.csv 2025 2026` into a temporary file. Compare the date range and sample points to the source before replacing `data/eppo-fuel-monthly.json`. No scheduled imports by default.
- The public dashboard contains no synthetic data. Gold and US equity prices are linked to their publishers; no daily local series is represented without a verified source and publication rights.

## Calendar UI
The repository retains an adapted, MIT-licensed shadcn/ui Calendar via React DayPicker; upstream attribution is in `frontend/calendar.jsx` and `LICENSE-shadcn.txt`. The calendar is not mounted until a verified daily series is available. No package installation is needed to view the website.

To rebuild the checked-in calendar after editing its source, run `npm ci` in `frontend/`, then `node_modules/.bin/esbuild calendar.jsx --bundle --minify --outfile=../assets/calendar-v1.js`. Serve the repository root over HTTP for local viewing.

Run `node test.mjs` for source data regression tests, and `node browser-test.mjs` with Chrome installed for the browser checks at 390px and 1280px.
