import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
import { createBriefingUpdates } from "../src/briefing-updates.js";
import { kevSource, signatureDomain, verifyBriefing } from "../src/briefing-format.js";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pin = publicKey.export({ type: "spki", format: "der" }).toString("base64");
const start = Date.UTC(2027, 0, 1);
const day = 86_400_000;
const story = { kind: "exploited", date: "2026-12-31", title: "Fixture product · CVE-2026-10000", url: kevSource };
function bundle(issued, stories = [story], domain = signatureDomain) {
  const bytes = Buffer.from(domain + JSON.stringify({ schema: 1, issued, stories }));
  return { bytes: bytes.toString("base64"), signature: sign("sha256", bytes,
    { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64") };
}
function fixture(download, clock) {
  const values = {};
  const store = {
    get: async keys => Object.fromEntries([keys].flat().map(k => [k, values[k]])),
    set: async next => { Object.assign(values, next); },
    remove: async keys => { for (const key of keys) delete values[key]; },
  };
  return createBriefingUpdates(store, pin, clock, download);
}
test("briefing verifier accepts just signed, official, dated briefing editions", async () => {
  const valid = bundle(start);
  assert.deepEqual((await verifyBriefing(valid, pin, start)).stories, [story]);
  for (const invalid of [
    bundle(start, [story], "different-purpose\n"),
    bundle(start, [{ ...story, url: kevSource + ".invalid" }]),
    bundle(start, [{ ...story, date: "2026-13-04" }]),
    bundle(start + 1), bundle(start, Array(4).fill(story)),
    { ...valid, signature: "x".repeat(88) },
  ]) await assert.rejects(verifyBriefing(invalid, pin, start));
});

test("opt-in, daily limit, rollback protection, offline retention and clearing", async () => {
  let now = start, next = bundle(start), calls = 0;
  const updates = fixture(async () => { calls++; if (!next) throw Error("offline"); return next; }, () => now);
  assert.deepEqual(await updates.refresh(), { enabled: false, edition: null, error: false });
  assert.equal(calls, 0);
  await updates.toggle(true);
  await Promise.all([updates.refresh(), updates.refresh()]);
  assert.equal(calls, 1);
  now += day - 1;
  await updates.refresh();
  assert.equal(calls, 1);
  now++;
  next = bundle(start - 1);
  assert.equal((await updates.refresh()).error, true);
  now += day;
  next = bundle(start, [{ ...story, title: "Other fixture · CVE-2026-10001" }]);
  assert.equal((await updates.refresh()).edition.stories[0].title, story.title);
  now += day;
  next = null;
  const fallback = await updates.refresh();
  assert.equal(fallback.edition.issued, start);
  assert.equal(fallback.error, true);
  await updates.toggle(false);
  now += day;
  const stopped = await updates.refresh();
  assert.equal(calls, 4);
  assert.equal(stopped.edition.issued, start);
  await updates.clear();
  assert.deepEqual(await updates.state(), { enabled: false, edition: null, error: false });
});

test("turning updates off aborts a pending request without accepting its result", async () => {
  let release, signal;
  const updates = fixture(s => { signal = s; return new Promise(resolve => { release = resolve; }); }, () => start);
  await updates.toggle(true);
  const first = updates.refresh();
  while (!release) await new Promise(resolve => setImmediate(resolve));
  await updates.toggle(false);
  assert(signal.aborted);
  release(bundle(start));
  assert.deepEqual(await first, { enabled: false, edition: null, error: false });
});
