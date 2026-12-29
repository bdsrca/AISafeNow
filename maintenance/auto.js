import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { autoKey, day, deliveryRegion, withinScope } from "../src/auto-policy.js";
import { safeTarget, verifyList } from "../src/threat.js";
import data from "../src/data.json" with { type: "json" };
import trust from "../src/trust.json" with { type: "json" };
import { inspect, hash, source, eligible } from "./dragline.js";
import { previousList } from "./history.js";

// Only narrowly scoped, dated phishing reports from vetted publisher paths.
// These URLs are identifiers. Never visit links supplied in a feed.
const publishers = [
  /^https:\/\/www\.fortinet\.com\/(?:content\/dam\/fortinet\/assets\/threat-reports\/threat-report-[a-z0-9-]+\.pdf|blog\/threat-research\/[a-z0-9-]+)$/,
  /^https:\/\/www\.microsoft\.com\/en-us\/security\/blog\/\d{4}\/\d\d\/\d\d\/[a-z0-9-]+\/$/,
  /^https:\/\/www\.netcraft\.com\/blog\/[a-z0-9-]+\/?$/,
];
export function plan(snapshot, previous, now = Date.now()) {
  const { summary, entries } = snapshot;
  assert(eligible(source, now) && summary.status === "REVIEW_ONLY");
  assert(summary.selection === hash(JSON.stringify(entries)));
  assert(summary.checked === new Date(now).toISOString().slice(0, 10));
  assert(/^[a-f0-9]{40}$/.test(summary.commit));
  assert(!previous.version || (previous.keyId === autoKey && previous.version < now),
    "Manual feed or clock conflict");
  const rows = [];
  for (const e of entries) {
    const region = deliveryRegion(e.host);
    if (!region || e.category !== "phishing" || !publishers.some(r => r.test(e.report))) continue;
    const issued = Date.parse(e.published);
    if (!Number.isFinite(issued) || issued > now || now + 3 * day > issued + 60 * day ||
        e.expires < now + 3 * day) continue;
    safeTarget(e.host, data);
    rows.push({ host: e.host, expires: now + 3 * day, region });
  }
  const old = previous.entries.map(e => e.host);
  const next = rows.map(e => e.host);
  assert(new Set(next).size === next.length && next.every((h,i) => !i || h > next[i-1]));
  assert(next.filter(h => !old.includes(h)).length <= 2, "Unusual growth");
  if (!rows.length && !old.length) return null;
  if (old.join() === next.join() && previous.expires > now + 36 * 3600000) return null;
  const body = {
    schema: 1, channel: "safenow-na-v2", version: now, keyId: autoKey,
    issued: now, expires: now + 3 * day, count: rows.length,
    source: source.id, sourceVersion: "d-" + summary.commit,
    entries: rows, revoke: !rows.length,
  };
  assert(withinScope(body));
  return body;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [mode, path] = process.argv.slice(2);
  if (mode === "verify") {
    const candidate = JSON.parse(readFileSync(path, "utf8"));
    const previous = await previousList();
    const item = await verifyList(candidate, trust, data);
    assert(candidate.keyId === autoKey && item.version > previous.version);
    mkdirSync("feeds", { recursive: true });
    writeFileSync("feeds/v1.json", JSON.stringify(candidate) + "\n");
    console.log("Verified public entries:", item.rules.length);
  } else {
    assert(mode === "plan");
    const snapshot = await inspect();
    const body = plan(snapshot, await previousList());
    const armed = !!trust.keys[autoKey] && trust.sources.includes(source.id);
    console.log(JSON.stringify({ ...snapshot.summary, armed,
      selected: body?.count ?? null, action: !body ? "unchanged" :
        !armed ? "preview" : body.revoke ? "withdraw" : "renew-or-update" }));
    if (armed && body) writeFileSync(path, JSON.stringify(body), { flag: "wx" });
  }
}
