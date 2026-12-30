# AI hint threshold review

Run `node maintenance/ai-thresholds.js` with Node 24. Counts below are labels reaching the indicated score. Each row contains 160 deliberately challenging synthetic labels.

| Label type | 0.98 | 0.99 |
|---|---:|---:|
| Educational suffix |128|116|
| Numeric suffix |141|139|
| Educational suffix, reversed order and new endings |136|128|
| Numeric suffix, reversed order and new endings |153|144|

The second pair was checked after choosing the candidate threshold. Raising it suppressed eight educational examples and nine numeric examples. Neither suffix establishes intent. Keep 0.98 and leave the model opt-in. These are sensitivity checks, not estimates of live precision or recall.

A separate check of the first 799 entries of CISA's current-full.csv found two raw scores at or above 0.98, both also above 0.99. Neither passed the two keyword gates. This is an alphabetical convenience sample and may overlap prior validation data. No user browsing data was used.

Before changing the model, collect independently labeled benign and phishing samples, separate by registered domain and collection date, remove training overlap and compare both false alerts and missed detections with the full extension logic.
