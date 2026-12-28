# SafeNOW 1.0.1 · Canada

**Free to use. No account, ads or tracking.** Anyone can [read the code](src). Basic blocking works without giving SafeNOW access to the addresses you visit. English and 简体中文 are included.

[Download SafeNOW 1.0.1](https://github.com/bdsrca/AISafeNow/raw/refs/heads/main/SafeNOW-Chrome-v1.0.1.zip) · [Check the file](SHA256SUMS) · [Privacy](docs/PRIVACY.md) · [Test results](docs/TESTS.md)

This is a test build for regular desktop Chrome windows. It hasn’t been published in the Chrome Web Store. No tool can catch every scam. Keep Chrome Safe Browsing on.

## What happens when I use it?

- **Right away**, Chrome blocks a few very specific kinds of fake sign-in addresses. Eight rules cover banking, government and account sign-in. These are address patterns, not a count of scams. Closing the welcome page keeps this protection on.
- **If you turn on reminders**, Chrome lets SafeNOW see the addresses you open. It checks them on your computer. It doesn’t upload them or read page text, email or passwords. Chrome may call this “Read your browsing history.” You can turn it off at any time.
- **If someone calls and asks you to install a remote control app**, SafeNOW can remind you to hang up and check with someone you trust. Choose **Leave this page**. If the call was unexpected, use a number you already know. Leaving a page can’t undo a download or payment.
- **If something has already happened**, select **I may have been scammed**. The steps work offline. If someone controls your computer, disconnect it from the internet and call your bank from another device.

[See a reminder](docs/en-remote.png) · [查看中文提醒](docs/zh-remote.png)

## Install or update on Windows

1. Download the **1.0.1 ZIP** above. Right-click it and choose **Extract All**. Keep the folder. You don’t need to install developer tools or sign in.
2. In Chrome, open `chrome://extensions`. Turn on **Developer mode** and choose **Load unpacked**. Select the folder containing manifest.json. A managed computer may prevent this. Follow your organization’s rules.
3. Choose **Turn on reminders** or **Not now**. Pin SafeNOW from the puzzle icon to check your settings. On a fresh install you should see eight built-in rules, no personal blocks and reminders off until you agree.
4. **Already using 1.0.0?** Keep the same folder and Chrome profile. Close old SafeNOW pages, replace the folder contents with the extracted 1.0.1 files and click **Reload** in Chrome’s extension manager. Check your lists, numbers and choices before removing any backup. This ZIP needs manual updates. [Moving to a new installation](docs/STORE.md) takes a few extra steps.

## 中文使用说明

SafeNOW 免费使用，代码公开可查。无需注册，没有广告，不追踪您。基础拦截不需要您授权查看浏览活动。即使关掉欢迎页，Chrome 也会按 8 条内置规则拦截部分仿冒网址。没有提醒也不代表网站一定安全。

下载并解压上方的 1.0.1 安装包。在 Chrome 打开 `chrome://extensions`，开启「开发者模式」，点击「加载已解压的扩展程序」，选择含 manifest.json 的文件夹。旧版用户请在原文件夹替换文件，再点「重新加载」。先核对个人名单和家人号码，不要先卸载旧版。

只有选择「开启自动提醒」并授权后，SafeNOW 才能看到您打开的网址。只在本机检查，不上传，不读取网页文字或密码。有人来电要求安装远程软件时，请先挂断，再用原来保存的号码确认。若已转账或给出密码，点「我可能被骗了」查看补救步骤。离开页面不能撤销已发生的操作。

## Common questions

**A page won’t open.** Chrome shows its own block screen. Open Settings → What to check. Review your personal blocks. If needed, pause only the affected group and turn it back on after checking. This does not remove personal blocks. A trusted address only silences lookalike reminders. Turning off a brand does not disable blocking.

**Who can see my settings?** Anyone using this browser profile may be able to see them. You can save up to two numbers to dial yourself. Clear my settings deletes saved lists, contacts and temporary state, revokes reminder access and restores built-in blocking. To uninstall, choose Remove in Chrome’s extension manager.

**What is covered?** The Canadian directory has 32 entries and 67 distinct comparison hosts, including aliases. Optional reminders check 22 specific pages for seven remote tools and Microsoft device sign-in. They appear after a page starts loading. Unlisted addresses, other languages, changed redirects, lookalike spellings and cached pages can be missed. SafeNOW cannot monitor calls, apps, incognito windows or files. There is no live blacklist. [Rules and sources](docs/DATA.md) · [Changes](CHANGELOG.md)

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
# Optional minimum-version run with a local Chrome for Testing 121 executable
DISPLAY=:94 CHROME_TEST=/path/to/chrome python tests/upgrade.py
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
