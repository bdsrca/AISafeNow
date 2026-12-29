# SafeNOW 1.2.0

**Free scam protection for the United States and Canada.** No account, ads, tracking or data sales. Basic blocking needs no access to your browsing activity. The [code is public](src). An open-source license is still pending.

**New installs start in English with both countries selected.** Choose English, 简体中文, Français or Español on the welcome page or under **Settings → About and privacy → Language**. To focus on one country, change **Protection region**. SafeNOW never checks your location.
Your choice applies to all seven SafeNOW pages, including open tabs. Chrome controls the language of its permission prompts, file picker and extension manager. External sites choose their own language.
Use Chrome zoom to make SafeNOW pages bigger or smaller. Old text size settings are ignored.

**New in 1.2** · With automatic reminders on, SafeNOW can flag suspicious delivery fees, tax notices and money transfers. It checks the address on your device and shows a safer way to check the request. [See examples in four languages](docs/TESTS.md#new-reminders-in-12).

## Install or upgrade

1. Get the internal test package `SafeNOW-Chrome-v1.2.0.zip` from the maintainer or build it below. Check [SHA-256](SHA256SUMS) and extract the ZIP.
2. Open `chrome://extensions`. Turn on **Developer mode**, choose **Load unpacked** and select the folder containing manifest.json. Keep the folder.
3. For an upgrade, close old SafeNOW pages, replace the files in the **same folder**, and choose **Reload** in the same Chrome profile. Check your language, blocked sites and contacts. Uninstalling first can erase them.

## What is on?

- **Basic blocking** starts immediately. Chrome blocks selected sign-in address patterns. The default includes 34 rules in four groups. This number counts patterns, not scams.
- **Automatic reminders** are optional. Chrome may say “Read your browsing history.” With permission, SafeNOW checks addresses locally. It never uploads them or reads page text, email or passwords. Remote help alerts can be turned off separately.
- **Advanced settings** contains extra blocking, personal blocks, trusted exceptions and family contacts. Extra blocking starts off and can affect legitimate sites.
- **Automatic updates** accepts verified risk lists bundled with new versions. The [daily source check](docs/SOURCE-REVIEW.md) runs on GitHub. No production list is available yet. Unpacked copies require manual upgrades.

A page can start loading before a reminder appears. No warning guarantees safety. If someone asks to control your computer or move money, hang up and call back using a number you already know. Keep Chrome Safe Browsing on.

## 中文

永久免费，无需注册，不跟踪，不出售数据。源码公开，开源许可待定。新装默认英语，同时防护美国和加拿大。欢迎页直接选择「简体中文」，也可在 **Settings → About and privacy → Language** 切换。

解压安装包，打开 `chrome://extensions`，开启「开发者模式」，点击「加载已解压的扩展程序」，选择含 manifest.json 的文件夹。升级时在原文件夹替换文件，再点「重新加载」。不要先卸载。

基础拦截无需授权查看浏览活动。开启自动提醒后，网址只在本机检查。新增包裹补费、退税欠税和转账冒充提醒。家人联系在「高级设置」里。暂无独立风险名单，解压版需要手动更新。没有提醒也不代表安全。

## Français · Español

Gratuit, sans compte ni suivi. Dans **About and privacy → Language**, choisissez **Français**. Le blocage de base ne demande aucun accès à votre navigation. Les rappels facultatifs couvrent aussi les faux frais de livraison, avis fiscaux et virements.

Gratis, sin cuenta ni seguimiento. En **About and privacy → Language**, elige **Español**. El bloqueo básico no requiere acceso a tu navegación. Los avisos opcionales también cubren mensajes falsos sobre envíos, impuestos y transferencias.

## Build and verify

Use a full Git checkout, Node 24 and Python 3.12. Run `npm ci && npm run package`. For [Linux browser prerequisites and QA](docs/QA.md), use `sh tests/local.sh` or, after setup, `npm run qa:full`. The Chrome Web Store build has not been published.

[Tests](docs/TESTS.md) · [Actions](https://github.com/bdsrca/AISafeNow/actions/workflows/qa.yml) · [Privacy](docs/PRIVACY.md) · [Capabilities](CAPABILITIES.md) · [Data](docs/DATA.md) · [List maintenance](docs/LISTS.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md)

## License

We plan to keep SafeNOW free. The owner has yet to select an open-source license. Ask before redistributing the code or artwork. [Third-party notices](docs/NOTICE.txt) · [Contributing](CONTRIBUTING.md)
