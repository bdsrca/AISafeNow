For version 1.2.2 see [combined updates](BANKS.md). The v1 delivery job below still serves 1.2.1 and supplies verified delivery entries to v2.

# SafeNOW list maintenance

## One-time setup for the delivery list

The public repository runs [the daily workflow](https://github.com/bdsrca/AISafeNow/actions/workflows/data.yml) at 07:27 UTC. It previews candidates until a dedicated public key is pinned. Use Node 24 and GitHub CLI signed in as a repository admin on a trusted computer. Start from an updated, reviewed main checkout. No npm install is required for setup.

```sh
node maintenance/enable-auto.js
```

The command checks the public repository, admin access, workflow and empty trust settings. It creates a fresh P-256 key in memory and passes it through stdin to `gh secret set SAFENOW_DELIVERY_KEY` for bdsrca/AISafeNow. It commits only the public key and approved source to main and requests the first run. It does not replace existing trust or an existing secret. A local .safenow-public-pin.json contains only the public half. If the public commit fails after the secret was stored, retry from the same checkout. On a protected branch, submit that public pin via normal review. Do not weaken branch protections. If dispatch fails after pinning, run data.yml manually or wait for the schedule.

Check the Actions summary for “Published verified list”. Confirm the new file is present at feeds/v1.json. Pull main again, build and test the extension containing the pin, and distribute it. Old ZIP installations need this upgrade once. For versions through 1.6.2, online updates require the user's explicit opt-in. Version 1.7.0 enables updates for new profiles only. Routine list changes then need no extension release.

## What the scheduled job can do

The workflow runs on main only in this public repository. Its job has contents write permission. It checks out without persisted credentials. Only the signing step is given the delivery key. Only the final push step receives the write token via GH_TOKEN. It commits just feeds/v1.json, without forcing a push. Protect main and workflow changes, restrict who can change workflows and monitor failed runs. A repository secret can be used by other authorized workflows. Never upload an offline key.

- Dragline supplies CC0 facts. Pin the source revision per run and check its license, policy and README hashes. Never visit listed sites. Only exact phishing records with recognized Fortinet, Microsoft or Netcraft report paths qualify. The check validates citation metadata. It does not read future reports or confirm current domain ownership. The source and cited publisher are not two independent feeds.
- Accept only a delivery action and a courier name separated by one hyphen on selected suffixes. USPS applies to the US, Canada Post to Canada, FedEx and DHL to both. Exclude official sites and shared infrastructure. A report must cover the next three days within a 60-day age limit. See [the shared client policy](../src/auto-policy.js). Other categories remain outside the automatic channel.
- Allow two additions per run and 20 total. A signed batch lasts 72 hours. Renew unchanged entries when 36 hours or less remain. A valid screen dropping a domain removes it. A valid screen dropping all previously eligible domains signs a withdrawal. Do not issue an empty first batch. Invalid input, source drift, stale license review, key mismatch or conflicting history stops the run. No automatic promotion of an offline feed.
- Extensions check the pinned public key, scope, expiry, version and signature locally. In an incident disable the workflow, remove the automation secret and ship a build removing the pin. For false positives suspend publication and correct the policy or source before resuming. Cached data expires on worker wake. Online and offline feeds share one version counter. Use a higher epoch millisecond version for a manual correction.
- Review changes to the upstream terms and abnormal volume. The source registry requires a 90-day review, initially by 2027-03-29 UTC. Check the workflow after long inactivity. GitHub may disable scheduled runs following 60 days without repository activity.

## Offline signing alternative

The following procedure is separate from daily automation. Do not reuse its private key in Actions. Run the local screening command against the current pinned upstream revision. The source check intentionally fails on significant volume or terms changes.

## Private review

Use the upstream commit from the latest successful screening summary as REVISION. On a maintainer computer connected to the internet, run `node maintenance/dragline.js REVISION /private/snapshot.json` outside CI. Use a new file in a private directory outside the checkout. The tool refuses a revision that is no longer current. Confirm the selection and data hashes against Actions. Transfer the reviewed snapshot separately to the offline machine. Never open an untrusted target to check it.

Review the dated public report independently. Verify that the exact host is still exclusively malicious, suitable for delayed expiry and safe to block in the selected region. Exclude disputed ownership, shared infrastructure and any case with insufficient evidence. Store the reason, date and correction history privately. If no row qualifies, publish nothing.

For Dragline set source to `dragline`, sourceVersion to `d-` followed by the 40-character commit, selection to the run's selection digest and each approved row's ref to its matching report ID. The offline input must match the snapshot. The check window is 48 hours from 00:00 UTC on the review date. Use one batch expiry at most seven days from issue and no later than the source entries. This is an upper bound, not a promise of exact cleanup. Use a higher version for corrections. A whole-list withdrawal does not need a fresh snapshot. Never replace a private approval with an automated flag.

## Intake

The [OpenPhish terms](https://openphish.com/terms.html) restrict third-party distribution and derivative works. No separate authorization is on file. Review [the registry](../maintenance/sources.json). A false flag means permission has not been established. Record affirmative commercial, automatic retrieval and redistribution rights, provenance, rate limits, credit and withdrawal procedure before activating any source. PhishTank refers to [Cisco terms](https://www.cisco.com/c/en/us/about/legal/cloud-and-software/end_user_license_agreement.html). A statement about free commercial use does not establish permission to mirror an entire feed. No upstream licenses were assumed. Other sources stay off.

Keep source data outside Git. Use an isolated offline workstation. The reviewed JSON adapter accepts one source at a time, no raw URLs. Require documented exclusive ownership, review and suitability for delayed expiry. Reject uncertain shared hosts, subdomains, private suffixes, official sites and duplicates. This edition targets exact registrable domains marked global, CA or US. Do not supply strict deadlines.

1. Register the approved source and public key in src/trust.json. Keys map key IDs to base64 DER SPKI P-256 public keys. Keep the private key offline and outside the checkout. Deploy new public keys before switching signers. Remove revoked IDs through an approved extension upgrade.
2. Prepare a reviewed local file with source, version, sourceVersion, keyId, issued, expires and entries. Times are UTC epoch milliseconds. Each row needs host, source, reviewed, reviewedAt, exclusive, strictExpiry, expires and region. Region must be `global`, `CA` or `US`. Use the same expiry for all entries and the batch. The signed channel is `safenow-na-v2`. Earlier test bundles are rejected. The browser verifies all rows before applying the selected regions and global entries. Changing regions also filters the last verified batch when automatic updates are paused. Set reviewed and exclusive true, strictExpiry false. A first batch needs firstApproved. Unexpected zero or growth above 20% stops processing. Reassess unusual changes independently. Record approvals, additions, removals and corrections in the private review log.
3. Run `node maintenance/intake.js /offline/review.json /offline/threat-data.json /offline/snapshot.json`. The bounded adapter strips metadata, sorts hosts and emits compact UTF-8. Review the aggregate changes. Do not commit the input.
4. On the signing machine run `node maintenance/sign.js sign /offline/threat-data.json /offline/key.pem /offline/data.sig`. The detached signature covers the exact file bytes using ECDSA P-256 with SHA-256 and 64-byte IEEE P1363 encoding. Never put private material into CI or test profiles.
5. For independent updates run `node maintenance/sign.js publish /offline/threat-data.json /offline/data.sig /offline/v1.json`. This verifies the signature against the pinned public key, checks that the version increases, and emits just the signed envelope. Transfer only that file. Review and merge it at `feeds/v1.json` on main. The public file contains the reviewed domains in recoverable form. Never include private review notes. Keep the previous public file in the checkout during intake and signing so growth and rollback checks use the last publication. The daily review uses the same history, including expired entries for comparison only.
6. For a bundled snapshot use the existing `attach` mode instead of `publish`, review the resulting trust.json and package a new extension version. A first public key or a key change always needs a new extension build. The remote file cannot provision trust. After the first deployment, routine data refreshes do not require distributing a new ZIP.

## Online delivery

The only permitted fetch target is [the public envelope](https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v1.json). It is intentionally absent until publication. Use a public repository with CORS enabled and no redirects. No API tokens, private URLs, paid fallback, background alarms or external scripts are used. The worker limits each response to 351,000 decoded bytes and cancels after 10 seconds. It does not submit user information. GitHub receives ordinary request metadata. See [privacy](PRIVACY.md).

Only after an approved source and a public key are packaged does Settings offer online updates. New installs since 1.7.0 enable updates and disclose this in Welcome. Existing profiles can enable once and confirm the disclosure. A previous bundled-list setting never grants online consent. Chrome startup, installation, consenting or opening extension screens can initiate a check, at most once per 24 hours per profile. In 1.7.0, tab completion may trigger the same rate-limited check without reading tabs or addresses. There is no exact schedule. After a failed check the last verified unexpired data remains in use, subject to worker wake and revalidation. Last update means when a different signed version was applied. ZIP software upgrades remain manual.

For manual publication, keep the offline signing key offline, add the public SPKI and approved source to the package, stage a reviewed signed file and test its public availability with a clean test profile before wide distribution. Run `npm run qa:smoke` before release and confirm a new list, a withdrawal and a paused profile. The browser test uses temporary keys and loopback HTTPS only. It cannot verify live GitHub availability.

## Recovery

A higher signed version with revoke and withdrawalApproved set true and an empty entries array withdraws the whole list. Use a higher corrected version for individual removals. Pausing preserves the last valid set and stops requests. Expiry and bundled withdrawals are still checked locally. Remote withdrawals wait until online checks resume. The worker verifies on wake, installation, upgrade and status checks. Without alarms, expired rules can persist until Chrome runs the worker. The first expired entry disables the batch conservatively.

Public dynamic IDs start at 1100000000. Personal IDs are below 1000200000. The 850-rule maximum reserves room for personal rules within the regular-expression limit. The worker records pending data, applies one change set, reads the rules back and records the active digest and version. Storage or application errors must be investigated before trusting list status. Preserve the last verified version and do not erase rollback metadata to fix a failed update. Verify production delivery separately from the isolated browser tests.

## 中文维护摘要

自动签名仅适用于有限的假快递域名。首次设置使用独立密钥，离线密钥不得上传。配置完成后需发布含公钥的扩展。遇到来源异常、许可到期或签名错误时停止发布，等待复核。
