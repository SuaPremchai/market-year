# Market Year

Static Thai and English price board. No sign-in, backend or market data API. The language choice is stored locally.

- The OR embedded board displays publisher-hosted information separately from the EPPO monthly chart.
- Do not publish private reports, holdings, or provider data without confirmed republication rights.
- Future observations should include date, report slot, asset ID, value, unit, source timestamp and source URL. Use (date, slot, asset ID) for idempotent updates. Never use zero for missing prices.

## Daily view
The first view is an attributed, fixed morning snapshot, not a live quote or a chart series. The report time, gold announcement time and fuel effective time are separate. The first entry is 17 Dec 2026, 09:30 ICT. It contains individual publicly reported facts only; no publishing service, provider API or automated extraction was added.

## Official fuel data
- The official view uses the EPPO Open Data Common dataset linked on the page. It reproduces selected `WT.AVG` observations for Bangkok in THB/L, grouped by calendar year and month, not daily or OR-specific readings. The bundled source extract includes January 2025 through September 2026; missing months are not estimated. The OR board is hosted by the publisher.
- To refresh: download the CSV from the linked EPPO resource, then run `python scripts/import-eppo.py path/to/dataset_11_58.csv 2025 2026` into a temporary file. Compare the date range and sample points to the source before replacing `data/eppo-fuel-monthly.json`. No scheduled imports by default.
- The public dashboard contains no synthetic data. US equity prices link out to the publisher. The daily snapshot and monthly EPPO data are kept separate.

## Calendar UI
The repository retains an adapted, MIT-licensed shadcn/ui Calendar via React DayPicker; upstream attribution is in `frontend/calendar.jsx` and `LICENSE-shadcn.txt`. The calendar is not mounted until a verified daily series is available. No package installation is needed to view the website.

To rebuild the checked-in calendar after editing its source, run `npm ci` in `frontend/`, then `node_modules/.bin/esbuild calendar.jsx --bundle --minify --outfile=../assets/calendar-v1.js`. Serve the repository root over HTTP for local viewing.

Run `node test.mjs` for source data regression tests, and `node browser-test.mjs` with Chrome installed for the browser checks at 390px and 1280px.
