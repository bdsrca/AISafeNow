# Offline experiment, not approved for reminders

2026-12-29 · SafeNOW 1.4.0. The experimental classifier is excluded from Chrome, the list publisher and automatic retraining. It cannot warn or block. No AI service, new browser permissions or browsing telemetry. The score is not a calibrated probability.

## Frozen inputs

Use local copies outside the repository. Never visit any listed address.

- [CISA dotgov-data](https://github.com/cisagov/dotgov-data/tree/3443e91e1e2027e1106804ef9707e4d55287eaf0) gov.txt (CC0). Delegated government names are a limited proxy for legitimate names.
- [PhishDestroy](https://github.com/phishdestroy/destroylist/tree/d2a9dce2cb52eb49a15bc46079c4b1ad0c8212cf) dns/content_active.txt for positive examples.
- [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database/tree/a8f9fc1a7aa27513449e18f7d34419fe96054d72) phishing-domains-ACTIVE parts 1 and 2 for an external check. Both public feed projects provide MIT terms. See maintenance/bank-notices.json for notices. Confirm rights for any new training set before use. A listing is a weak label, not a verified incident.
- The SafeNOW catalog is reserved for testing and excluded from fitting. Only the ASCII label is used. Remove conflicts, split by label using SHA-256 first byte below 52 for holdout. Different domains can share a label. Similar campaigns may span the split. Neither feed can establish real world precision.

## Reproduce locally

In a disposable checkout with npm dependencies installed and Python with NumPy, SciPy and scikit-learn 1.8.0, run the following from the repository root. Never commit input or intermediate files.

```sh
python maintenance/prepare.py /data/gov.txt /data/content_active.txt /data/phishing-domains-ACTIVE1.txt /data/phishing-domains-ACTIVE2.txt
OPENBLAS_NUM_THREADS=1 python maintenance/train.py
```

Character 2–4 grams with boundary markers, 8,192 binary hashed features, balanced logistic regression on 13,777 government and 16,373 suspect labels. At the fixed 0.98 threshold, the rounded model yielded the following counts.

| Held-out set | Flagged | Total |
| --- | ---: | ---: |
| Government | 12 | 3,523 |
| Official catalog | 11 | 93 |
| Suspected phishing | 1,860 | 4,056 |
| Other feed, unseen labels | 3,397 | 9,999 |

76,266 bytes. Local JS scoring took about 0.006 ms at p95 in one Node run on 10,000 labels. This measures only scoring, not navigation latency. The large disparity between the two negative sets is consistent with sampling bias. Do not tune on these holdouts and call them independent again.

## Decision

Reject for production. Before reconsidering, require rights review, a new representative Canadian and US sample separated by time, domain and campaign, no official-site alerts, a one-sided 95% upper false-positive bound below 0.01% (roughly 30,000 independent negatives even with zero errors), measured positive coverage and a browser benchmark. Any future trial must be opt-in, warning only, require corroborating evidence and ship in a reviewed extension build.
