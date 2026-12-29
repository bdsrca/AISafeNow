import assert from "node:assert/strict";
import test from "node:test";
import { day, autoKey, withinScope } from "../src/auto-policy.js";
import { hash, source } from "../maintenance/dragline.js";
import { plan } from "../maintenance/auto.js";
const now = Date.parse(source.checkedAt) + 3600000;
const first = { entries: [], version: 0 };
const row = { host: "redelivery-usps.com", category: "phishing",
  published: source.checkedAt, expires: now + 120 * day,
  report: "https://www.fortinet.com/blog/threat-research/test" };
function sample(entries, t = now) {
  return { entries, summary: { status: "REVIEW_ONLY", commit: source.commit,
    selection: hash(JSON.stringify(entries)), checked: new Date(t).toISOString().slice(0,10) } };
}
test("approved scope, duplicate run, renewal and complete withdrawal", () => {
  const feed = plan(sample([row]), first, now);
  assert.equal(feed.entries[0].region,"US");
  assert.equal(feed.keyId,autoKey);
  assert.equal(plan(sample([row]), feed, now+1),null);
  const later = now + 2 * day;
  assert.equal(plan(sample([row], later), feed, later).version,later);
  const withdrawn = plan(sample([]), feed, now+1);
  assert.equal(withdrawn.revoke,true);
  assert.equal(plan(sample([]),withdrawn,now+2),null);
  assert.equal(plan(sample([row],now+58*day),feed,now+58*day).revoke,true);
});
test("untrusted references, unverifiable snapshots and arbitrary domains fail closed", () => {
  for (const patch of [{category:"scam"},{host:"usps.com"},{host:"usps-login.com"},
    {host:"redelivery-usps.com.example.org"}, {report:"https://www.fortinet.com.evil.org/blog/threat-research/test"},
    {report:"https://www.fortinet.com/blog/threat-research/test?query"}])
    assert.equal(plan(sample([{...row,...patch}]),first,now),null);
  const bad = sample([row]);
  bad.summary.status = "HOLD";
  assert.throws(()=>plan(bad,first,now));
  assert.throws(()=>plan(sample([row]),{ ...first,version:1,keyId:"offline" },now));
  assert.throws(()=>plan(sample(["dhl-redelivery.net","fedex-shipmentid.com","usps-redelivery.org"]
    .map(host=>({...row,host}))),first,now));
  const signed = plan(sample([row]),first,now);
  for (const patch of [{version:now+1000},{expires:now+4*day},{source:"other"},
    {entries:[{host:"example.org",region:"global"}]},
    {entries:[{host:row.host,region:"CA"}]}]) assert(!withinScope({...signed,...patch}));
});
