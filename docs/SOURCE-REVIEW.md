# SafeNOW 免费名单审核记录

**2026-12-29 · 快递钓鱼专项。** 本次核对 [Dragline 快照](https://github.com/spider-rs/dragline/tree/00164c29b59d8a9c7b60f7712a6b68329b04befd) 共 549 条，初筛 256 条。严格筛选得到两条，分别冒充 USPS 和 FedEx，两者均列于 [FortiGuard 原始报告第 7 页](https://www.fortinet.com/content/dam/fortinet/assets/threat-reports/threat-report-holiday-season-cyber-2026.pdf#page=7)。未访问候选网站，报告不能证明当前所有权。自动流程只比对引用信息，不逐篇验证原文。

## 为什么选 Dragline

[原始说明](https://github.com/spider-rs/dragline/blob/3a1dde7fc4b320b661e23c309030b5f2c181a3b8/README.md) 明确将 data 和 dist 数据按 [CC0 1.0](https://github.com/spider-rs/dragline/blob/3a1dde7fc4b320b661e23c309030b5f2c181a3b8/LICENSE) 发布，允许复制、修改、再分发和商用，并提供订阅方式。本项目保留来源和版本方便纠错，不复制第三方报告正文。CC0 不担保准确性，也不消除第三方权利。

[收录标准](https://github.com/spider-rs/dragline/blob/3a1dde7fc4b320b661e23c309030b5f2c181a3b8/POLICY.md) 要求精确标识、公开报告、日期和人工批准，排除限制再分发的名单。上游域名最多保留 180 天。该项目历史较短，覆盖全球，不能据此推算美国或加拿大的检出率。来源许可和单条域名是否适合拦截分别审核。

| 备选来源 | 决定 |
|---|---|
| [ScamSniffer](https://github.com/ScamSniffer/scam-database#license) | 数据明确为 GPL-3.0，可按许可再分发。仅覆盖加密货币诈骗，公开版延迟七天。未完成许可兼容和分发义务审核，暂不合并。 |
| [Phishunt](https://github.com/0xDanielLopez/phishunt-feed) | 声明 CC0，同时使用多个外部源，包括 OpenPhish。上游权利需要逐项确认。 |
| [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database) | 仓库标明 MIT 并建议集中下载后分发，聚合上游和具体数据文件权利仍需核实。 |
| [OpenPhish](https://openphish.com/terms.html) | 免费版条款限制向第三方分发和制作衍生数据，不接入。 |

## 首次实测

上游提交 `3a1dde7fc4b320b661e23c309030b5f2c181a3b8`，详见[脱敏结果](source-summary.json)。只处理主机记录，忽略浏览器扩展 ID。以下数字会随日期变化。

| 项目 | 数量 |
|---|---:|
| 主机记录 | 553 |
| 其他类别，未纳入本次钓鱼及诈骗筛查 | 246 |
| 已过期或七天内到期 | 13 |
| 未通过域名、共享平台或安全边界检查 | 38 |
| 待人工复核 | 256 |
| 已发布至扩展 | 0 |

## 责任与成本

- [每日任务](https://github.com/bdsrca/AISafeNow/actions/workflows/data.yml) 于 UTC 07:27 在公开仓库运行。每次解析一次 Git 引用、读取三个许可相关文件和一份数据，无需付费数据接口。配置专用 GitHub Secret 后，任务可以写入签名名单。扩展用户单独同意后才请求名单。用户网址不会被送去查询。
- 依据 [GitHub 计费说明](https://docs.github.com/en/billing/concepts/product-billing/github-actions)，公开仓库使用标准托管运行器免费。新增任务不使用缓存或制品，仓库转私有则跳过。受限或不可用时停止，不转付费。人工审核和纠错仍需时间。
- 关注任务失败通知，出现撤回、到期或条款改变时优先处理。每月检查[定时任务](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)是否停用，每 90 天重新审查许可。首次复核截止 2027-03-29 UTC。操作步骤见[维护手册](LISTS.md)。
- 签名人需在自己控制的离线设备保管私钥，仅在正式扩展中登记公钥。首批逐条核实，误封用更高版本修正或整批撤回。当前没有生产签名公钥。未配置公钥或未经用户同意时浏览器不联网取名单，不能即时撤回，不能承诺每日生效。名单更新慢于风险变化时，宁可暂不启用。
