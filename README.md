# SafeNOW

SafeNOW is a free, open-source Chrome extension that helps people in the US and Canada spot scams.

Got a text asking you to pay a delivery fee? If you open a suspicious link in Chrome, SafeNOW can warn you and show you how to check the tracking number on the postal service’s website.

- **Basic blocking** stops some fake sign-in pages without access to your browsing activity.
- **Optional reminders** check web addresses on your device for signs of delivery, tax, money transfer and remote access scams.

SafeNOW never uploads the addresses you visit. No account, ads or tracking.

English by default · 简体中文 · Français · Español

## Try SafeNOW

SafeNOW is in testing and hasn’t been published to the Chrome Web Store.

1. Unzip `SafeNOW-Chrome-v1.2.0.zip`. To build it from source, run `npm ci && npm run package` with Node 24 and Python 3.12.
2. Open `chrome://extensions`, turn on **Developer mode**, then select **Load unpacked**.
3. Choose the folder containing `manifest.json`.

To update, replace the files in the same folder and select **Reload**. Uninstalling first can erase your settings.

[See the warnings](docs/TESTS.md#new-reminders-in-12) · [Privacy](docs/PRIVACY.md) · [What’s covered](CAPABILITIES.md) · [Testing](docs/QA.md) · [MIT License](LICENSE) · [Third-party notices](docs/NOTICE.txt)

<!-- SPDX-License-Identifier: MIT -->
