# P0 verification · SafeNOW 1.0.0

Tested in Debian Linux on an AMD EPYC 9V74 80-Core Processor, Node 24.22.3, Python 3.12, Playwright 1.62.0 and headed Chrome for Testing 151.0.7922.34 on isolated Xvfb. No real sign-in or live malicious site was used. The browser loaded the extracted production archive with a disposable profile. Separate test fixtures supply web responses. Optional permission tests used Chrome's native Deny and Allow controls via X11 input. The installed system browser was managed and did not allow unpacked extensions.

## Commands and results

The README lists setup and reproduction steps. npm ci, npm run lint, npm run typecheck, npm test (6 tests), npm run build, npm run package and npm run test:e2e passed. A clean npm ci rebuild matched [SHA256SUMS](../SHA256SUMS). unzip -t passed. See [unit output](unit-run.txt) and [browser output](browser-run.txt).

| Fixed sample group | Correct | Misses | False alerts or wrong actions | Failed samples |
|---|---:|---:|---:|---|
| Normal, including IDNs, short words, news and query strings | 124/124 | 0 | 0 warnings and 0 blocks | None |
| Imitations | 30/30 | 0 | 0 | None |
| Sensitive paths with plain, query and fragment variants | 21/21 | 0 | 0 | None |

The initial negative set included a full Microsoft login hostname used as bait on an unrelated domain. It was reassigned to the deceptive group to match the decision table. These synthetic tests do not establish real-world accuracy. The browser separately exercised a local 302 to the device path.

For 2,000 synthetic brands, 200 warmups and 1,000 local nonmatching URLs, Node p95 was 0.263 ms on the clean run (target ≤10 ms). Browser launch to observed worker took 788 ms on first install and 421 ms on restart. Six fixture navigations to a visible hostname took 246, 214, 246, 293, 304 and 356 ms including browser automation overhead. The first followed forced worker termination. These are fixture measurements, not production telemetry or isolated worker CPU times.

## Acceptance matrix

A pass describes the checks named here. Partial indicates a remaining manual or unmeasured condition.

| ID | Result | Evidence and remaining work |
|---|---|---|
| A01 | Pass | Close welcome without grant, empty status and no repeat after restart. |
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
| A16 | Partial | Both languages, large mode, Enter, cancel, 1280×720, widths 360 and 640, CSS zoom 200% on warning. Native browser zoom, focus order and screen-reader review remain. |
| A17 | Pass | Trusted personal host still blocked. Two confirmations removed data, active permission and dynamic rules. |
| A18 | Pass | Bundled page inspection and offline browser test. No external HTTPS subresource requests were observed. No donations, paywalls or remote SDK. No OS packet capture. |
| A19 | Partial | Multi-level suffix, private suffix and legitimate brand cases passed. In-memory duplicate suppression is scoped to a live worker. Repeated same-document events across suspension need soak testing. |
| A20 | Partial | ZIP allowlist, integrity, installed permissions, empty origins and native optional prompt verified. Store installation wording remains unverified. |

## Before public distribution

Repeat install, upgrade, refusal, revocation, full zoom and keyboard navigation on Windows 11 stable Chrome. Check the minimum Chrome 121 build separately. Test NVDA or another screen reader in both languages, including focus after editing and long IDN hosts. Recheck public endpoints from Canada. Exercise worker suspension during history changes and the ten-minute warning expiry. Compare the installed store prompts to the privacy policy. No store publication has been performed.

The product owner should invite at least three consenting adults unfamiliar with computers. Using fictional scenarios only, observe whether each can explain the reminder, leave, find the family number and distinguish self-arranged help. Record anonymous outcomes only. These sessions have not taken place.

## Screenshots

| Screen | English | 简体中文 |
|---|---|---|
| Welcome | [Open](en-welcome.png) | [查看](zh-welcome.png) |
| Remote assistance | [Open](en-remote.png) | [查看](zh-remote.png) |
| Lookalike warning | [Open](en-warning.png) | [查看](zh-warning.png) |
| Large-text help | [Open](en-help.png) | [查看](zh-help.png) |
