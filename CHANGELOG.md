# 1.7.1

## 1.7.3

- Offer opt-in signed briefing updates when the page opens, limited to once per day. Keep the last verified edition or the bundled copy when updates fail.
- Include official cyberattack campaign notices and known-exploited vulnerability records. GitHub Actions checks the selected official feeds daily and publishes a signed edition when the selected stories change.
- Test reminder permissions, briefing consent, signature validation, fallback and upgrades from 1.7.2. The briefing remains manually opened.


## 1.7.2

- Check a pasted link locally before opening it. The preview displays the actual host and checks the default rules, verified cached list and local warning patterns without visiting or saving the address.
- Warnings can open a reviewed official entry point. The official destination is distinct from continuing to the original address.
- Open the trial safety briefing from the popup or settings. The dated edition ships with the extension and updates with the package.
- Browser QA audits the extension menus in four languages and tests migration from 1.7.1.


Expand 95 built-in patterns to 331, focusing on banking, government and AI account impersonation. Keep the existing signed feed, permissions and optional AI. Historical test results and limitations: [1.7.1](docs/1.7.1.md).

# 1.7.0

Default coverage expanded to 95 patterns; new installs enable signed list updates, while existing choices remain unchanged.

# 1.6.2

Brief per-tab shield pulse replaces the green ON badge. Amber and red shields supplement existing risk and warning cues. Test your protection includes a shield preview, optional AI test and list setting. A third classifier is evaluated offline with broader weak-label samples; only a qualified model may replace the existing opt-in classifier. The daily list review includes aggregate research scoring without changing publication criteria. No added permissions or preference schema changes.

# 1.6.1

The welcome page links to the BlueWall website. Basic blocking is shown in green only when all built-in groups are enabled and protection is healthy. No changes to detection rules, permissions or signed updates.

# 1.6.0

SafeNOW is now BlueWall. Localized names, updated privacy information and a two-tone wordmark. No changes to permissions, storage keys, signed feeds, model or detection rules.

# 1.5.1

The green ON badge now clears after seven seconds. The popup uses the toolbar shield and respects reduced motion. Language is at the top of Settings. AI protection remains optional with the same model and threshold.

# 1.5.0

Persistent per-tab ON, self-test on Settings home, local health checks, 200 directory entries, typo reminders and bounded retries for signed lists. The second experimental classifier is disabled by default and offers optional local toolbar hints after explicit confirmation. See [details](docs/1.5.md).

# 1.4.2

Run the protection check from the popup or Settings home. A brief green ON badge on selected HTTPS sites indicates active reminders. No new permissions.

# 1.4.1

One-click local protection check under About and privacy. Includes Zelle, seven other reminder controls and basic rule matching where supported. No new permissions or network services.

# 1.4.0

Choose a protection level in Settings. Advanced adds a five-second delay to sensitive continuation buttons and highlights family help. The popup now shows active rules, days protected and warnings shown. No new permissions. The offline classifier failed its false-positive target and stays outside the extension.

# 1.3.0

The optional signed list now includes account and software impersonation. Local reminders can recognize selected altered spellings with a sign-in or installation prompt. Fixed a false warning on google.com.hk. No new permissions or settings. See [screening](docs/SCREENING.md).

# 1.2.2

Optional signed updates now cover selected Canadian and US bank and payment impersonation alongside delivery scams. No new Chrome permissions. See [review policy](docs/BANKS.md).

# SafeNOW 1.2.0 · Internal test build

## 1.2.1 (in development)

- Simplify popup typography, distinguish built-in rules from public list status, and keep personal blocks in Settings.
- Support opt-in, signed blocklist downloads from one fixed public path. No new Chrome permissions. No production key or active online list is included.
- Add offline publishing support and a loopback Chromium test covering consent, throttling, bad signatures and withdrawal.

- Three optional reminders for postal fees, tax notices and transfer claims, available in all four languages. Added Zelle to the US directory.
- Signed list entries include their geographic scope. Switching regions preserves personal rules. No approved production feed or signing key is installed.
- No permission changes, independent downloads, new runtime dependencies or store release.

# SafeNOW 1.1.0 · Internal test build

- English on first use. Choose English, 简体中文, Français or Español. US and Canadian protection start together.
- Four basic groups, optional extra blocking, independent remote assistance alerts and a simpler settings page.
- Use Chrome zoom to resize pages. Upgrades and imports ignore the old text size switch.
- Version 3 preferences preserve existing exclusions, saved numbers and paused groups. The local day counter starts when protection is first verified.
- Offline signed-list verification and withdrawal support. No production list, new permissions, paid services or store submission.

# SafeNOW 1.0.2 · Internal test build

| Area | 1.0.1 | 1.0.2 |
|---|---|---|
| Welcome, popup and reminders | Earlier layout | Local family photo, live status, prominent safe exit, language and text controls |
| Browser checks | Manually assigned display | Isolated virtual screen, native permission checks and digest-verified ZIP |
| Delivery | Manual tests | GitHub workflow, reproducible build, screenshot and license checks |
| Protection and permissions | 8 rules, 3 groups, 32 entries, 22 sensitive pages | Unchanged. No additional permissions or running costs. |

Update in the same folder. Check your lists after reloading. [Instructions](README.md) · [Known limits](docs/TESTS.md)

# SafeNOW 1.0.1 · Test build

- Eight built-in rules start working even if you close the welcome page. You can pause and restore banking, government and sign-in groups separately.
- Optional reminders cover more Canadian services and remote control tools. English, Chinese and French words in addresses help identify imitations. Shared Canada.ca addresses now offer a choice of agencies.
- Upgrading preserves choices, including an earlier decision to turn off every brand. New brands are included for other users.
- Settings can be moved with a private file. Phone numbers stay out. You choose which exceptions to trust again.
- Clearer English and Simplified Chinese screens explain access, show active checks and make leaving a page the main action.
- Tabs handle reminders separately. A versioned background script helps Chrome load the new worker on an unpacked upgrade.

Chrome permissions are unchanged. No paid service, telemetry, store submission or automatic ZIP update was added. [Test coverage and remaining work](docs/TESTS.md)
