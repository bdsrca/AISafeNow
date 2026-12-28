# SafeNOW privacy policy · version 1.0.0

This extension runs locally in your regular desktop Chrome profile. There is no user account, synchronization, telemetry, advertising, server, automated report, profiling service, sale or sharing of data. It does not inspect web page text, typed passwords, mail, files, calls or device codes.

**Basic mode.** Chrome applies your personal top-level network block rules using declarativeNetRequest. The extension uses storage for a first-install flag and your preferences, including selected brands, language, large text, exact personal domains, names and up to two phone numbers. Settings are restricted to trusted extension contexts. Personal blocks also persist in Chrome's dynamic rule store. They remain until deleted, reset, cleared or uninstalled. This release has no bundled threat entries.

**Optional reminders.** Chrome's webNavigation permission allows receipt of full navigation URLs, including potentially sensitive components. Chrome may describe it as reading browsing history. SafeNOW checks active top-level HTTP(S) destinations locally. It compares normalized hosts and, for designated sensitive hosts, paths. It uses document identity and URL equality to avoid replacing a different page. It does not query the history database or retain a browsing log. Closing the welcome page does not opt you in. Turn off access in Settings at any time.

**Temporary data.** A local warning uses a random reference. Browser session storage can contain the relevant tab and document IDs, host, reason, rule ID, expiry, reference and display state. The reference expires after ten minutes. A single-use continuation is tied to the tab and a fixed entry for at most 30 seconds. Expiry is enforced on read. Physical deletion can wait for the next event or worker wake if Chrome suspends a page. Leaving the page, closing the tab or withdrawing permission triggers cleanup. Browser restart clears session storage. The worker also tracks active document identifiers for deduplication in memory. It does not store the external URL, query, fragment, passwords or codes in warning state.

**Your choices.** Numbers are hidden until you ask to see them. No call or family notification is placed. People with access to this profile may still read local data. Chrome may maintain its own history and other browser records. Storage is not an encrypted vault. Use Settings → Privacy and data → Clear my settings to delete preferences, contacts, lists and session state and revoke optional access. Close old extension tabs to discard any previously displayed information. Uninstall through Chrome to remove the extension.

**External navigation.** Selecting an official link, personal start, reporting site or continuation contacts the destination through your browser. The site can receive network metadata and its own browser cookies. No source page details are appended. Chrome's own update and Safe Browsing traffic are independent. Error reporting is manual. Copy only the diagnostic code and send it to your distributor if you choose. No support address has been configured.

## 简体中文摘要

SafeNOW 只在本机工作，不上传网址、家人电话或设置，不同步、不追踪。基础禁访由 Chrome 执行。可选的自动提醒权限可接收完整导航网址，不查询历史记录库，不读取网页正文。提醒临时保存主机、规则和标签标识，十分钟后失效。一次继续最多有效三十秒。休眠时清理可能推迟到下次活动。Chrome 自身可能保存历史。共用电脑的人也可能看到本机资料。点击外部入口后，目标网站可收到正常网络信息。可在设置中撤销权限或清空本机数据。
