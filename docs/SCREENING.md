# SafeNOW 1.3 screening

With online updates enabled, Chrome requests feeds/v3.json at most once per day on activity. The same Actions run builds v2 and v3 from the same two public snapshots plus the verified legacy delivery list. No new data providers, runtime services or extension permissions. The [existing review and license checks](BANKS.md) apply. The two projects can share reports.

## Blocking

V3 keeps the old entries and accepts up to 500 extra exact registrable hosts. At least one current source must list each new host. The label must match a reviewed brand and an exact lure or a specific numbered account impersonation pattern. The same label, group and region constraints run in the publisher and the client. Source membership is checked by the publisher. A signature authenticates the publisher, not the accuracy of a report.

No subdomain expansion, shared hosting, wildcard, path or IP rules. Stop on unexpected growth (over 50 extra additions after initial publication), malformed inputs or verification failure. A failed run leaves the previous files in place until expiry. Chrome removes expired rules on its next check. Pausing a category removes its signed rules locally. To report a false block, share only the hostname, never a full login link. Turn off use of lists to remove the list rules.

## Reminders

With optional navigation access, 1.3 checks a small set of exact brand spellings and one-character substitutions beside a specific action. Examples include AI installers, browser update tricks and false human-verification prompts. Existing sensitive-page checks still take precedence. These new heuristics inspect hostname labels only. They never add a block rule. A reminder can appear after a page starts loading. SafeNOW does not read the page, clipboard, commands, downloads or installed skills.

The new tests cover official addresses, unrelated words, query strings, private hosting, region exclusions, trusted exceptions, category changes and revocations. Synthetic controls catch regressions. They cannot estimate the real-world false positive rate. No browsing telemetry is collected.
