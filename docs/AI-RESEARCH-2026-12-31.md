# BlueWall: local AI research, 2026-12-31

**All candidates remain disabled and outside the extension runtime.** No change to Chrome permissions, navigation consent, user settings, signed-list publishing or runtime network destinations. The validated 1.7.0 release candidate remains on PR #19; this research is a separate branch.

## Executive results

| Candidate | Result | Normal proxy false alerts | Decision |
|---|---|---|---|
| V4 | 26/18,159 external label samples (0.14%) | 0/60,000 | reject low recall |
| V5 lexical + stacked trees | 134/18,159 same external samples (0.74%, 5.15×) | 1/60,000; one-sided 95% upper 0.00791% | research only |
| V6 suffix corroboration | 51/18,819 host-only external at 5 dev errors; strong within-source result but distribution shift | 1/60,000 at that cutoff | reject for cross-source generalization |
| V7 source-balanced ensemble | 8/436 previously excluded third-source labels (1.83%) at 1 dev false alert; 39/2,281 PhishDestroy in-source held-out labels | 1/60,000; 0/214 catalog | research only |
| V8 URL prototype | 26,524/26,841 internal positives but 71,806/71,806 external normal proxies flagged | catastrophic | reject; format/collection shortcuts |
| V9 normalized URL model | 4,839/27,782 UCI held-out positives (17.42%) vs host-only 1,688/27,782 (6.08%); path subset 3,048/8,815 (34.58%) vs 283/8,815 (3.21%) | 0/89,429 external normal domain proxies, 0/289 official hosts, 0/20,000 **synthetic** normal paths | promising path direction; no deployment |

V9 also detected only 1/23,804 of a separate host-only phishing feed (no real URL paths available), and 0/476 of the host-only Dragline sample at its strict cutoff. The one-development-error diagnostic cutoff reaches 6,491/27,782 internal UCI positives and 4,320/8,815 with paths, but is **not** chosen for production. The UCI legitimate subset has no non-root paths. The LegitPhish public data download returned HTTP 403 in the research environment, so no external realistic URL-path validation was completed. UCI lexical/model improvements may not transfer to field traffic; a model cannot infer a web page's visual/content deception from the address alone.

The V7 artifact is 535 KB of numeric data and is explicitly disabled. `node maintenance/check-model7.js` tests portable MurmurHash3, feature extraction and tree traversal against 10 Python-generated synthetic vectors. In the research environment score parity error was 0 and P95 across 10,000 synthetic labels was about 0.041 ms. This is a Node microbenchmark, not a Chrome navigation measurement.

## Research constraints and release gates

1. Use normalized registrable-domain groups, no exact/group leakage across fit, calibration and holdout. Exclude contradictory weak labels and official controls from fit. V9 normalizes root-path aliases and leading www/HTTP formatting; synthetic paths prevent a trivial path-presence shortcut but are not validation of actual paths.
2. Evaluate real full URL negatives including logins, billing, finance, government portals, online shopping, news, multilingual/long-tail sites and shared hosting. Calibrate once on distinct development groups. Require temporally later, different-provider, campaign/domain-separated holdouts and adequate independent negative group counts. Weak popular labels are not proof of legitimacy.
3. Target zero official-domain alerts and a one-sided 95% upper proxy false-alert bound below 0.01%, with at least 10% independent phishing recall (initial target, not a guarantee). Report by source and URL category. Do not tune on final holdout. Keep a public-domain/root veto. No model-driven automatic blocking; any qualified trial remains opt-in and warning only.
4. Feature extraction may use existing optional webNavigation addresses only, not content, credentials, query values, remote lookups, or browsing history uploads. Do not retain URLs or train on user data. No runtime download of models. Ship a reviewed numeric model only after JS parity, native Chromium p95 below 10 ms, memory, migration and false-positive tests pass.
5. No raw datasets, suspicious hosts or user URLs committed. Reports contain counts, source hashes, and numeric parameters only. Synthetic vectors are not navigation targets.

## Reproduction and attribution

Use frozen local input copies of the public feeds, never visit or resolve listed destinations. Inputs and digests are in `maintenance/ai-research/round*-report.json`. Run `python maintenance/evaluate175.py ...` through `evaluate179.py` with the argument order documented in each script; Python dependencies: NumPy, SciPy, scikit-learn; pinned project Node/tldts for PSL grouping. V6 accepts a government-label input argument for compatibility/provenance but does not use it in fitting. V8 is intentionally retained as a failed methodological control. The V7 portable evaluator is research-only and not imported by src/.

- Majestic Million, https://majestic.com/reports/majestic-million — CC BY 3.0; derived labels and host groups.
- PhishDestroy Primary Content, https://github.com/phishdestroy/destroylist, snapshot 5240b9fede9a207d439f921ef0e116560e535e13; Phishing.Database ACTIVE, https://github.com/Phishing-Database/Phishing.Database, snapshot 817823935883039e90f81730b8bf7dc49645466a. Existing MIT notices, see docs/NOTICE.txt. Upstream feeds can share reports.
- Dragline, https://github.com/spider-rs/dragline, snapshot 3a1dde7fc4b320b661e23c309030b5f2c181a3b8 — CC0-1.0; 483 eligible single-label hosts, group/conflict exclusions leave 436 V7 holdout labels.
- Prasad, A. & Chandra, S. (2024), PhiUSIIL Phishing URL (Website), UCI Machine Learning Repository, https://archive.ics.uci.edu/dataset/967/phiusil-phishing-url-dataset, DOI 10.1016/j.cose.2023.103545, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Only URL-derived structural features and target labels used; original page features omitted, URL formatting normalized, synthetic path controls added; no original URLs redistributed.
- Potpelwar, R., Kulkarni, U., Waghmare, J. (2025), LegitPhish Dataset, v2, DOI 10.17632/hx4m73v2sf.2, CC BY 4.0, https://data.mendeley.com/datasets/hx4m73v2sf/2. Not used in training or validation; retrieval blocked (HTTP 403). Next recommended independent URL dataset.

No changes made to pricing or donation policy.
