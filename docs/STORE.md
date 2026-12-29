# SafeNOW 1.2.0 · Store submission draft

No store entry, payment or submission has been made. The production ZIP contains manifest.json at the root. Use the SHA-256 in the repository to check the download. It checks consistency with this repository and does not prove authorship.

## English listing

SafeNOW helps you pause before sharing information or letting someone control your computer. It’s free. You can read the code on GitHub. No account, ads or tracking.

Chrome blocks a small set of fake sign-in address patterns without giving SafeNOW access to your browsing activity. You can add sites to block. If you choose reminders, Chrome lets SafeNOW see the addresses you open. SafeNOW checks them on your computer. It doesn’t send them anywhere or read page text or passwords.

Find US and Canadian services, keep two family phone numbers handy and see what to do if you shared a password or sent money. Help works offline. Reminders appear after a page starts loading. SafeNOW can miss scams. Keep Chrome Safe Browsing on.

## 简体中文商店介绍

SafeNOW 是免费的防骗工具，代码公开可查。无需注册，没有广告，不追踪您。

基础拦截无需授权查看浏览活动。Chrome 会拦截部分仿冒登录网址，您也能添加自己想禁止访问的网站。只有选择开启自动提醒并授权后，SafeNOW 才能看到您打开的网址。只在本机检查，不上传，不读取网页内容或密码。

您可以查找美国和加拿大常用服务的官网、保存两位家人的电话号码，或离线查看泄露密码、转账后的补救步骤。提醒出现时网页可能已经加载。SafeNOW 无法发现所有骗局，请保持 Chrome 安全浏览开启。

## Single purpose and permissions

Help people avoid deceptive addresses and high-risk sign-in or remote access actions. All logic ships in the package. No host permissions, content scripts, remote code, ads, payment or telemetry. The content security policy forbids external connections. No app server, model or user database is needed. Monthly infrastructure target CAD 0. Store registration, testing and human review are separate.

| Permission | Reason |
|---|---|
| storage | Keep local preferences, exact lists, optional family contacts, paused groups and short-lived tab state. No sync. |
| declarativeNetRequest | Chrome blocks matching main-frame HTTP(S) requests. No redirects or header edits. |
| webNavigation, optional | After an explicit click, check active top-level addresses locally, including redirects and history changes. Chrome can expose the full URL. No history database query or persistent visit log. |

Use the [privacy policy](PRIVACY.md) and [screenshots](TESTS.md#screenshots) for review. Confirm a public privacy policy URL, support contact, ownership, trademark, store disclosures, human rule approval and actual listing assets before submission. Owner approval is required. Use a private test audience for restricted trials. Anyone with the link can use an unlisted listing.

## Updates and moving settings

Chrome distributes reviewed store updates to the same extension ID on its own schedule. Rules come with a new extension version. There is no hourly feed, update server or GitHub polling. Unpacked installs need manual replacement. Changing the folder or installing a store copy can create a different ID.

1. If you use 1.0.0, first update to the unpacked 1.2.0 version in the same folder. Click Reload and check your saved choices. Keep a private note of important settings. Uninstalling may erase them.
2. Under Settings → About and privacy, select Save a settings file. The file includes addresses, so keep it private. Note family numbers and any paused groups separately.
3. Disable the old extension before enabling the new copy. Keep the old installation until you have verified the new one.
4. Select Choose a settings file on the new copy. Review the lists. Check only the exceptions you still trust. Import replaces the personal lists and brand preferences. It leaves contacts and blocking groups as they are. Add family numbers manually and review group switches and optional permission.
5. Verify that only one copy is active, check the block counts and test a local help card. Remove the old copy only after verification. Delete the transfer file when done.

**中文迁移**　先在原文件夹升级到 1.2.0，重新加载并核对设置。进入「设置 → 关于与隐私」，保存设置文件。文件含网站名单，请妥善保管。先停用旧版，不要卸载。在新版选择设置文件，逐一确认信任例外。家人号码需手动填写，拦截组和提醒授权需重新核对。确认新版正常后再移除旧版，删除迁移文件。

## Owner acceptance and rollback

Use two successive test versions under one test store ID. Install only the first. Test granted and denied profiles, paused groups, personal blocks, contacts and selected brands. Wait for Chrome to deliver the second, then compare the version, enabled rule IDs, preferences and working reminders. Repeat the separate-ID transfer exercise. Developer Reload does not count as store delivery.

For a mistaken block, pause only the affected group, verify the case locally and add a sanitized regression. Restore reviewed rules in a higher version and repeat release checks. Do not downgrade or delete personal blocks. Re-enable the group after the correction.
