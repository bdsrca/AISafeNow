# Risk list maintenance · 1.2

**Production status — BLOCKED.** There is no approved feed, production public key or signed list. The source review job runs only by manual dispatch on main. It reports eligibility and counts. It makes no feed requests, signs nothing and cannot publish. Run `node maintenance/intake.js` for the same check.

## Intake

The [OpenPhish terms](https://openphish.com/terms.html) restrict third-party distribution and derivative works. No separate authorization is on file. Review [the registry](../maintenance/sources.json). A false flag means permission has not been established. Record affirmative commercial, automatic retrieval and redistribution rights, provenance, rate limits, credit and withdrawal procedure before activating any source. PhishTank refers to [Cisco terms](https://www.cisco.com/c/en/us/about/legal/cloud-and-software/end_user_license_agreement.html). A statement about free commercial use does not establish permission to mirror an entire feed. No upstream licenses were assumed. Daily scheduling and automated provider retrieval remain off pending rights and quota confirmation.

Keep source data outside Git. Use an isolated offline workstation. The reviewed JSON adapter accepts one source at a time, no raw URLs. Require documented exclusive ownership, review and suitability for delayed expiry. Reject uncertain shared hosts, subdomains, private suffixes, official sites and duplicates. This edition targets exact registrable domains marked global, CA or US. Do not supply strict deadlines.

1. Register the approved source and public key in src/trust.json. Keys map key IDs to base64 DER SPKI P-256 public keys. Keep the private key offline and outside the checkout. Deploy new public keys before switching signers. Remove revoked IDs through an approved extension upgrade.
2. Prepare a reviewed local file with source, version, sourceVersion, keyId, issued, expires and entries. Times are UTC epoch milliseconds. Each row needs host, source, reviewed, reviewedAt, exclusive, strictExpiry, expires and region. Region must be `global`, `CA` or `US`. Use the same expiry for all entries and the batch. The signed channel is `safenow-na-v2`. Earlier test bundles are rejected. The browser verifies all rows before applying the selected regions and global entries. Changing regions also filters the last verified batch when automatic updates are paused. Set reviewed and exclusive true, strictExpiry false. A first batch needs firstApproved. Unexpected zero or growth above 20% stops processing. Reassess unusual changes independently. Record approvals, additions, removals and corrections in the private review log.
3. Run `node maintenance/intake.js /offline/review.json /offline/threat-data.json`. The bounded adapter strips metadata, sorts hosts and emits compact UTF-8. Review the aggregate changes. Do not commit the input.
4. On the signing machine run `node maintenance/sign.js sign /offline/threat-data.json /offline/key.pem /offline/data.sig`. The detached signature covers the exact file bytes using ECDSA P-256 with SHA-256 and 64-byte IEEE P1363 encoding. Never put private material into CI or test profiles.
5. Run `node maintenance/sign.js attach /offline/threat-data.json /offline/data.sig /offline/trust.json`. Review and replace src/trust.json only after approval. The package embeds base64 bytes and signature for offline Web Crypto verification with no fetch. Rebuild, review ZIP, test, and issue a higher extension version. A replacement of both code and trusted keys requires platform and repository safeguards.

## Recovery

A higher signed version with revoke and withdrawalApproved set true and an empty entries array withdraws the whole list. Use a higher corrected version for individual removals. Pausing automatic application preserves the last valid set but allows complete withdrawal and expiry cleanup. The worker verifies on wake, installation, upgrade and status checks. Without alarms, expired rules can persist until Chrome runs the worker. The first expired entry disables the batch conservatively.

Public dynamic IDs start at 1100000000. Personal IDs are below 1000200000. The 850-rule maximum reserves room for personal rules within the regular-expression limit. The worker records pending data, applies one change set, reads the rules back and records the active digest and version. Storage or application errors must be investigated before trusting list status. Preserve the last verified version and do not erase rollback metadata to fix a failed update. No production list has been exercised.

## 中文维护摘要

目前没有获准再分发的来源或生产签名公钥。仅手动检查来源资格，不自动抓取。先核实授权和归属，再离线审核、签名、验签。私钥不得进入仓库或 CI。轮换时先部署新公钥。撤回使用更高签名版本。浏览器休眠时到期清理可能延后。
