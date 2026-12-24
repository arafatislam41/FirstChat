# Beta readiness and roadmap

Beta 2 starts from 54e048f.

Run npm ci, npx playwright install chromium --no-shell, then npm run verify. The package script validates every ZIP entry and computes SHA-256. The browser test extracts that ZIP to a fresh directory, launches an isolated Chrome for Testing profile and intercepts web traffic. Only the synthetic fixture is served. The browser debugging flag is confined to the automated profile.

The Windows run passed 259 Node tests including virtual result restoration. Chrome for Testing 161 exercised the toolbar action, pausing, compact mode, settings persistence, stopping, route change, delayed and reversed search results, Jump now and a simulated history boundary. Two viewport sizes were used. Screenshots show synthetic data. See PERFORMANCE.md for scope.

Beta 2 also checks idle and repeated invocation, separate tools, partial counts, starting and cancelling a history scan, and importing 40 synthetic records in Statistics. Node tests cover sequential loading, delayed results, stalls, virtual lists, identity overlap, participant reconciliation, streaming JSON and safe report output. See PERFORMANCE.md for the separate million-record counter run.

## Audit follow-up

- FC-AUD-002, 003, 004, 005, 006, 007 and 018 — fixes tested on synthetic inputs. No assertion of live compatibility.
- FC-AUD-012 — bounded sampling and container reuse implemented. Browser profiling remains open.
- FC-AUD-019 — limited live testing on one user-selected encrypted Facebook Messages thread in desktop Chrome. Verified reload, page refresh, repeated toolbar action, live count against accessibility labels, pause, resume, stop and search-result navigation. The live scan accumulated records across multiple virtual windows. No independent reference export was used. Coverage of every keyword, the oldest message and the exact conversation total remains unverified. No live content or identifiers are included in these fixtures.
- FC-AUD-020 — recycled rows could lose a better date. Fixed by saving the offset and fingerprint, with regression coverage.
- FC-AUD-021 — minimized controls could not restore. Fixed Shadow DOM selector and exercised in Chrome.
- FC-AUD-022 — target mode could guess direction with no timestamps. Now stops.

## Remaining validation

Review bilingual status coverage, short threads, same-label ties, DOM replacement during suspension, multi-tab conflicts, restart recovery, long offline periods, CPU and heap soak. An unresolved keyword can stall until the operator retries or skips it. Skips reduce coverage. Virtual lists and ties can still obscure earlier records. Local progress is scoped to the route and plan. Clear it before changing accounts. Repeat live validation on other layouts with authorization before considering stable. No automatic stable release is configured.

## Media counting

Run `node tests/browser/media.js` for isolated Chrome cases covering photo albums, preview-only shares, Facebook and Instagram reels, sibling labels, nested records, late media, redrawn IDs and overlapping history windows. The synthetic page intercepts all requests. Offline tests also check repeated shares across numbered files. One message ID counts once, even with a caption, link and thumbnail. Different message IDs for the same share count separately. Missing IDs, incomplete markup and redirects can still prevent attribution or accurate classification.
