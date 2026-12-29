# How the optional list works in 1.2.2

Turn on list updates in Settings to check for a signed file once a day when Chrome is running. GitHub sees the request and your IP. The extension never sends your browsing history or checks a visited address against an online service. It uses the existing permissions and a single file, feeds/v2.json. Users on 1.2.1 keep the separate delivery feed.

The public GitHub Actions job runs at 08:17 UTC, after the delivery job. It uses the existing repository key and write permission. No paid service, personal API token, new server or Chrome permission is needed. Public runner availability and upstream terms can change.

## Review rules

- Download only [PhishDestroy Primary Content](https://github.com/phishdestroy/destroylist) and [Phishing.Database ACTIVE](https://github.com/Phishing-Database/Phishing.Database) at fixed revisions per run. Check project MIT license texts against maintenance/bank-notices.json. Keep both notices in the signed payload and package. See [attribution](NOTICE.txt). The sources may share reports.
- One source plus an exact bank or payment brand pattern and a specific lure can qualify. Never visit a listed site. Reject official catalog domains, shared hosting, private suffixes, subdomains and path-only indicators. An automated match can be wrong. No claim of manual verification or independent confirmation.
- Check timestamps, input volume, file layout, syntax and the source review date. Stop on failure. Cap financial entries at 80 and subsequent additions at 10 per publication. Rebuild from current matches, removing withdrawals. Include up to 20 unexpired verified [delivery entries](LISTS.md). Expire within 72 hours or by the delivery deadline, whichever comes first.
- Verify signature and scope again in Chrome. Apply region and bank pause locally. An invalid update leaves the last valid list in place until expiry. Built-in protection remains separate. If a site is incorrectly blocked, pause the bank group or disable use of the list and report just the hostname, without account details.

## Maintenance

Check the combined list Actions summary for revisions and counts. No candidate URLs are printed. To stop publishing, disable the combined workflow. The server cannot force an offline browser to refresh. Review source terms before 2027-03-29 and update the registry date after review. Unusual changes require review. The older delivery workflow has its own review cycle. Never copy the signing secret into an issue or local config.
