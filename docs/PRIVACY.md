# BlueWall privacy policy · version 1.6.0

**Check a link.** A pasted address is used only in the extension page to check built-in rules, local warning patterns and any verified cached list. BlueWall neither visits nor sends the pasted address and does not save it. The safety briefing has a packaged offline edition. Its separate update switch starts off. With the switch enabled, opening the briefing can request a fixed public GitHub URL at most once per 24 hours. GitHub can see ordinary network metadata including your IP address. BlueWall sends no visited addresses, identifiers or preferences, and stores only the briefing choice, update status and verified public edition. Choosing an official link or an article opens the named external site.


This extension runs locally in your regular desktop Chrome profile. There is no user account, synchronization, telemetry, advertising, server, automated report, profiling service, sale or sharing of data. It does not inspect web page text, typed passwords, mail, files, calls or device codes.

**Region and days.** A new installation uses English and covers the United States and Canada. Change either independently. We never infer your location. This profile stores a count and the most recent counted local date. A day counts once when protection is confirmed. Inactive or missed days are not filled in. Clearing personal data clears the count. The next active check can start again at one.

**List updates.** Until a release includes a trusted public key and approved source, the extension makes no list requests. Starting with 1.7.0, brand-new installations enable signed list updates by default and disclose this on the welcome screen. Existing profiles keep their previous update choice, including an absent (off) setting; settings imports do not enable downloads. The Settings switch disables updates. At Chrome startup, installation/update, browser activity, or when an extension screen requests status, an enabled profile may request the same fixed public JSON file from GitHub at most once per 24 hours. GitHub can see network metadata including your IP and browser origin. No cookies, visited addresses, region, contacts, preferences or identifiers are added by BlueWall. Downloads are verified locally. The last attempt, failure flag, signed public data, successful application time and rollback protection are stored locally. Turning updates off stops downloads. Clearing personal data resets online consent while public list data and the cooldown remain. Expiry is checked when the worker wakes or checks status.

**Basic mode.** Chrome applies your personal top-level network block rules using declarativeNetRequest. The extension uses storage for a first-install flag and your preferences, including selected brands, language, exact personal domains, names and up to two phone numbers. Only extension pages and the worker use these settings. Where Chrome supports it, we also restrict local storage to trusted contexts. Older Chrome versions lack this control. BlueWall has no content scripts or external messaging interface. Personal blocks also persist in Chrome's dynamic rule store. They remain until deleted, reset, cleared or uninstalled. Chrome also applies the regional and global sign-in patterns selected in Settings. These checks run without sending navigation addresses to the extension. Paused groups are saved locally. The optional public list is screened by BlueWall from Dragline data. Your browser never queries Dragline.

**Optional reminders.** Chrome's webNavigation permission allows receipt of full navigation URLs, including potentially sensitive components. Chrome may describe it as reading browsing history. BlueWall checks active top-level HTTP(S) destinations locally. It compares normalized hosts and, for designated sensitive hosts, paths. Postal, tax and money transfer checks also compare the first path segment on a host that mentions a covered brand. These checks ignore query strings and fragments and save no path. It uses document identity and URL equality to avoid replacing a different page. It does not query the history database or retain a browsing log. Closing the welcome page does not opt you in. Turn off access in Settings at any time.

**Temporary data.** A local warning uses a random reference. Browser session storage can contain the relevant tab and document IDs, host, reason, rule ID, expiry, reference and display state. The reference expires after ten minutes. A single-use continuation is tied to the tab and a fixed entry for at most 30 seconds. Expiry is enforced on read. Physical deletion can wait for the next event or worker wake if Chrome suspends a page. Leaving the page, closing the tab or withdrawing permission triggers cleanup. Browser restart clears session storage. A short-lived document ID and rule key help avoid duplicate reminders after a one-time continuation, including across worker restarts. It does not store the external URL, query, fragment, passwords or codes in warning state.

**Moving settings.** Only when you select Save a settings file, Chrome saves a local JSON file with language, brand choices and personal lists, including addresses you trust. It excludes contacts, navigation history, permission grants, group switches and temporary state. Anyone with the file can read it. Keep it private and delete it after moving. Clearing settings does not delete exported files. Imported exceptions are unchecked until you select them.

**Your choices.** Numbers are hidden until you ask to see them. No call or family notification is placed. People with access to this profile may still read local data. Chrome may maintain its own history and other browser records. Storage is not an encrypted vault. Use Settings → About and privacy → Clear my settings to delete preferences, contacts, lists and session state and revoke optional access. Close old extension tabs to discard any previously displayed information. Uninstall through Chrome to remove the extension.

**External navigation.** Selecting an official link, personal start, reporting site or continuation contacts the destination through your browser. The site can receive network metadata and its own browser cookies. No source page details are appended. Chrome's own update and Safe Browsing traffic are independent. Error reporting is manual. Copy only the diagnostic code and send it to your distributor if you choose. No support address has been configured.

## 简体中文摘要

基础拦截不需要查看您的浏览活动。您主动导出的设置文件含个人网站名单，不含联系人、授权和浏览记录。请妥善保管，用完后手动删除。BlueWall 只在本机工作，不上传网址、家人电话或设置，不同步、不追踪。基础禁访由 Chrome 执行。可选的自动提醒权限可接收完整导航网址，不查询历史记录库，不读取网页正文。提醒临时保存主机、规则和标签标识，十分钟后失效。一次继续最多有效三十秒。休眠时清理可能推迟到下次活动。Chrome 自身可能保存历史。共用电脑的人也可能看到本机资料。点击外部入口后，目标网站可收到正常网络信息。可在设置中撤销权限或清空本机数据。

新装默认英语、美加双选，不定位。只保存累计防护天数和最近计入的本地日期，不记录浏览明细。清空数据会清除统计，下一次检测到有效防护后重新计数。仅在版本包含名单公钥且您另行同意后，每 24 小时最多向 GitHub 请求一次固定的签名名单。GitHub 可看到 IP 地址等网络信息，不发送浏览网址、地区或设置。关闭在线更新后停止下载。

In 1.5.0 the optional daily download uses feeds/v3.json. Only GitHub Actions contacts the two additional [source projects](BANKS.md). Neither receives your browsing data from BlueWall.

## 1.4 local counts

The warning total is a single integer, updated once per visible warning context, not per reload. It contains no URL, hostname, timestamp or identifier. The existing short-lived session state marks a warning as counted. Clear personal data to reset the count and days. Rule counts come from active rulesets and installed rules. No browsing data is used for model training. The first research model is excluded. The second model is bundled but off by default.

本地只新增提醒总次数，不记录浏览网址、提醒时间或用户标识。同一次提醒刷新不重复计数。清除个人数据可重置统计。第二版实验模型默认关闭，仅在本机运行，训练不使用用户浏览数据。

The 1.5 health check remembers whether reminders were authorized and whether access was lost. Those flags and the tab indicator do not store a browsing log. Clear personal data resets both flags.

Advanced users can separately opt into local model hints. Only a boolean consent flag is saved. Domain labels are scored in memory and never sent to an AI service.


BlueWall was previously named SafeNOW. This change keeps existing local data and update choices. For privacy questions use [project support](../SECURITY.md). Never post personal information, private URLs or codes in public issues.
