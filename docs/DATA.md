# Data and release notes · 1.0.0

## Verification record

On 2026-12-27 (workspace local date), public pages were requested over HTTPS and their final URLs and available titles, page markers or links checked during implementation. All listed destinations returned HTTP 200 in this environment. These are factual references, not independent endorsements, legal opinions or bank login tests. No account, authentication, download of remote-control software, scraping of directories or external threat import was used. The [registry](../src/data.json) lists each exact URL, host scope, date, entry ID and verification source. No human sign-off is implied.

| Publisher | Public starting point or observation | Other exact host from public banking links |
|---|---|---|
| TD | www.td.com/ca/en/personal-banking | easyweb.td.com |
| RBC | www.rbcroyalbank.com/ points to /personal.html | secure.royalbank.com |
| BMO | www.bmo.com/en-ca/main/personal/ | www1.bmo.com |
| CIBC | www.cibc.com/en/personal-banking.html | www.cibconline.cibc.com |
| Scotiabank | www.scotiabank.com/ca/en/personal.html | secure.scotiabank.com |
| CRA | www.canada.ca/en/revenue-agency.html | Shared government host |
| IRCC | www.canada.ca/en/immigration-refugees-citizenship/services/application/account.html | Separate service path |
| Canada Post | www.canadapost-postescanada.ca/ led to /cpc/en/home.page | canadapost.ca is an alias |
| Microsoft | www.microsoft.com/ | No login link promoted |
| Google | www.google.com/ | No login link promoted |
| AnyDesk | anydesk.com/{en,fr,zhs}/downloads/windows | Three Windows pages |
| TeamViewer | www.teamviewer.com/{en,fr,cn}/download/windows/ | en-ca/download/windows/ led to en, fr-ca/telecharger/windows/ led to fr |
| Microsoft device code | microsoft.com/devicelogin and www.microsoft.com/devicelogin led to login.microsoftonline.com/common/oauth2/deviceauth with DeviceCode marker | Only the final path triggers |
| Canadian Anti-Fraud Centre | antifraudcentre-centreantifraude.ca/scams-fraudes/victim-victime-eng.htm | User-initiated help link |

Brand host rules include exact bare forms of the public domains and listed aliases for comparison. Only the registered starts are promoted. Secondary aliases were not independently authenticated as live login destinations. Region, language and future redirect changes may lead elsewhere. Sensitive paths use HTTPS, the default port and exact path with optional terminal slash. There is no broad login-site or software-site block.

## Offline release workflow

1. Review changes to src/data.json against the publisher and licensing record. The current 18 sources are verification-only. No copied logos or datasets. PhishTank, Phishing.Database and Phishunt redistribution remains unresolved. OpenPhish is excluded. No third-party importers run. The source pin is a change-control check, not a signature.
2. Keep facts canonical, lowercase ASCII, with explicit exact hosts. Verification-only records cannot supply threats. Check shared hosting, public and private suffixes, official domains, personal information and upstream rights independently. The offline validator rejects malformed schemas, duplicates, conflicts, unknown sources, non-permanent threats and over-limit input. Any future static record must carry an explicit permanent decision, redistribution rights and a stable ID 1–99999. Only host rules are supported. Never promote a link on a shared service to a host block. Omit doubtful records. Time-limited feeds need a separate design.
3. Once reviewed, refresh approved.sha256 with the raw data SHA-256, update the pinned day in build.js and version in the registry, manifest and package metadata. Update the browser test archive name with each version. Keep the lockfile. Check the license notices and review newly introduced data. The generator validates before replacing dist. The package audit enforces the manifest allowlist. release.json records hashes and counts. ZIP member dates and order are fixed.
4. Run all commands in README. Extract the ZIP on a fresh profile and inspect native prompts and counts. Record anonymous manual results. Keep the previous working release. Never publish without explicit approval.
5. For a rollback, restore reviewed prior content, issue a higher version, run the same checks and reload from the same folder. Never clear personal rules for a data rollback. Dynamic rules use deterministic IDs starting at 100000. A single Chrome update replaces them. The worker writes validated intent first, rolls back on a failed update and reconciles against actual rules on wake. A crash between operations may briefly leave a mismatch. Unsupported settings versions fail closed to editing, preserving the previous DNR rules.

## False positives and limitations

Chrome does not expose production per-hit details here. For a blocked page open **Page won’t open?**, inspect personal entries and remove the relevant P-numbered rule. For a reminder expand **Report a mistake**. Copy only the version and diagnostic code. R01 denotes remote control, D01 device authorization, H01 deceptive prefix and H02 brand with login lure. No automatic submission or contact endpoint exists. Replace real names, domains, codes and other personal details with reserved fixtures in regression tests. Fix false positives through a reviewed release. Trust can silence name checks but cannot override a block or sensitive prompt.

The bundled tldts and tldts-core licenses are in [NOTICE](NOTICE.txt). The suffix data derives from the [Public Suffix List](https://publicsuffix.org/list/) under [MPL 2.0](https://www.mozilla.org/MPL/2.0/). No project license has been selected.

## Candidate store copy

**English** · SafeNOW lets you block exact website hosts and optionally pause at selected remote-control downloads, Microsoft device authorization and possible imitations of familiar Canadian services. Includes offline help, official starting links and two local family contacts. No bundled threat list in this version. Reminders appear after navigation and can miss scams.

**简体中文** · SafeNOW 可按您设置的主机禁访。授权后，在指定远程控制下载、微软设备授权及部分仿冒网址出现时主动提醒。提供离线应急指引、官方入口及两位本机家人联系方式。此版本没有内置威胁名单。提醒发生在导航提交后，不能识别全部诈骗。
