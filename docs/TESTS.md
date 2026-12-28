# SafeNOW 1.0.1 · Verification report

Tested in Debian Linux on an AMD EPYC 9V74 80-Core Processor, Node 24.22.3, Python 3.12, Playwright 1.62.0 and headed Chrome for Testing 151.0.7922.34 on isolated Xvfb. No real sign-in or live malicious site was used. The browser loaded the extracted production archive with a disposable profile. Separate test fixtures supply web responses. Optional permission tests used Chrome's native Deny and Allow controls via X11 input. The installed system browser was managed and did not allow unpacked extensions.

## Commands and results

The README lists setup and reproduction steps. npm ci, npm run lint, npm run typecheck, npm test (10 tests), npm run build, npm run package and npm run test:e2e passed. A clean npm ci rebuild matched [SHA256SUMS](../SHA256SUMS). unzip -t passed. See [unit output](unit-run.txt) and [browser output](browser-run.txt).

| Fixed sample group | Correct | Misses | False alerts or wrong actions | Failed samples |
|---|---:|---:|---:|---|
| Normal, including IDNs, short words, news and query strings | 124/124 | 0 | 0 warnings and 0 blocks | None |
| Imitations | 30/30 | 0 | 0 | None |
| Sensitive paths with plain, query and fragment variants | 21/21 | 0 | 0 | None |

The 1.0.0 test labels were frozen before adding new coverage. These synthetic tests do not establish real-world accuracy. The browser separately exercised a local 302 to the device path.

For 2,000 synthetic brands, 200 warmups and 1,000 local decisions, Node p95 was 1.013 ms. Chrome 151 launch to worker took 505 ms at first install and 470 ms on restart. The six timed navigations took [367, 263, 269, 314, 236, 247] ms from the automated navigation call to a visible hostname. Median 266 ms and nearest-rank p95 367 ms include automation. Four warnings became visible in 1073 ms while a fifth request remained pending. All five were visible by 1431 ms after start. This small set is not a field benchmark.

## New acceptance checks

| ID | Result | Evidence and limits |
|---|---|---|
| B01 | Pass | Same required and optional permission arrays, no origins, strict local CSP and no external HTTPS subresource attempts in the harness. |
| B02 | Pass | Closed welcome and denied access. After restart three top-level positives produced Chrome errors and zero loopback hits. Three near misses loaded. Production ZIP installed in a temporary profile. |
| B03 | Pass | Chrome accepted eight regular expressions and matched each exact rule ID. All three sets enabled. Pausing the bank group restored access while preserving a personal rule. |
| B04 | Partial | Verified fresh counts, paused group, native denial, grant and removal. Missing-resource and worker initialization failures were not fully exercised in Chrome. |
| B05 | Pass | Real unpacked 1.0.0 to 1.0.1 directory upgrade using seeded preferences. Retained language, size, contact, blocked and trusted addresses and TD opt-out. Unit tests covered all-off, merged, retired and new IDs and failed storage writes. |
| B06 | Pass | Original 175 samples retained. Additional fixed set of 537 normal URLs across 26 site families and individual controls. Zero hard blocks or strong alerts on this set. |
| B07 | Pass | 70 warnings and 192 normal cases in directory tests, including six normal and two positive cases per entry. All 22 sensitive paths and neighbors tested. Bilingual postal phrases, Chinese and French cues and shuffled government recommendations covered. |
| B08 | Pass with limits | Five tabs, foreground visibility, slow response, back, refresh, history, two windows, forced worker termination, withdrawal and 31-second expiry. The final browser navigation race and long sleep across a same-document event remain risks. |
| B09 | Pending Windows | Linux Chrome for Testing 121.0.6167.184 passed the [upgrade smoke run](minimum-run.txt). No Windows or stable consumer Chrome result is claimed. |
| B10 | Partial | Linux screenshots at 1280×720 and 1366×768, 360×600 popup document, large text, native 200% Chrome zoom on Settings, CSS 200% warning, Tab, Enter and Escape. Full visual contrast audit, native toolbar popup, NVDA and three voluntary usability sessions remain. |
| B11 | Pending store | Same-folder upgrade and settings export/import tested locally. No actual store ID, delivery trial or unpacked-to-store installation was used. |
| B12 | Pass | Clean clone, offline npm ci using a populated cache, lint, typecheck, tests, packaging, browser and migration suite, ZIP CRC and SHA-256 comparison. |

The additional normal set initially produced 15 false reminders when a private hosting suffix counted as a brand or a distant login term matched a news label. After excluding suffix tokens and requiring an adjacent cue, all 537 passed without relabeling. Chrome initially ignored larger structural expressions because of its memory limit. The smaller final template passed Chrome's regex checks and actual network tests. Versioning the worker file fixed stale worker code during an unpacked upgrade. Chrome 121 also lacks the local storage access-level method. Feature detection restored migration on that version. No content script or host permissions were added.

## Acceptance matrix

A pass describes the checks named here. Partial indicates a remaining manual or unmeasured condition.

| ID | Result | Evidence and remaining work |
|---|---|---|
| A01 | Pass | Close welcome without grant, eight built-in rules and no personal blocks and no repeat after restart. |
| A02 | Pass | Native denial, subsequent grant, removal, no later pause and empty session. |
| A03 | Pass | Add while ungranted, restart, native block, no HTTP server hit. Removing the block restored access. |
| A04 | Pass | Sibling and subdomain of demo.example both reached the loopback server. |
| A05 | Pass | Production TD prefix on verify.example.org showed the warning, registered domain and official start without continuation. Unit test also covered a user-added DemoBank. A recognized suffix replaces .test so production keeps unknown suffixes quiet. |
| A06 | Pass | Path, query, short-token and international samples. Secret marker absent in local and session storage. |
| A07 | Pass | Trusted AnyDesk download still paused. Blog and embedded frame remained quiet. |
| A08 | Pass | Local 302 to Microsoft device path paused, generic login stayed quiet. No code entered. |
| A09 | Pass | Continue, refresh, independent tab during held navigation, real 31-second held response and expired pass. The next different host consumes pending state by design. |
| A10 | Pass | Rapid replacement, closed tab and simultaneous warning pages in different windows. A final race between getFrame and tabs.update remains possible. Window focus was not instrumented. |
| A11 | Pass | Exit, refresh, Back and stolen reference. Back triggered a new warning. The destination may load before it. |
| A12 | Pass | Browser restart persisted DNR. CDP terminated the extension worker, navigation woke it and produced a warning. |
| A13 | Pass | Offline large-text help and settings changes, fictional hidden phone manually revealed. |
| A14 | Pass | Invalid name and credential rejection, unauthorized continue message and copied warning reference rejected. |
| A15 | Pass | Source, expiry, conflict, field, suffix, count and rights failures. Validation runs before replacing output. |
| A16 | Partial | Both languages, large mode, Enter, cancel, 1280×720, widths 360 and 640, CSS zoom 200% on warning. Native zoom checked on Settings. Full focus order and screen-reader review remain. |
| A17 | Pass | Trusted personal host still blocked. Two confirmations removed data, active permission and dynamic rules. |
| A18 | Pass | Bundled page inspection and offline browser test. No external HTTPS subresource requests were observed. No donations, paywalls or remote SDK. No OS packet capture. |
| A19 | Partial | Multi-level suffix, private suffix and legitimate brand cases passed. Short continuation deduplication now uses session storage. A history change after continuing stayed on the same page. Repeated same-document events across suspension need soak testing. |
| A20 | Partial | ZIP allowlist, integrity, installed permissions, empty origins and native optional prompt verified. Store installation wording remains unverified. |

## Before public distribution

Repeat install, upgrade, refusal, revocation, full zoom and keyboard navigation on Windows 11 stable Chrome. Repeat the Linux Chrome 121 smoke checks on Windows. Test NVDA or another screen reader in both languages, including focus after editing and long IDN hosts. Recheck public endpoints from Canada. Exercise worker suspension during history changes and the ten-minute warning expiry. Compare the installed store prompts to the privacy policy. No store publication has been performed.

The product owner should invite at least three consenting adults unfamiliar with computers. Using fictional scenarios only, observe whether each can explain the reminder, leave, find the family number and distinguish self-arranged help. Record anonymous outcomes only. These sessions have not taken place.

## Screenshots

Each pair links to the first viewport and full page. The popup is rendered at a representative small window size. Help uses large text. No real personal information was used.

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
