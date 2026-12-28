# AISafeNow · SafeNOW 1.0.0 for Canada

An unpacked Manifest V3 release candidate for ordinary desktop Chrome windows, English and Simplified Chinese. Free to use, offline detection, CAD 0 monthly server, database and model costs. Manual verification and any future store registration are separate. No account, donation URL, analytics, remote list, support endpoint or background network service.

**A new install has zero blocking rules.** No third-party threat feed has redistribution approval. Choose automatic reminders for proactive detection or add exact personal blocks in Settings. A quiet page does not mean it is safe.

[English reminder](docs/en-remote.png) · [简体中文提醒](docs/zh-remote.png) · [All screenshots](docs/TESTS.md#screenshots)

## Five-minute Windows setup

1. Use Chrome 121 or newer. Download [SafeNOW-Chrome-v1.0.0.zip](https://github.com/bdsrca/AISafeNow/raw/refs/heads/main/SafeNOW-Chrome-v1.0.0.zip) and optionally check its [SHA-256](SHA256SUMS). In File Explorer choose **Extract All** into a permanent folder. Keep it there. No Node installation is required.
2. Visit `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing manifest.json. Developers can select `dist/` directly. Managed devices may prohibit this. Do not change an organization's policies.
3. Select **Turn on automatic reminders** and review Chrome's own prompt, or choose **Use basic blocking only**. Closing the welcome page grants nothing. Pin SafeNOW through Chrome's puzzle icon to see the actual permission and block counts.
4. Open **Settings** to change language or type size, manage brands, add exact hosts or store up to two phone numbers. Names accept letters, numbers, spaces, periods, apostrophes and hyphens. Use at least five digits. Select **Show phone number** and dial manually on another phone. Anyone sharing this profile may see those details.
5. Open **I may have been scammed** for offline steps. If someone has control of the computer, disconnect its internet, hang up and contact your bank or family from another trusted device.

**中文安装**　将安装包全部解压到固定文件夹。在 Chrome 打开 `chrome://extensions`，开启「开发者模式」，点击「加载已解压的扩展程序」，选择包含 manifest.json 的文件夹。欢迎页可切换简体中文及大字。初始没有内置或个人禁访规则。选择「开启自动提醒」后确认 Chrome 授权，或在设置中添加个人禁访。提醒可能晚于网页加载。安全退出不能撤销已完成的操作。请保留 Chrome 安全浏览。

## What runs

* Required `storage` saves preferences locally and short-lived interaction state. Required `declarativeNetRequest` lets Chrome block matching top-level HTTP(S) requests, even without reminders. Chrome can display its own blocked page. There is no custom block screen, bypass button or hit counter.
* Optional `webNavigation` can expose full navigation URLs and may warn about browsing history. It enables automatic local reminders after top-level commit and on history state updates. No host permissions, tabs permission, page scripts or history queries. See [privacy](docs/PRIVACY.md).
* Ten default brands cover TD, RBC, BMO, CIBC, Scotiabank, CRA, IRCC, Canada Post, Microsoft and Google. The package contains 27 distinct exact brand hosts, ten official starting points and seven sensitive paths. See [sources and maintenance](docs/DATA.md).
* Blocks override trust. Sensitive entries take priority over trust and brand opt-outs. Lookalike warnings use a full host as a deceptive prefix or an exact brand token paired with a login lure. A weak signal stays quiet. A saved address is user-supplied. Review the ASCII hostname in the confirmation. Paths, ports and parameters are discarded. Each list holds up to 100 hosts.
* **Leave this page** replaces the warning with a local exit page. Only sensitive prompts allow a single return to a fixed HTTPS start. No query, fragment, form data or codes are replayed. Start again if needed. Use the official links or a familiar app for lookalike warnings.

## Maintenance and limits

Unpacked builds require manual updates. Replace the contents in the same folder with a reviewed build, click **Reload** in Chrome and verify your settings and block counts. Changing paths can change the extension ID. Use **Restore default settings** to reset preferences while retaining permission. **Clear my settings** also removes optional access, temporary state and personal rules. To uninstall, choose **Remove** in Chrome's extension manager, then delete the extracted folder if desired.

Reminders can arrive after scripts, downloads or data transfers begin. Back may revisit a page before a fresh reminder. Chrome provides no atomic check-and-switch operation. Cached content, browser pages, private windows, apps, phone calls, file contents and page text fall outside coverage. New paths, different languages, redirected flows, lookalike spellings and unknown suffixes can be missed. Shared public hosts can be ambiguous. Keep Chrome Safe Browsing enabled. No automated risk score, guaranteed protection or real-time threat coverage.

## Rebuild and test

Use Node 24, npm, Python 3.12 and the committed lockfile. The bundler uses checked JavaScript, local JSON and tldts. Network is needed to acquire tools on a clean development machine. Build and tests use local input once dependencies are installed.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run package
```

Run browser tests on a disposable Linux test host with OpenSSL, libXtst, Xvfb and CJK fonts. Use a **dedicated empty display** because the test sends Tab and Enter to the browser's real permission dialog. Never use a shared display. The script expects display 94. In one terminal start the following server and stop it after testing.

```sh
Xvfb :94 -screen 0 1440x950x24 -nolisten tcp
```

In another terminal with an isolated Python environment run

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium --no-shell
DISPLAY=:94 npm run test:e2e
```

The harness extracts the production ZIP in a temporary directory. It maps network hosts to loopback, serves synthetic HTTP and TLS pages, and intercepts HTTPS fixtures. It never needs actual banking logins. The temporary TLS key and profile are discarded. For a manual offline simulation use this test profile and the fixture addresses in tests/browser.py. Do not open simulated phishing domains in a normal browser. A simple manual check in any profile is to disconnect networking, open Help, expand the cards, switch language and verify hidden phone numbers.

See the [test report](docs/TESTS.md), [third-party notices](docs/NOTICE.txt) and [source registry](src/data.json). This build has not been submitted to the Chrome Web Store. The working name has not undergone trademark clearance.

## Project

[bdsrca/AISafeNow](https://github.com/bdsrca/AISafeNow) · [P0 acceptance results](docs/TESTS.md)

## Contributing

Contributions are welcome through GitHub pull requests:

1. Open an issue to discuss a change or report a problem.
2. Fork the repository and create a focused branch.
3. Include or update tests and documentation when relevant.
4. Open a pull request describing the change and how it was validated.

Please avoid adding permissions, external services, or paid dependencies without explicit project approval.

## License

No license has been selected yet. Until a license is added, the project is not granted an open-source license; please check with the repository owner before reusing or distributing its contents.
