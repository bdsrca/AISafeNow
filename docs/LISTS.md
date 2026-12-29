# Risk list maintenance · 1.2

**Review only.** [Dragline](https://github.com/spider-rs/dragline) explicitly dedicates its data to CC0. Approval covers obtaining and screening data only. There are zero approved production hosts, no production signing key and no independent extension downloads. The extension continues to use the built-in rules. No candidate or research link is requested by the extension.

## Daily review

[Review risk data](https://github.com/bdsrca/AISafeNow/actions/workflows/data.yml) runs on the public main repository at 07:27 UTC daily or by manual dispatch. The standard Linux job is read-only. It runs synthetic tests, resolves a single Git revision, compares the raw LICENSE, README and POLICY against reviewed SHA-256 values, and reads a bounded JSON snapshot from that revision. No downloaded code runs. No report links or listed hosts are visited. Only counts, dates, revision, status and digests reach the summary. There are no feed artifacts, signing steps, paid integrations or automatic releases. The tool can run locally with `node maintenance/dragline.js` after `npm ci --ignore-scripts`.

- Review the summary daily. Compare the selection digest to the last successful run. Missing hosts or an active batch expiring within 48 hours require review, and CI exits unsuccessfully to draw attention. On failure, inspect the job and keep the prior signed batch only while still valid. A successful review is not a protection update.
- A changed license, policy or README, an invalid citation, a malformed feed, an empty selection, excessive size or volume drift beyond ±20% of either reviewed baseline stops intake. Check the changes manually before revising hashes or baseline counts. Review the source and renew the registry date every 90 days. Do not renew automatically. See the [source decision](SOURCE-REVIEW.md).
- Check Actions monthly for missed runs. GitHub may delay schedules or disable them after 60 days without repository activity. If needed re-enable the workflow and dispatch manually. If the repository becomes private, the scheduled job is skipped. Do not add a paid runner or billing fallback.

## Private review

Use the latest successful run's commit as REVISION. On a maintainer computer connected to the internet, run `node maintenance/dragline.js REVISION /private/snapshot.json` outside CI. Use a new file in a private directory outside the checkout. The tool refuses a revision that is no longer current. Confirm the selection and data hashes against Actions. Transfer the reviewed snapshot separately to the offline machine. Never open an untrusted target to check it.

Review the dated public report independently. Verify that the exact host is still exclusively malicious, suitable for delayed expiry and safe to block in the selected region. Exclude disputed ownership, shared infrastructure and any case with insufficient evidence. Store the reason, date and correction history privately. If no row qualifies, publish nothing.

For Dragline set source to `dragline`, sourceVersion to `d-` followed by the 40-character commit, selection to the run's selection digest and each approved row's ref to its matching report ID. The offline input must match the snapshot. The check window is 48 hours from 00:00 UTC on the review date. Use one batch expiry at most seven days from issue and no later than the source entries. This is an upper bound, not a promise of exact cleanup. Use a higher version for corrections. A whole-list withdrawal does not need a fresh snapshot. Never replace a private approval with an automated flag.

## Intake

The [OpenPhish terms](https://openphish.com/terms.html) restrict third-party distribution and derivative works. No separate authorization is on file. Review [the registry](../maintenance/sources.json). A false flag means permission has not been established. Record affirmative commercial, automatic retrieval and redistribution rights, provenance, rate limits, credit and withdrawal procedure before activating any source. PhishTank refers to [Cisco terms](https://www.cisco.com/c/en/us/about/legal/cloud-and-software/end_user_license_agreement.html). A statement about free commercial use does not establish permission to mirror an entire feed. No upstream licenses were assumed. Other sources stay off.

Keep source data outside Git. Use an isolated offline workstation. The reviewed JSON adapter accepts one source at a time, no raw URLs. Require documented exclusive ownership, review and suitability for delayed expiry. Reject uncertain shared hosts, subdomains, private suffixes, official sites and duplicates. This edition targets exact registrable domains marked global, CA or US. Do not supply strict deadlines.

1. Register the approved source and public key in src/trust.json. Keys map key IDs to base64 DER SPKI P-256 public keys. Keep the private key offline and outside the checkout. Deploy new public keys before switching signers. Remove revoked IDs through an approved extension upgrade.
2. Prepare a reviewed local file with source, version, sourceVersion, keyId, issued, expires and entries. Times are UTC epoch milliseconds. Each row needs host, source, reviewed, reviewedAt, exclusive, strictExpiry, expires and region. Region must be `global`, `CA` or `US`. Use the same expiry for all entries and the batch. The signed channel is `safenow-na-v2`. Earlier test bundles are rejected. The browser verifies all rows before applying the selected regions and global entries. Changing regions also filters the last verified batch when automatic updates are paused. Set reviewed and exclusive true, strictExpiry false. A first batch needs firstApproved. Unexpected zero or growth above 20% stops processing. Reassess unusual changes independently. Record approvals, additions, removals and corrections in the private review log.
3. Run `node maintenance/intake.js /offline/review.json /offline/threat-data.json /offline/snapshot.json`. The bounded adapter strips metadata, sorts hosts and emits compact UTF-8. Review the aggregate changes. Do not commit the input.
4. On the signing machine run `node maintenance/sign.js sign /offline/threat-data.json /offline/key.pem /offline/data.sig`. The detached signature covers the exact file bytes using ECDSA P-256 with SHA-256 and 64-byte IEEE P1363 encoding. Never put private material into CI or test profiles.
5. Run `node maintenance/sign.js attach /offline/threat-data.json /offline/data.sig /offline/trust.json`. Review and replace src/trust.json only after approval. The package embeds base64 bytes and signature for offline Web Crypto verification with no fetch. Rebuild, review ZIP, test, and issue a higher extension version. A replacement of both code and trusted keys requires platform and repository safeguards.

## Recovery

A higher signed version with revoke and withdrawalApproved set true and an empty entries array withdraws the whole list. Use a higher corrected version for individual removals. Pausing automatic application preserves the last valid set but allows complete withdrawal and expiry cleanup. The worker verifies on wake, installation, upgrade and status checks. Without alarms, expired rules can persist until Chrome runs the worker. The first expired entry disables the batch conservatively.

Public dynamic IDs start at 1100000000. Personal IDs are below 1000200000. The 850-rule maximum reserves room for personal rules within the regular-expression limit. The worker records pending data, applies one change set, reads the rules back and records the active digest and version. Storage or application errors must be investigated before trusting list status. Preserve the last verified version and do not erase rollback metadata to fix a failed update. No production list has been exercised.

## 中文维护摘要

Dragline 已通过候选来源审核。每天自动筛选，名单未发布。先核实独占恶意用途、时效和适用地区，再由维护者离线签名。私钥不得进入仓库、云端工作区或 CI。浏览器休眠时到期清理可能延后。
