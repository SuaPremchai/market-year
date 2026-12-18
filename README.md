# Market Year

Static Thai and English price board. No sign-in, backend or market data API. The language choice is stored locally.

- The OR embedded board displays publisher-hosted information separately from the EPPO monthly chart.
- Do not publish private reports, holdings, or provider data without confirmed republication rights.
- Future observations should include date, report slot, asset ID, value, unit, source timestamp and source URL. Use (date, slot, asset ID) for idempotent updates. Never use zero for missing prices.

## Daily view
The first view is an attributed, fixed morning snapshot, not a live quote or a chart series. Each asset has its own report time and prior-date comparison; gold announcement and fuel effective time remain separate. The first entry is 17 Dec 2026, 09:30 ICT. It contains individual publicly reported facts only; no publishing service, provider API or automated extraction was added.

### Day-over-day comparison
The daily board compares each quote with the closing price on the previous Bangkok calendar day. The [Gold Traders Association archive](https://sideb.goldtraders.or.th/TaxArchiveList.aspx) lists 16 Dec 2026 announcement 15 at THB 58,900 / 59,100 per baht-weight. The [OR Bangkok-area retail history](https://www.pttor.com/news/oil-price) shows that the prices effective 12 Dec 2026 at 05:00 ICT still applied on 16 and 17 Dec. Neither the first intraday announcement nor the previous monthly average is used as the reference.

For each asset snapshot, set `snapshot-gold-date` or `snapshot-fuel-date` and the matching article’s `data-previous-date` to the prior ISO date and `data-previous` on each price to its verified close (plain decimal, no grouping). Remove the attribute for any unavailable price. If the date is stale or a price is unavailable, the board omits that comparison. The displayed price in `.quote` supplies both the calculator and the daily comparison.

On phones the daily prices fill the initial viewport. Follow the link below them to reach the monthly section. Motion follows the device's reduced motion preference. The system appearance applies until the user chooses a theme.

## Official fuel data
- The official view uses the EPPO Open Data Common dataset linked on the page. It reproduces selected `WT.AVG` observations for Bangkok in THB/L, grouped by calendar year and month, not daily or OR-specific readings. The bundled source extract includes January 2025 through September 2026; missing months are not estimated. The OR board is hosted by the publisher.
- To refresh: download the CSV from the linked EPPO resource, then run `python scripts/import-eppo.py path/to/dataset_11_58.csv 2025 2026` into a temporary file. Compare the date range and sample points to the source before replacing `data/eppo-fuel-monthly.json`. No scheduled imports by default.
- The public dashboard contains no synthetic data. US equity prices link out to the publisher. The daily snapshot and monthly EPPO data are kept separate.

## Calendar UI
The repository retains an adapted, MIT-licensed shadcn/ui Calendar via React DayPicker; upstream attribution is in `frontend/calendar.jsx` and `LICENSE-shadcn.txt`. The calendar is not mounted until a verified daily series is available. No package installation is needed to view the website.

To rebuild the checked-in calendar after editing its source, run `npm ci` in `frontend/`, then `node_modules/.bin/esbuild calendar.jsx --bundle --minify --outfile=../assets/calendar-v1.js`. Serve the repository root over HTTP for local viewing.

Run `node test.mjs` for source data regression tests, and `node browser-test.mjs` with Chrome installed for the browser checks at 390px and 1280px.

## Board controls and upkeep

- Choose a grade and year. Tap the chart or use the arrow keys to move between months. A dashed second line compares the other year. The grade list follows the selected month. A blank month has no quoted price or calculated change.
- Changes use adjacent EPPO months at source precision, including December to January when available. The table and CSV retain the source observations for the selected grade and year. The hatching marks gaps in the selected year.
- The calculator reads the static daily prices directly. Enter litres or a budget in THB for fuel, or a weight in baht for gold. Calculations exclude local tax and fees. Only language and appearance are stored locally.
- When replacing a daily snapshot, update the affected card only: quote values, source links, the card’s report and source ISO timestamps and the gold announcement number (`data-issue`) in `index.html`. Keep the Thai fallback text in sync and never relabel the other card. The first separate fuel verification on 18 Dec at 08:14 ICT confirmed unchanged source prices; gold remains the 17 Dec morning snapshot until a new quote can be published. Full source archives are linked, not copied into daily history without permission. The board formats timestamps in Bangkok time in both languages. Update the expected snapshot and calculator checks in `browser-test.mjs` to match the verified figures.
- Inter (Latin) and IBM Plex Sans Thai (Thai) are served from `assets/fonts`. The WOFF2 subsets come from Fontsource and the OFL licenses are in `licenses/`.

## Automatic OR daily fuel snapshot

`scripts/refresh-or.py` requests the [official OR public XML service](https://www.pttor.com/news/oil-price) for current Bangkok-area fuel and the prior calendar day, using Python's standard library only. It validates price units, product mapping and effective timestamps; if the prior lookup fails, the comparison is unknown, not zero. The monthly EPPO dataset remains separate.

The `Refresh OR fuel prices` GitHub Actions workflow runs on the standard public-repo Ubuntu runner at 05:05 ICT, with a 05:25 retry if a complete observation was not published, and runs on main changes to its own collector/workflow or a manual dispatch. Scheduled runs may be delayed by GitHub. It writes **only** `data/or-fuel-current.json` on the separate `market-data` branch, never main; no credentials are in the website. Pages loads that JSON with a short cache-busting query. OR itself does not allow cross-origin SOAP from Pages; there is no additional infrastructure. The card preserves verified saved values and explicit stale/failure status if the data branch cannot be reached. The gold card continues to use its own independent static snapshot, and calculator updates use the currently displayed fuel price.

No bulk historical OR archive is replicated here; the publisher's historical page is linked and the fetch compares only the prior date. `python3 scripts/test-or.py` runs offline regression checks, while a manual `python3 scripts/refresh-or.py` makes actual read-only API requests.


### หุ้นสหรัฐฯ · Watchlist
- MU / ANT เป็นรายการเริ่มต้น เพิ่มหรือลบดาวได้สูงสุด 15 หุ้น (NASDAQ, NYSE, AMEX) และเลือกดูกราฟทีละตัว รายการและตัวที่เลือกเก็บใน localStorage ของเบราว์เซอร์เท่านั้น
- ใช้ [TradingView official widgets](https://www.tradingview.com/widget/) แบบฟรี พร้อม branding, ticker tape และ symbol overview. โหลดเมื่อเลื่อนเข้าหาส่วนหุ้น ไม่มี API key หรือการเก็บราคาหุ้นดิบใน repo.
- [ข้อมูลหุ้นสหรัฐฯ ใน widget](https://www.tradingview.com/widget-docs/markets/north-america/) มาจาก Cboe One แบบ delayed; กราฟย้อนหลังขึ้นกับผู้ให้บริการและประวัติตั้งแต่เข้าตลาด ไม่ใช่ข้อมูลจากกราฟน้ำมันรายเดือน.
- CI ทดสอบการเพิ่ม/ลบ เลือกหุ้น ขีดจำกัด 15 ธีม ภาษา และ config ของ widget แบบ offline โดยไม่สร้างราคาจำลองในเว็บจริง.

- ลากปุ่มหกจุดเพื่อเรียงลำดับหุ้นบนจอสัมผัส/เมาส์ หรือใช้ลูกศรและ Home/End เมื่อโฟกัสปุ่มจัดลำดับ ลำดับถูกบันทึกในเครื่องและ ticker tape เรียงตามรายการใหม่โดยไม่เปลี่ยนหุ้นที่กำลังเปิดกราฟ.

- Watchlist ใช้ localStorage และลิงก์ที่เข้ารหัสรายชื่อหุ้น/ลำดับ/ตัวที่เลือกเท่านั้น (ไม่มีราคา ข้อมูลเข้าสู่ระบบ หรือข้อมูลบัญชี). ปุ่มคัดลอกลิงก์รายการสำหรับบุ๊กมาร์กหรือคืนค่าบนเครื่องอื่น; หาก iOS เปิดใน webview ใหม่ที่ล้างข้อมูล ให้เปิดลิงก์สำรองที่บันทึกไว้. ไม่มีระบบ sync ข้ามเครื่องอัตโนมัติ.


### Live gold bars (GoldPrice88)
Browser displays the newest published Thai 96.5% bar quote from the documented public [current JSON](https://goldprice88.com/api/v1/gold/current) with attribution to GoldPrice88 and canonical daily record; prior calendar-day close only from matching [daily JSON](https://goldprice88.com/api/v1/gold/daily?date=2026-12-17). The [data catalog](https://goldprice88.com/ข้อมูลราคาทอง) describes public reference data and attribution. The app does not scrape GTA, store the provider dataset in Git, or mirror a history feed. No signup/API key. Confirmed current #8 on 18 Dec matched GTA official. Fetch on open and every five minutes while visible; missing or old quotes explicitly dated, no guessed comparisons. If either API fails, retain dated saved snapshot or omit prior comparison as appropriate. Oil and stock updates are independent.


### Market · Home Screen
Home Screen name is **Market**. The same vector mark is used in the existing Market Year header and browser favicon; 180px Apple touch icon and 192/512px manifest PNG assets are full-bleed. The relative start URL and scope preserve GitHub Pages deployment. No service worker is added, so live data is not accidentally cached. If iOS keeps an existing old Home Screen icon, save the Watchlist backup link before adding the website again in Safari. Do not delete the old shortcut until the new one works.

If installing into a new isolated Home Screen app, use **Restore from backup link** and paste the previously saved Market Year link to recover the watchlist directly in the new app without login or migration access.


### TradingView recovery on mobile
Symbol Overview uses an explicit 400px frame height (no percentage flex height). Intersection loading has a one-shot timed fallback and the Home Screen resume path can retry once after an error. The chart always offers reload and a direct TradingView link; loading/timeout/error messages do not assert that cross-origin data is available. No storage or tracking settings changed.
