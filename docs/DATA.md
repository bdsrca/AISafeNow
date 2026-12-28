# Data and release notes · 1.0.2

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

1. Review changes to src/data.json against the publisher and licensing record. The current sources are verification-only. No copied logos or datasets. PhishTank, Phishing.Database and Phishunt redistribution remains unresolved. OpenPhish is excluded. No third-party importers run. The source pin is a change-control check, not a signature.
2. Keep facts canonical, lowercase ASCII, with explicit exact hosts. Verification-only records cannot supply threats. Check shared hosting, public and private suffixes, official domains, personal information and upstream rights independently. The offline validator rejects malformed schemas, duplicates, conflicts, unknown sources, non-permanent threats and over-limit input. Any future static record must carry an explicit permanent decision, redistribution rights and a stable ID 1–79999. Only host rules are supported. Never promote a link on a shared service to a host block. Omit doubtful records. Time-limited feeds need a separate design.
3. Once reviewed, refresh approved.sha256 with the raw data SHA-256, update the release dates in src/data.json and versioned worker filename and version in the registry, manifest and package metadata. Update the browser test archive and worker names with each version. Keep the lockfile. Check the license notices and review newly introduced data. The generator validates before replacing dist. The package audit enforces the manifest allowlist. release.json records hashes and counts. ZIP member dates and order are fixed.
4. Run all commands in README. Extract the ZIP on a fresh profile and inspect native prompts and counts. Record anonymous manual results. Keep the previous working release. Never publish without explicit approval.
5. For a rollback, restore reviewed prior content, issue a higher version, run the same checks and reload from the same folder. Never clear personal rules for a data rollback. Dynamic rules use deterministic IDs starting at 100000. A single Chrome update replaces them. The worker writes validated intent first, rolls back on a failed update and reconciles against actual rules on wake. A crash between operations may briefly leave a mismatch. Unsupported settings versions fail closed to editing, preserving the previous DNR rules.

## False positives and limitations

Chrome does not expose production per-hit details here. For a blocked page open **Page won’t open?**, inspect personal entries and remove the relevant P-numbered rule. For a reminder expand **Report a mistake**. Copy only the version and diagnostic code. R01 denotes remote control, D01 device authorization, H01 deceptive prefix and H02 brand with login lure. No automatic submission or contact endpoint exists. Replace real names, domains, codes and other personal details with reserved fixtures in regression tests. Fix false positives through a reviewed release. Trust can silence name checks but cannot override a block or sensitive prompt.

The bundled tldts and tldts-core licenses are in [NOTICE](NOTICE.txt). The suffix data derives from the [Public Suffix List](https://publicsuffix.org/list/) under [MPL 2.0](https://www.mozilla.org/MPL/2.0/). No project license has been selected.


## 1.0.1 structure and coverage

The three bundled groups use SafeNOW's own fixed template. IDs 80001–80008 are reserved for these rules. Each matches a complete specific host at the left edge, a separate login or verify label and a registrant starting with secure- or login- plus letters or digits, ending in .com, .net or .org. Chrome checks top-level requests only. Official registered domains in the directory are excluded. The rules deliberately miss other shapes. A matching proxy or demonstration site can still be blocked. They do not assert that a destination is malicious. No third-party threat entries are included.

The release registry records source review, package and rule dates separately. Directory entries are public facts and references. The regional scope is the intended Canadian audience, not a Canadian geolocation guarantee. Access-denied and ambiguous candidates were left out. The original directory retains comparison aliases, including bare hosts that can return errors. Host counts refer to comparison entries, not 67 independently verified sign-in destinations. Independent maintainer review of the patterns and regional behavior remains a release gate.

| Group | Name | Public start | Comparison hosts |
|---|---|---|---|
| bank | TD | https://www.td.com/ca/en/personal-banking | www.td.com, td.com, easyweb.td.com |
| bank | RBC | https://www.rbcroyalbank.com/personal.html | www.rbcroyalbank.com, rbcroyalbank.com, secure.royalbank.com |
| bank | BMO | https://www.bmo.com/en-ca/main/personal/ | www.bmo.com, bmo.com, www1.bmo.com |
| bank | CIBC | https://www.cibc.com/en/personal-banking.html | www.cibc.com, cibc.com, www.cibconline.cibc.com |
| bank | Scotiabank | https://www.scotiabank.com/ca/en/personal.html | www.scotiabank.com, scotiabank.com, secure.scotiabank.com |
| gov | CRA | https://www.canada.ca/en/revenue-agency.html | www.canada.ca, canada.ca |
| gov | IRCC | https://www.canada.ca/en/immigration-refugees-citizenship/services/application/account.html | www.canada.ca, canada.ca |
| life | Canada Post | https://www.canadapost-postescanada.ca/ | www.canadapost-postescanada.ca, canadapost-postescanada.ca, canadapost.ca |
| account | Microsoft | https://www.microsoft.com/ | www.microsoft.com, microsoft.com, login.microsoftonline.com, login.live.com |
| account | Google | https://www.google.com/ | www.google.com, google.com, accounts.google.com |
| bank | Interac | https://www.interac.ca/en/ | www.interac.ca, interac.ca |
| bank | Tangerine | https://www.tangerine.ca/en/personal | www.tangerine.ca, tangerine.ca |
| bank | Simplii | https://www.simplii.com/en/home.html | www.simplii.com, simplii.com |
| bank | National Bank | https://www.nbc.ca/ | www.nbc.ca, nbc.ca |
| bank | Desjardins | https://www.desjardins.com/en.html | www.desjardins.com, desjardins.com |
| life | FedEx | https://www.fedex.com/en-ca/home.html | www.fedex.com |
| life | Purolator | https://www.purolator.com/en | www.purolator.com, purolator.com |
| life | Rogers | https://www.rogers.com/ | www.rogers.com |
| life | Bell | https://www.bell.ca/ | www.bell.ca, bell.ca |
| life | TELUS | https://www.telus.com/en | www.telus.com, telus.com |
| account | Apple | https://www.apple.com/ca/ | www.apple.com, apple.com |
| account | iCloud | https://www.icloud.com/ | www.icloud.com, icloud.com |
| gov | My Service Canada Account | https://www.canada.ca/en/employment-social-development/services/my-account.html | www.canada.ca |
| bank | Vancity | https://www.vancity.com/ | www.vancity.com, vancity.com |
| bank | ATB Financial | https://www.atb.com/personal/ | www.atb.com, atb.com |
| life | Freedom Mobile | https://www.freedommobile.ca/en-CA | www.freedommobile.ca, freedommobile.ca |
| life | Koodo Mobile | https://www.koodomobile.com/en | www.koodomobile.com, koodomobile.com |
| life | SaskTel | https://www.sasktel.com/ | www.sasktel.com, sasktel.com |
| bank | Wealthsimple | https://www.wealthsimple.com/en-ca | www.wealthsimple.com, wealthsimple.com |
| account | Dropbox | https://www.dropbox.com/ | www.dropbox.com, dropbox.com |
| account | GitHub | https://github.com/ | github.com, www.github.com |
| account | Proton | https://proton.me/ | proton.me, www.proton.me |

## Sensitive entries

These final HTTPS addresses also serve as the fixed restart links. Only the root of each listed host is used as a neighboring negative in the test below, alongside a path with an extra suffix. No session parameters are replayed. The data field language describes the intended page variant. A site can localize sign-in pages itself.

| Purpose | Language | Public entry | Observed landing and restart |
|---|---|---|---|
| REMOTE_SUPPORT | en | https://anydesk.com/en/downloads/windows | https://anydesk.com/en/downloads/windows |
| REMOTE_SUPPORT | fr | https://anydesk.com/fr/downloads/windows | https://anydesk.com/fr/downloads/windows |
| REMOTE_SUPPORT | zhs | https://anydesk.com/zhs/downloads/windows | https://anydesk.com/zhs/downloads/windows |
| REMOTE_SUPPORT | en | https://www.teamviewer.com/en/download/windows/ | https://www.teamviewer.com/en/download/windows/ |
| REMOTE_SUPPORT | fr | https://www.teamviewer.com/fr/download/windows/ | https://www.teamviewer.com/fr/download/windows/ |
| REMOTE_SUPPORT | cn | https://www.teamviewer.com/cn/download/windows/ | https://www.teamviewer.com/cn/download/windows/ |
| DEVICE_CODE | en | https://www.microsoft.com/devicelogin | https://login.microsoftonline.com/common/oauth2/deviceauth |
| REMOTE_SUPPORT | en | https://www.splashtop.com/downloads | https://www.splashtop.com/downloads |
| REMOTE_SUPPORT | fr | https://www.splashtop.com/fr/downloads | https://www.splashtop.com/fr/downloads |
| REMOTE_SUPPORT | de | https://www.splashtop.com/de/downloads | https://www.splashtop.com/de/downloads |
| REMOTE_SUPPORT | es | https://www.splashtop.com/es/downloads | https://www.splashtop.com/es/downloads |
| REMOTE_SUPPORT | en | https://ultraviewer.net/en/download.html | https://www.ultraviewer.net/en/download.html |
| REMOTE_SUPPORT | en | https://www.remoteutilities.com/download/ | https://www.remoteutilities.com/download/ |
| REMOTE_SUPPORT | en | https://www.dwservice.net/en/download.html | https://www.dwservice.net/en/download.html |
| REMOTE_SUPPORT | en | https://www.supremocontrol.com/download-supremo/ | https://www.supremocontrol.com/download-supremo/windows/ |
| REMOTE_SUPPORT | de | https://www.teamviewer.com/de/download/windows/ | https://www.teamviewer.com/de/download/windows/ |
| REMOTE_SUPPORT | es | https://www.teamviewer.com/es/download/windows/ | https://www.teamviewer.com/es/download/windows/ |
| REMOTE_SUPPORT | de | https://anydesk.com/de/downloads/windows | https://anydesk.com/de/downloads/windows |
| REMOTE_SUPPORT | es | https://anydesk.com/es/downloads/windows | https://anydesk.com/es/downloads/windows |
| REMOTE_SUPPORT | pt | https://anydesk.com/pt/downloads/windows | https://anydesk.com/pt/downloads/windows |
| REMOTE_SUPPORT | it | https://anydesk.com/it/downloads/windows | https://anydesk.com/it/downloads/windows |
| REMOTE_SUPPORT | ja | https://anydesk.com/ja/downloads/windows | https://anydesk.com/ja/downloads/windows |

## 1.0.2 review

Only the version and package date changed in data.json. The original check dates, limited Canadian coverage and rule publication date remain unchanged. Recheck the listed destinations before distribution. No third-party blocklist was imported.

| Resource | Origin and rights |
|---|---|
| Host and path facts | Public organization websites recorded in src/data.json. No page content or logos copied. Rules written for this project. |
| Suffix matching | Bundled tldts and tldts-core under MIT. The Public Suffix List is under MPL-2.0. See [notices](NOTICE.txt) and [list source](https://publicsuffix.org/list/public_suffix_list.dat). |
| Family scene | Generated for this project with OpenAI image generation. Illustrative people. No external image host or mockup included. Confirm distribution rights during owner review. |
| Shield, mark and icons | Local project artwork. License decision pending. |
| Text and fonts | Local translations and system fonts. No font redistributed. |

The original software and artwork remain subject to the owner's license decision. Build tools are locked for development and do not run as services.
