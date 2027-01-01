# BlueWall – Scam & Phishing Protection

[Official website](https://getbluewall.github.io/) · [Install from Chrome Web Store](https://chromewebstore.google.com/detail/phbnegakgmgnhcgidnnaplgnokhcgmfn) · [Help & feedback](https://getbluewall.github.io/#help)

Previously SafeNOW. To upgrade an unpacked copy, replace the files in the same folder and click **Reload** in Chrome. Keep the existing extension installed. A separate Web Store installation may have a different ID and will not automatically share these settings.

It’s easy to spot a fake delivery text when you’re not expecting a package. It’s a lot harder when you’ve been waiting all week for one.

BlueWall is a free, open-source Chrome extension for people in Canada and the US. It can help if you’ve already clicked the link and you’re about to enter your card details.

## What happens when you open a link?

Out of the box, Chrome uses BlueWall’s built-in rules to block some fake sign-in pages. If a rule matches, you may just see a Chrome error page.

For a heads-up about things like a suspicious delivery fee, turn on **optional reminders**. Say a link takes you to a site that looks like Canada Post. If BlueWall spots something odd in the web address, it can suggest checking your tracking number directly on the Canada Post website.

Reminders also cover some tax and money transfer scams.

## Why use BlueWall alongside Chrome’s Safe Browsing?

Keep Safe Browsing on. It warns you about dangerous sites and downloads. But what if a scammer sends you to a real tech support site? BlueWall’s optional reminders can prompt you to hang up and call a trusted number before giving anyone remote access.

These reminders also check addresses against a list of official sites to spot new lookalikes.

## What can BlueWall see?

Chrome may ask for permission to “read your browsing history” when you turn on reminders. BlueWall uses that permission to check web addresses on your computer. It never uploads them. There’s no account to set up, and we don’t run ads or track you.

BlueWall only works in regular Chrome windows on your computer. It can’t read your texts or see what’s on the page, and it won’t catch every scam.

## Blocklist updates

The [331 built-in rules](docs/1.7.1.md) work offline and target specific impersonation patterns. New installations automatically check for [signed blocklist updates](docs/1.7.md), including exact domain matches reported by both monitored threat feeds. Existing installations retain their update choice. Turn updates off in Settings at any time. GitHub sees your IP address when BlueWall checks for updates. We never send the addresses you visit.

In 1.3, reminders can also flag a lookalike sign-in address or a suspicious AI installer link. They use the address alone. BlueWall can’t see a fake CAPTCHA on a page or check what you run on your computer. [How we limit false alarms](docs/SCREENING.md).

## Choose your protection

Open Settings and choose **Basic**, **Recommended** or **Advanced**. Basic uses blocking rules without reading the addresses you open. Recommended adds local reminders with your permission. Advanced adds stricter rules and a five-second wait before continuing from a remote access or device sign-in warning. List updates have a separate switch.

The popup counts days with confirmed protection, active rules and warnings shown. It can’t tell how many scams were stopped. The first model remains excluded. The [second model](docs/1.5.md) is off by default. Select Advanced, open Advanced settings and review the warning to try it. A high score plus independent cues can show an amber ? without blocking or redirecting. Pin the icon to see it.

## The shield pulse

Pin BlueWall to the browser toolbar. With reminders enabled, the shield briefly lights up on selected HTTPS banking, government and account hosts when the relevant protection is active. It returns to normal in roughly one second; repeated visits within a few seconds stay quiet. This describes BlueWall’s status, not the safety of the site or a transaction. An amber ? is an optional AI hint; a red ! marks an actual BlueWall warning page, not every blocked request.

## Check a link or read the safety briefing

Open **Check a link before opening** from the popup or Settings. Paste a complete HTTP or HTTPS address. BlueWall shows the actual host and checks its packaged default patterns, local reminder patterns and any verified cached list. It does not visit or store the pasted address. Shortened links are not resolved.

The **Daily safety brief** opens manually. It includes a dated offline edition and an optional signed online edition with official campaign alerts and known-exploited vulnerability notices. Turn updates on in the briefing to check GitHub when opening the page, at most once every 24 hours. Failed checks keep the last verified edition or fall back to the bundled copy. **BlueWall safety briefing** in GitHub Actions prepares an edition daily and publishes on main when the selected stories change.

## Check your setup

Open **Settings → Test your protection**. BlueWall runs fixed examples through the current reminder engine, checks the navigation listeners and asks Chrome to simulate enabled basic rules where supported. “Enabled, untested” means Chrome did not provide a match result. No test site is opened. Preview the shield from this screen, see the AI test when opted in, and check whether online list updates are enabled. Sample subdomains under example.org may return a DNS error if typed into a browser. This check does not test live redirection, advanced rules or the online feed.

[1.5 coverage, health checks and evaluation](docs/1.5.md)

## Try BlueWall

BlueWall is available as an unlisted Chrome Web Store extension. [Add to Chrome — Free](https://chromewebstore.google.com/detail/phbnegakgmgnhcgidnnaplgnokhcgmfn). You’ll need desktop Chrome 121 or newer.

For development or manual testing, you can also load an unpacked copy:

1. Unzip `BlueWall-Chrome-v1.7.3.zip`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder containing `manifest.json`.

If you’re building from source, run `npm ci && npm run package` with Node 24 and Python 3.12. You can load the `dist` folder directly in step 3.

To update, replace the files in the same folder and click **Reload** on the extensions page. Keep the extension installed so you don’t lose your settings.

BlueWall starts in English. You can switch to 简体中文, Français or Español in Settings.

[See the warnings](docs/TESTS.md#new-reminders-in-12) · [Privacy](docs/PRIVACY.md) · [What’s covered](CAPABILITIES.md) · [Testing](docs/QA.md) · [MIT License](LICENSE) · [Third-party notices](docs/NOTICE.txt)

<!-- SPDX-License-Identifier: MIT -->
