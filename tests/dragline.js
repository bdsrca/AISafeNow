import test from "node:test";
import assert from "node:assert/strict";
import { eligible, source, inspect, screen } from "../maintenance/dragline.js";
import { prepare } from "../maintenance/intake.js";
const now = Date.parse(source.checkedAt) + 3600000,
  day = 86400000;
const stamp = (n) => new Date(now + n * day).toISOString().slice(0, 10);
const ref = {
  source_id: "fixture",
  publisher: "Test",
  published: stamp(-4),
  read: stamp(-1),
  url: "https://example.org/research",
  licence: "public report, facts cited with a link",
};
const entry = {
  identifier: "",
  kind: "host",
  source_id: ref.source_id,
  date: ref.published,
  expiry: stamp(30),
  source_url: ref.url,
};
const feed = {
  name: "Dragline",
  license: "CC0-1.0",
  homepage: "https://github.com/spider-rs/dragline",
  sources: [ref],
  hosts: Array.from({ length: source.baseline }, (_, i) => ({
    ...entry,
    identifier: "fictional-qa-" + i + ".org",
    category: i < source.candidateBaseline ? "scam" : "fake-update",
  })),
};
const review = (f = feed) => screen(f, source.commit, now);
test("No requests for revoked or overdue licensing, no data before policy match", async () => {
  assert(!eligible({ ...source, redistribute: false }, now));
  assert(!eligible({ ...source, automatic: false }, now));
  let calls = 0;
  const mismatch = async (url) => {
    calls++;
    if (url.includes("/git/ref/"))
      return Buffer.from(JSON.stringify({ object: { sha: source.commit } }));
    assert(url.endsWith("/LICENSE"));
    return Buffer.from("changed");
  };
  await assert.rejects(
    inspect(source.commit, mismatch, now + 91 * day),
    /renew-review/,
  );
  await assert.rejects(inspect("../unknown", mismatch, now), /revision/);
  assert.equal(calls, 0);
  await assert.rejects(inspect(source.commit, mismatch, now), /terms-changed/);
  assert.equal(calls, 2);
});
test("Only exact, dated, cited targets, no host or link in the summary", () => {
  const f = structuredClone(feed);
  for (const [i, identifier] of [
    "td.com",
    "pages.dev",
    "example.github.io",
    "sub.example.org",
    "bit.ly",
  ].entries())
    f.hosts[i].identifier = identifier;
  f.hosts[5].expiry = stamp(5);
  const { summary, entries } = review(f);
  assert.equal(summary.excluded, 5);
  assert.equal(summary.expiresSoon, 1);
  assert.equal(entries.length, source.candidateBaseline - 6);
  assert(
    !JSON.stringify(summary).includes("fictional-qa") &&
      !JSON.stringify(summary).includes("https"),
  );
  assert.equal(
    summary.selection,
    review({ ...f, hosts: f.hosts.reverse() }).summary.selection,
  );
});
test("Reject malformed or unlicensed snapshots and hold unexpected changes", () => {
  for (const changed of [
    { license: "MIT" },
    { hosts: [] },
    { hosts: [...feed.hosts, feed.hosts[0]] },
    { sources: [] },
  ])
    assert.throws(() => review({ ...feed, ...changed }));
  for (const changed of [
    { source_url: "https://example.org/?private" },
    { source_id: "absent" },
    { identifier: "*.org" },
    { expiry: stamp(181) },
  ]) {
    const f = structuredClone(feed);
    Object.assign(f.hosts[0], changed);
    assert.throws(() => review(f));
  }
  assert.equal(
    review({ ...feed, hosts: feed.hosts.slice(0, 100) }).summary.status,
    "HOLD",
  );
  assert.equal(
    review({
      ...feed,
      hosts: feed.hosts.map((x) => ({ ...x, category: "phishing" })),
    }).summary.status,
    "HOLD",
  );
});
test("Bind private approval to a recent, unchanged snapshot and expiry", () => {
  const snap = review(),
    row = snap.entries[0];
  const expires = now + day;
  const item = {
    source: source.id,
    host: row.host,
    ref: row.ref,
    reviewed: true,
    reviewedAt: now,
    exclusive: true,
    strictExpiry: false,
    region: "global",
    expires,
  };
  const input = {
    source: source.id,
    sourceVersion: "d-" + source.commit,
    selection: snap.summary.selection,
    keyId: "qa",
    version: 1,
    issued: now,
    expires,
    firstApproved: true,
    entries: [item],
  };
  const run = (changed = {}, snapshot = snap, t = now) =>
    prepare(source, { ...input, ...changed }, [], t, snapshot);
  assert.equal(run().count, 1);
  for (const patch of [
    { selection: "other" },
    { sourceVersion: "older" },
    { firstApproved: false },
    { revoke: "yes" },
    { entries: [{ ...item, host: "other-qa.org" }] },
    { entries: [{ ...item, reviewed: false }] },
    { entries: [{ ...item, ref: "another" }] },
  ])
    assert.throws(() => run(patch));
  assert.throws(() => run({}, null));
  assert.throws(() => run({}, { ...snap, entries: [] }));
  assert.throws(() =>
    run(
      {
        issued: now + 3 * day,
        expires: now + 4 * day,
        entries: [{ ...item, expires: now + 4 * day }],
      },
      snap,
      now + 3 * day,
    ),
  );
  assert.throws(() =>
    run({
      expires: now + 8 * day,
      entries: [{ ...item, expires: now + 8 * day }],
    }),
  );
});
