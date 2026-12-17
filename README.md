# Market Year

Static Thai dashboard demo. No sign-in, market data API, backend dependency, private data, or real financial quotes.

- Example historical series: `data/<Gregorian year>/{gold,fuel,stocks}.json`.
- The OR embedded board displays publisher-hosted information separately from the synthetic charts.
- Do not publish private reports, holdings, or provider data without confirmed republication rights.
- Future observations should include date, report slot, asset ID, value, unit, source timestamp and source URL. Use (date, slot, asset ID) for idempotent updates. Never use zero for missing prices.
