# Beta readiness and roadmap

Development baseline ac8afe9. Implementation cefb272. Use git log -1 for the current documentation and CI revision.

Run npm ci, npx playwright install chromium --no-shell, then npm run verify. The package script validates every ZIP entry and computes SHA-256. The browser test extracts that ZIP to a fresh directory, launches an isolated Chrome for Testing profile and intercepts web traffic. Only the synthetic fixture is served. The browser debugging flag is confined to the automated profile.

The Windows run passed 215 Node tests including virtual result restoration. Chrome for Testing 161 exercised the toolbar action, pausing, compact mode, settings persistence, stopping, route change, delayed and reversed search results, Jump now and a simulated history boundary. Two viewport sizes were used. Screenshots show synthetic data. See PERFORMANCE.md for scope.

## Audit follow-up

- FC-AUD-002, 003, 004, 005, 006, 007 and 018 — fixes tested on synthetic inputs. No assertion of live compatibility.
- FC-AUD-012 — bounded sampling and container reuse implemented. Browser profiling remains open.
- FC-AUD-019 — live work excluded from this beta by scope.
- FC-AUD-020 — recycled rows could lose a better date. Fixed by saving the offset and fingerprint, with regression coverage.
- FC-AUD-021 — minimized controls could not restore. Fixed Shadow DOM selector and exercised in Chrome.
- FC-AUD-022 — target mode could guess direction with no timestamps. Now stops.

## Remaining validation

Review bilingual status coverage, short threads, same-label ties, DOM replacement during suspension, multi-tab conflicts, restart recovery, long offline periods, CPU and heap soak. Search samples are bounded and cannot prove exhaustion. One best row per query may miss an older exact match. A full plan may exceed the 22 minute search budget. Navigation has a 25 minute total budget and 5000 scroll passes. Local progress uses one record per route. Clear it before changing accounts. Verify real one-click behavior and history results with explicit authorization before considering stable. No automatic stable release is configured.
