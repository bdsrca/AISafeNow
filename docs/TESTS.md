# SafeNOW 1.2.0 · Verification report

Tested in Debian Linux on an AMD EPYC 9V74 80-Core Processor, Node 24.22.3, Python 3.12, Playwright 1.62.0 and headed Chrome for Testing 151.0.7922.34 on isolated Xvfb. No real sign-in or live malicious site was used. The browser loaded the extracted production archive with a disposable profile. Separate test fixtures supply web responses. Optional permission tests used Chrome's native Deny and Allow controls via X11 input. Chrome for Testing ran on Linux. Windows testing is outstanding.

## Commands and results

The README lists setup and reproduction steps. npm ci, npm run lint, npm run typecheck, npm test (17 tests), packaging and the full browser suite via npm run qa:full passed. A clean npm ci rebuild matched [SHA256SUMS](../SHA256SUMS). unzip -t passed. See [unit output](unit-run.txt) and [browser output](browser-run.txt).

| Fixed sample group | Correct | Misses | False alerts or wrong actions | Failed samples |
|---|---:|---:|---:|---|
| Normal, including IDNs, short words, news and query strings | 124/124 | 0 | 0 warnings and 0 blocks | None |
| Imitations | 30/30 | 0 | 0 | None |
| Sensitive paths with plain, query and fragment variants | 21/21 | 0 | 0 | None |

The 1.0.0 test labels were frozen before adding new coverage. These synthetic tests do not establish real-world accuracy. The browser separately exercised a local 302 to the device path.

The performance test uses 2,000 synthetic brands, 200 warmups and 1,000 decisions. See [local results](browser-run.txt) and the matching GitHub Actions report for timings. These figures include automation overhead. Test fixtures never count as live threat data.

## Acceptance

| ID | Result | Evidence or remaining work |
|---|---|---|
| D01 | PASS | Manifest, CSP, offline behavior, native refusal and pre-request blocking |
| D02 | PASS | Pinned 1.0.2 in the same directory. Partial and full pauses, contact, exclusions, local blocks, legacy import and opt-in exceptions |
| D03 | PARTIAL | CA, US and both verified. Forced Chrome API rejection preserved both regions and enabled rules. Live regional list unavailable |
| D04 | PARTIAL | Live switching across seven pages in four languages, keyboard, return focus, Chrome zoom. NVDA pending |
| D05 | PASS | All 34 basic patterns and adjacent negatives exercised over loopback |
| D06 | PARTIAL | Source and intake tests passed. Production list BLOCKED pending source rights and keys |
| D07 | PASS | Node and Chrome share ephemeral P-256 vectors. Node negative tests cover altered, missing, invalid, expired, replay and rotation cases |
| D08 | PARTIAL | Actual independent dynamic IDs, pause, update and withdrawal tested in a separate fixture. End-to-end public list with every personal edit pending |
| D09 | PARTIAL | Interrupted update, storage failure, quota, expiry and recovery simulated. Real sleep across expiry pending |
| D10 | PARTIAL | Empty production list, update time and fallback checks. No live signed source |
| D11 | NOT RUN | No store installation or same-ID store upgrade |
| D12 | NOT RUN | No volunteer sessions. [Trial guide](TRIAL.md) |
| D13 | PASS | First day, duplicates, clock rollback, gaps and suspended state. No browsing history recorded |
| D14 | PARTIAL | Missing-region simulation, catalog and combined coverage checked. No production regional threat source |
| D15 | PASS | Seven extra patterns, default off, cancellation, opt-in, restart, regional and group intersection, disable, normal controls |
| D16 | PARTIAL | Four languages and 1,234-day synthetic display, narrow and desktop layouts. Canada-only fixture and real US and CA selections captured. Manual signoff pending |
| D17 | PASS | Each of three scenarios has 20 positive and 100 benign test URLs. Browser checks use four locales, verify guidance and no continue button, and check session storage for the query marker. |
| D18 | PASS | Same-folder upgrade from pinned 1.1.0. US region, Spanish, advanced blocking, paused bank group, personal lists and opt-outs preserved. |

## Release checks

The following results describe a local 1.2.0 run. [Hosted checks](https://github.com/bdsrca/AISafeNow/actions) have independent results. The internal ZIP is not a public release.

| ID | Result | Evidence |
|---|---|---|
| C01 | PASS | Exact permissions, entry points, CSP and resource allowlist in the ZIP |
| C02 | PASS | Source digest, schema, ownership, live groups, 34 matches |
| C03 | PASS | Native refusal and 34 ERR_BLOCKED_BY_CLIENT checks with adjacent successful requests |
| C04 | PASS | Native grant, pause, imitation, exit, normal pages and revocation |
| C05 | PASS | 1.0.0 same-directory upgrade plus ID migration tests |
| C06 | PASS | 175 original and 537 additional benign cases. No incorrect decisions on those sets |
| C07 | PASS | Real 31-second delayed response, restart, five tabs, wrong tab, Back and removal on navigation commit |
| C08 | PASS | Synthetic query and fragment absent from storage. Number hidden, excluded from export and cleared. Sanitized artifacts |
| C09 | PASS | Runtime request checks and offline help and settings. No commerce, remote code or analytics found |
| C10 | PARTIAL | Four-language screenshots, target bounds, keyboard focus, tool popup opened via Chrome API. Pixel comparison awaits human baseline approval |
| C11 | PASS | Raw timings retained in timings.json. Local p95 below 10 ms |
| C12 | NOT RUN | No release tag. Formal license, public wording, version links and baseline approval pending |

Rejected isolated fixtures for an extra permission, stale ZIP, disabled rule group, wrong version and missing screenshot. [How to reproduce](QA.md)

## New acceptance checks

| ID | Result | Evidence and limits |
|---|---|---|
| B01 | PASS | Same required and optional permission arrays, no origins, strict local CSP and no external HTTPS subresource attempts in the harness. |
| B02 | PASS | Closed welcome and denied access. After restart 34 top-level positives produced Chrome errors and zero loopback hits. 36 near misses loaded. Production ZIP installed in a temporary profile. |
| B03 | PASS | Chrome accepted 34 basic regular expressions and matched each exact rule ID. Seven underlying basic sets enabled across four categories. Pausing the bank group restored access while preserving a personal rule. |
| B04 | PASS | Verified fresh counts, empty and invalid settings states, paused group, native denial, grant and removal. Separate browser fixtures removed a declared group and forced initialization failure through an unknown paused ID. Both showed a fault with a repair link. Chrome may refuse to load a damaged file entirely. |
| B05 | PASS | Real unpacked 1.0.0 to 1.2.0 directory upgrade using seeded preferences. Retained language, contact, blocked and trusted addresses and TD opt-out. Unit tests covered all-off, merged, retired and new IDs and failed storage writes. |
| B06 | PASS | Original 175 samples retained. Additional fixed set of 537 normal URLs across 26 site families and individual controls. Zero hard blocks or strong alerts on this set. |
| B07 | PASS | 162 warnings and 468 normal cases in directory tests, including six normal and two positive cases per entry. All 36 sensitive paths and neighbors tested. Bilingual postal phrases, Chinese and French cues and shuffled government recommendations covered. |
| B08 | PARTIAL | Five tabs, foreground visibility, slow response, back, refresh, history, two windows, forced worker termination, withdrawal and 31-second expiry. The final browser navigation race and long sleep across a same-document event remain risks. |
| B09 | PARTIAL | Linux Chrome for Testing 121.0.6167.184 passed the [upgrade smoke run](minimum-run.txt). No Windows or stable consumer Chrome result is claimed. |
| B10 | PARTIAL | Linux screenshots at 1280×720 and 1366×768, 360×600 popup document, native 200% Chrome zoom on Settings, CSS 200% warning, Tab, Enter and Escape. The real toolbar popup opened and Chrome reported a POPUP context. Full visual contrast audit, manual popup review, NVDA and three voluntary usability sessions remain. |
| B11 | PARTIAL | Same-folder upgrade and settings export/import tested locally. No actual store ID, delivery trial or unpacked-to-store installation was used. |
| B12 | PASS | Clean clone, offline npm ci using a populated cache, lint, typecheck, tests, packaging, browser and migration suite, ZIP CRC and SHA-256 comparison. |

The additional normal set initially produced 15 false reminders when a private hosting suffix counted as a brand or a distant login term matched a news label. After excluding suffix tokens and requiring an adjacent cue, all 537 passed without relabeling. Chrome initially ignored larger structural expressions because of its memory limit. The smaller final template passed Chrome's regex checks and actual network tests. Versioning the worker file fixed stale worker code during an unpacked upgrade. Chrome 121 also lacks the local storage access-level method. Feature detection restored migration on that version. No content script or host permissions were added.

## Acceptance matrix

A pass describes the checks named here. Partial indicates a remaining manual or unmeasured condition.

| ID | Result | Evidence and remaining work |
|---|---|---|
| A01 | PASS | Close welcome without grant, 34 built-in rules and no personal blocks and no repeat after restart. |
| A02 | PASS | Native denial, subsequent grant, removal, no later pause and empty session. |
| A03 | PASS | Add while ungranted, restart, native block, no HTTP server hit. Removing the block restored access. |
| A04 | PASS | Sibling and subdomain of demo.example both reached the loopback server. |
| A05 | PASS | Production TD prefix on verify.example.org showed the warning, registered domain and official start without continuation. Unit test also covered a user-added DemoBank. A recognized suffix replaces .test so production keeps unknown suffixes quiet. |
| A06 | PASS | Path, query, short-token and international samples. Secret marker absent in local and session storage. |
| A07 | PASS | Trusted AnyDesk download still paused. Blog and embedded frame remained quiet. |
| A08 | PASS | Local 302 to Microsoft device path paused, generic login stayed quiet. No code entered. |
| A09 | PASS | Continue, refresh, independent tab during held navigation, real 31-second held response and expired pass. The next different host consumes pending state by design. |
| A10 | PASS | Rapid replacement, closed tab and simultaneous warning pages in different windows. A final race between getFrame and tabs.update remains possible. Window focus was not instrumented. |
| A11 | PASS | Exit, refresh, Back and stolen reference. Back triggered a new warning. The destination may load before it. |
| A12 | PASS | Browser restart persisted DNR. CDP terminated the extension worker, navigation woke it and produced a warning. |
| A13 | PASS | Offline help and settings changes, fictional hidden phone manually revealed. |
| A14 | PASS | Invalid name and credential rejection, unauthorized continue message and copied warning reference rejected. |
| A15 | PASS | Source, expiry, conflict, field, suffix, count and rights failures. Validation runs before replacing output. |
| A16 | PARTIAL | Four languages, Enter, cancel, 1280×720, widths 360 and 640, CSS zoom 200% on warning. Native zoom checked on Settings. Full focus order and screen-reader review remain. |
| A17 | PASS | Trusted personal host still blocked. Two confirmations removed data, active permission and dynamic rules. |
| A18 | PASS | Bundled page inspection and offline browser test. No external HTTPS subresource requests were observed. No donations, paywalls or remote SDK. No OS packet capture. |
| A19 | PARTIAL | Multi-level suffix, private suffix and legitimate brand cases passed. Short continuation deduplication now uses session storage. A history change after continuing stayed on the same page. Repeated same-document events across suspension need soak testing. |
| A20 | PARTIAL | ZIP allowlist, integrity, installed permissions, empty origins and native optional prompt verified. Store installation wording remains unverified. |

## Before public distribution

Repeat install, upgrade, refusal, revocation, full zoom and keyboard navigation on Windows 11 stable Chrome. Repeat the Linux Chrome 121 smoke checks on Windows. Test NVDA or another screen reader in both languages, including focus after editing and long IDN hosts. Recheck public endpoints from Canada. Exercise worker suspension during history changes and the ten-minute warning expiry. Compare the installed store prompts to the privacy policy. No store publication has been performed.

The product owner should invite at least three consenting adults unfamiliar with computers. Using fictional scenarios only, observe whether each can explain the reminder, leave, find the family number and distinguish self-arranged help. Record anonymous outcomes only. These sessions have not taken place.

## New reminders in 1.2

These are local fixtures. No real transfer, tax account or delivery is involved.

| Scenario | English | 简体中文 | Français | Español |
|---|---|---|---|---|
| Delivery | [View](en-parcel.png) | [View](zh-parcel.png) | [View](fr-parcel.png) | [View](es-parcel.png) |
| Tax | [View](en-tax.png) | [View](zh-tax.png) | [View](fr-tax.png) | [View](es-tax.png) |
| Transfer | [View](en-transfer.png) | [View](zh-transfer.png) | [View](fr-transfer.png) | [View](es-transfer.png) |

## Screenshots

[Default English settings](default-menu.png) · [简体中文](zh-menu-home.png) · [Français](fr-menu-home.png) · [Español](es-menu-home.png) · [Advanced](en-menu-advanced.png)

The four-digit counter is a test fixture. New installs start at the first confirmed day.

Each pair links to the first viewport and full page. The popup is rendered at a representative small window size. Popup images show the popup document at controlled dimensions. No real personal information was used.

| Screen | English | 简体中文 |
|---|---|---|
| welcome | [First](en-welcome-first.png) · [Full](en-welcome.png) | [First](zh-welcome-first.png) · [Full](zh-welcome.png) |
| popup | [First](en-popup-first.png) · [Full](en-popup.png) | [First](zh-popup-first.png) · [Full](zh-popup.png) |
| warning | [First](en-warning-first.png) · [Full](en-warning.png) | [First](zh-warning-first.png) · [Full](zh-warning.png) |
| remote | [First](en-remote-first.png) · [Full](en-remote.png) | [First](zh-remote-first.png) · [Full](zh-remote.png) |
| exit | [First](en-exit-first.png) · [Full](en-exit.png) | [First](zh-exit-first.png) · [Full](zh-exit.png) |
| settings | [First](en-settings-first.png) · [Full](en-settings.png) | [First](zh-settings-first.png) · [Full](zh-settings.png) |
| links | [First](en-links-first.png) · [Full](en-links.png) | [First](zh-links-first.png) · [Full](zh-links.png) |
| help | [First](en-help-first.png) · [Full](en-help.png) | [First](zh-help-first.png) · [Full](zh-help.png) |
| device sign-in | [First](en-device-first.png) · [Full](en-device.png) | [First](zh-device-first.png) · [Full](zh-device.png) |

[Offline help](offline-en-help.png) · [No active rules](empty.png) · [Fault](fault.png) · [Hidden phone](contact-hidden.png) · [320 px](en-popup-320.png) · [390 px](zh-popup-390.png)
